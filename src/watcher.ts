import { readdirSync, readFileSync, writeFileSync, existsSync, statSync, mkdirSync } from "fs";
import { execSync, spawn } from "child_process";
import { resolve } from "path";
import { pushSync } from "./sync/push";
import { pullSync } from "./sync/pull";
import { projectPath, logsDir } from "./lib/paths";

const AUTO_RESOLVE_MAX_TURNS = 10;
const TSC_TIMEOUT_MS = 60_000;

// --- Stale code detection ---

/**
 * Key source files to monitor for changes.
 * If any of these change while the watcher is running, we warn about stale code.
 */
export const WATCHED_SOURCE_FILES = [
  "src/watcher.ts",
  "src/sync/push.ts",
  "src/sync/pull.ts",
  "src/lib/supabase.ts",
];

export interface MtimeSnapshot {
  [filePath: string]: number; // mtime in ms
}

/**
 * Snapshot the mtime of key source files at startup.
 * Files that don't exist are silently skipped.
 */
export function snapshotSourceMtimes(root: string): MtimeSnapshot {
  const snapshot: MtimeSnapshot = {};
  for (const relPath of WATCHED_SOURCE_FILES) {
    const fullPath = resolve(root, relPath);
    if (existsSync(fullPath)) {
      snapshot[relPath] = statSync(fullPath).mtimeMs;
    }
  }
  return snapshot;
}

/**
 * Compare current mtimes against a startup snapshot.
 * Returns a list of files that have changed since the snapshot was taken.
 */
export function detectStaleSourceFiles(root: string, snapshot: MtimeSnapshot): string[] {
  const changed: string[] = [];
  for (const relPath of WATCHED_SOURCE_FILES) {
    const fullPath = resolve(root, relPath);
    if (!existsSync(fullPath)) continue;
    const currentMtime = statSync(fullPath).mtimeMs;
    const snapshotMtime = snapshot[relPath];
    if (snapshotMtime !== undefined && currentMtime !== snapshotMtime) {
      changed.push(relPath);
    }
  }
  return changed;
}

/**
 * Print a large colorful ANSI warning about stale source files.
 */
export function printStaleCodeWarning(changedFiles: string[]): void {
  const RED = "\x1b[31m";
  const YELLOW = "\x1b[33m";
  const BOLD = "\x1b[1m";
  const RESET = "\x1b[0m";
  const BG_RED = "\x1b[41m";
  const WHITE = "\x1b[37m";

  console.warn("");
  console.warn(`${BG_RED}${WHITE}${BOLD}${"=".repeat(70)}${RESET}`);
  console.warn(`${BG_RED}${WHITE}${BOLD}  STALE CODE DETECTED — watcher source files changed on disk          ${RESET}`);
  console.warn(`${BG_RED}${WHITE}${BOLD}  Restart the watcher to pick up changes.                             ${RESET}`);
  console.warn(`${BG_RED}${WHITE}${BOLD}${"=".repeat(70)}${RESET}`);
  console.warn("");
  console.warn(`${YELLOW}${BOLD}  Changed files:${RESET}`);
  for (const file of changedFiles) {
    console.warn(`${RED}    - ${file}${RESET}`);
  }
  console.warn("");
}

// --- Worktree discovery via git worktree list --porcelain ---

export interface WorktreeInfo {
  path: string;
  branch: string;
  shortId: string;
}

/**
 * Parse `git worktree list --porcelain` output into structured entries.
 * Only includes worktrees whose branch matches the task/ prefix pattern.
 * This is the authoritative source for worktree discovery — more reliable
 * than readdirSync because git tracks the branch name.
 */
export function parseWorktreeList(porcelainOutput: string): WorktreeInfo[] {
  const entries: WorktreeInfo[] = [];
  const blocks = porcelainOutput.split("\n\n").filter((b) => b.trim());

  for (const block of blocks) {
    const lines = block.trim().split("\n");
    let path = "";
    let branch = "";

    for (const line of lines) {
      if (line.startsWith("worktree ")) {
        path = line.slice("worktree ".length);
      } else if (line.startsWith("branch refs/heads/")) {
        branch = line.slice("branch refs/heads/".length);
      }
    }

    if (!path || !branch) continue;

    // Extract task short_id from branch name (e.g., "task/t053" → "T053")
    const shortIdMatch = branch.match(/^task\/([a-zA-Z0-9]+)$/);
    if (!shortIdMatch) continue;

    entries.push({
      path,
      branch,
      shortId: shortIdMatch[1].toUpperCase(),
    });
  }

  return entries;
}

// --- Core types ---

interface WorktreeStatus {
  taskId: string;
  path: string;
  branch: string;
  result: "success" | "failed" | "in_progress" | "unknown";
  logFile: string | null;
}

interface WatcherOptions {
  pollInterval?: number; // ms, default 30000
  once?: boolean; // run once then exit (for testing)
}

/**
 * Filesystem watcher — the counterpart to loop.ts (D022).
 * Polls worktrees for completed agents, handles commit/merge/sync/cleanup.
 */
export async function startWatcher(options: WatcherOptions = {}): Promise<void> {
  const pollInterval = options.pollInterval || 30000;
  const once = options.once || false;
  const mainRoot = projectPath();

  console.log("[watcher] Starting filesystem watcher...");
  console.log(`[watcher] Poll interval: ${pollInterval}ms`);
  console.log(`[watcher] Project root: ${mainRoot}`);

  // Snapshot source file mtimes at startup for stale code detection
  const startupMtimes = snapshotSourceMtimes(mainRoot);
  console.log(`[watcher] Snapshotted mtimes for ${Object.keys(startupMtimes).length} source file(s)`);

  const run = async () => {
    // Check for stale source files before each pass
    const staleFiles = detectStaleSourceFiles(mainRoot, startupMtimes);
    if (staleFiles.length > 0) {
      printStaleCodeWarning(staleFiles);
    }

    try {
      await pollWorktrees();
    } catch (err) {
      console.error("[watcher] Poll error:", err);
    }
  };

  // Run immediately
  await run();

  if (once) return;

  // Then poll on interval
  const interval = setInterval(run, pollInterval);

  // Graceful shutdown
  const shutdown = () => {
    console.log("\n[watcher] Shutting down...");
    clearInterval(interval);
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  // Keep alive
  await new Promise(() => {});
}

/**
 * Poll all worktrees and process any that have completed.
 * Uses `git worktree list --porcelain` for authoritative worktree discovery.
 */
export async function pollWorktrees(): Promise<void> {
  const mainRoot = projectPath();

  // MERGE_HEAD guard — skip if git is in a merge state to avoid corruption
  if (existsSync(resolve(mainRoot, ".git", "MERGE_HEAD"))) {
    console.log("[watcher] Git is in a merge state — skipping this pass");
    return;
  }

  // Use git worktree list --porcelain — authoritative source with branch info
  let porcelainOutput: string;
  try {
    porcelainOutput = execSync("git worktree list --porcelain", {
      cwd: mainRoot,
      stdio: "pipe",
    }).toString();
  } catch (err) {
    console.error("[watcher] Failed to list worktrees:", err);
    return;
  }

  const worktrees = parseWorktreeList(porcelainOutput);
  if (worktrees.length === 0) {
    return;
  }

  console.log(`[watcher] Found ${worktrees.length} task worktree(s): ${worktrees.map((w) => w.shortId).join(", ")}`);

  for (const wt of worktrees) {
    const status = getWorktreeStatus(wt.path, wt.shortId, wt.branch);

    if (status.result === "in_progress" || status.result === "unknown") {
      console.log(`[watcher] ${status.taskId}: still in progress, skipping`);
      continue;
    }

    console.log(`[watcher] ${status.taskId}: result=${status.result}, processing...`);

    try {
      await processWorktree(status);
    } catch (err) {
      console.error(`[watcher] Failed to process ${status.taskId}:`, err);
    }
  }
}

/**
 * Inspect a worktree directory to determine its status.
 */
export function getWorktreeStatus(worktreePath: string, taskId: string, branch: string): WorktreeStatus {
  // Find log file in the worktree's .logs/
  const wtLogsDir = resolve(worktreePath, ".logs");
  let logFile: string | null = null;
  let result: WorktreeStatus["result"] = "unknown";

  if (existsSync(wtLogsDir)) {
    const logFiles = readdirSync(wtLogsDir).filter(
      (f) => f.startsWith(taskId) && f.endsWith(".md")
    );

    if (logFiles.length > 0) {
      logFile = logFiles[0];
      const content = readFileSync(resolve(wtLogsDir, logFile), "utf-8");
      result = parseLogResult(content);
    }
  }

  // No log file yet — agent may still be starting
  if (result === "unknown") {
    result = "in_progress";
  }

  return { taskId, path: worktreePath, branch, result, logFile };
}

/**
 * Parse the result from a log file's content.
 * D023: Only "Result: Success" marks completion.
 */
function parseLogResult(content: string): WorktreeStatus["result"] {
  const resultLines = content.match(/\*\*Result:\*\*\s*(.+)/g);
  if (!resultLines || resultLines.length === 0) return "unknown";

  // Use the last result line (latest attempt)
  const lastResult = resultLines[resultLines.length - 1];
  const match = lastResult.match(/\*\*Result:\*\*\s*(.+)/);
  if (!match) return "unknown";

  const value = match[1].trim().toLowerCase();
  if (value.includes("success")) return "success";
  if (value.includes("fail")) return "failed";
  if (value.includes("in progress")) return "in_progress";
  return "unknown";
}

/**
 * Process a completed worktree: commit, merge, sync, cleanup.
 */
async function processWorktree(status: WorktreeStatus): Promise<void> {
  const { taskId, path: wtPath, branch } = status;
  const mainRoot = projectPath();

  // Step 1: Commit all changes in the worktree
  console.log(`[watcher] ${taskId}: committing changes...`);
  commitWorktreeChanges(wtPath, taskId, status.result);

  if (status.result === "success") {
    // Step 2: Merge to main
    console.log(`[watcher] ${taskId}: merging to main...`);
    const merged = await mergeToMain(wtPath, branch, taskId, mainRoot);

    if (merged) {
      // Step 3: Run push-sync to update DB from log files
      console.log(`[watcher] ${taskId}: running push-sync...`);
      await pushSync();

      // Step 4: Run pull-sync to regenerate markdown files
      console.log(`[watcher] ${taskId}: running pull-sync...`);
      await pullSync();

      // Step 5: Commit sync state changes on main
      console.log(`[watcher] ${taskId}: committing sync state...`);
      commitSyncState(mainRoot, taskId);

      // Step 6: Clean up worktree
      console.log(`[watcher] ${taskId}: cleaning up worktree...`);
      cleanupWorktree(wtPath, branch, mainRoot);

      console.log(`[watcher] ${taskId}: complete!`);
    }
  } else if (status.result === "failed") {
    // For failures: commit is already done, update status via push-sync
    // Copy the log file to main so push-sync can see it
    console.log(`[watcher] ${taskId}: copying log to main for push-sync...`);
    copyLogToMain(wtPath, taskId, mainRoot);

    console.log(`[watcher] ${taskId}: running push-sync for failure status...`);
    await pushSync();

    // Don't clean up failed worktrees — preserve for retry (Rule 7)
    console.log(`[watcher] ${taskId}: preserved worktree for retry.`);
  }
}

/**
 * Stage and commit all changes in the worktree.
 * Uses explicit file staging instead of `git add -A` to avoid committing
 * unwanted files (build artifacts, secrets, etc.).
 */
function commitWorktreeChanges(wtPath: string, taskId: string, result: string): void {
  try {
    // Get list of changed files via git status
    const statusOutput = execSync("git status --porcelain", { cwd: wtPath, stdio: "pipe" }).toString().trim();
    if (!statusOutput) {
      console.log(`[watcher] ${taskId}: no changes to commit`);
      return;
    }

    // Stage specific known file patterns instead of -A
    // Stage tracked modified/deleted files
    const trackedChanges = statusOutput.split("\n").filter((line) => {
      const xy = line.slice(0, 2);
      // M = modified, D = deleted, A = added, R = renamed (in index or worktree)
      return /[MDART]/.test(xy);
    });

    // Stage .logs/ files (always safe to commit)
    execSync('git add ".logs/" 2>/dev/null || true', { cwd: wtPath, stdio: "pipe" });

    // Stage src/ files (the actual work)
    execSync('git add "src/" 2>/dev/null || true', { cwd: wtPath, stdio: "pipe" });

    // Stage config/metadata files that agents commonly modify
    const safePatterns = [
      "package.json",
      "package-lock.json",
      "tsconfig.json",
      "vitest.config.ts",
      "tailwind.config.ts",
      "next.config.ts",
      "next.config.mjs",
      "postcss.config.mjs",
      "components.json",
    ];
    for (const pattern of safePatterns) {
      if (existsSync(resolve(wtPath, pattern))) {
        execSync(`git add "${pattern}" 2>/dev/null || true`, { cwd: wtPath, stdio: "pipe" });
      }
    }

    // Check if there's anything staged to commit
    const stagedStatus = execSync("git diff --cached --quiet 2>/dev/null; echo $?", {
      cwd: wtPath,
      stdio: "pipe",
      shell: "/bin/sh",
    }).toString().trim();
    if (stagedStatus === "0") {
      console.log(`[watcher] ${taskId}: no staged changes to commit`);
      return;
    }

    // Commit
    const msg = `${taskId}: ${result === "success" ? "Complete" : "Failed attempt"}`;
    execSync(`git commit -m "${msg}"`, { cwd: wtPath, stdio: "pipe" });
    console.log(`[watcher] ${taskId}: committed changes`);
  } catch (err) {
    console.error(`[watcher] ${taskId}: commit failed:`, err);
  }
}

/**
 * Merge the worktree branch into main.
 * Returns true if merge succeeded.
 */
async function mergeToMain(
  wtPath: string,
  branch: string,
  taskId: string,
  mainRoot: string
): Promise<boolean> {
  try {
    execSync(`git merge "${branch}" --no-edit`, {
      cwd: mainRoot,
      stdio: "pipe",
    });
    console.log(`[watcher] ${taskId}: merged ${branch} into main`);
    return true;
  } catch {
    console.warn(`[watcher] ${taskId}: merge conflict detected, attempting resolution...`);

    // Categorize conflicted files
    const statusOutput = execSync("git status --porcelain", {
      cwd: mainRoot,
      stdio: "pipe",
    }).toString();
    const allConflicted = parseConflictedFiles(statusOutput);

    if (allConflicted.length === 0) {
      // Merge failed but no conflicts (maybe other issue) — commit if possible
      try {
        execSync("git commit --no-edit", { cwd: mainRoot, stdio: "pipe" });
        return true;
      } catch {
        execSync("git merge --abort", { cwd: mainRoot, stdio: "pipe" });
        return false;
      }
    }

    console.log(`[watcher] ${taskId}: conflicted files: ${allConflicted.join(", ")}`);

    // Fast-path: resolve trivially-resolvable files
    const needsLlm: string[] = [];
    for (const file of allConflicted) {
      if (file.startsWith(".logs/")) {
        execSync(`git checkout --theirs "${file}"`, { cwd: mainRoot, stdio: "pipe" });
        execSync(`git add "${file}"`, { cwd: mainRoot, stdio: "pipe" });
        console.log(`[watcher] ${taskId}: resolved ${file} (took branch version)`);
      } else if (file === "tasks.md" || file === "decisions.md" || file === "id-map.json") {
        execSync(`git checkout --ours "${file}"`, { cwd: mainRoot, stdio: "pipe" });
        execSync(`git add "${file}"`, { cwd: mainRoot, stdio: "pipe" });
        console.log(`[watcher] ${taskId}: resolved ${file} (kept main version, will regenerate)`);
      } else {
        needsLlm.push(file);
      }
    }

    // If all conflicts were trivially resolved, commit and done
    if (needsLlm.length === 0) {
      try {
        execSync("git commit --no-edit", { cwd: mainRoot, stdio: "pipe" });
        console.log(`[watcher] ${taskId}: merge conflicts resolved (fast-path) and committed`);
        return true;
      } catch (err) {
        console.error(`[watcher] ${taskId}: commit after fast-path resolution failed:`, err);
        try { execSync("git merge --abort", { cwd: mainRoot, stdio: "pipe" }); } catch {}
        return false;
      }
    }

    // Source file conflicts — need LLM resolution
    if (!isAutoResolveEnabled()) {
      console.log(`[watcher] ${taskId}: auto-resolve disabled (WATCHER_AUTO_RESOLVE=false)`);
      try { execSync("git merge --abort", { cwd: mainRoot, stdio: "pipe" }); } catch {}
      return false;
    }

    console.log(`[watcher] ${taskId}: ${needsLlm.length} source file(s) need LLM resolution`);
    return attemptAutoResolve(mainRoot, taskId, needsLlm);
  }
}

// --- LLM-based auto-resolve ---

/**
 * Check if auto-resolve is enabled via WATCHER_AUTO_RESOLVE env var.
 * Defaults to true if not set.
 */
export function isAutoResolveEnabled(): boolean {
  const envVal = process.env.WATCHER_AUTO_RESOLVE;
  if (envVal === undefined || envVal === "") return true;
  return envVal.toLowerCase() !== "false" && envVal !== "0";
}

/**
 * Parse conflicted files from `git status --porcelain` output.
 * Looks for UU (both modified), AA (both added), DD (both deleted),
 * DU (deleted by us), UD (deleted by them) markers.
 */
export function parseConflictedFiles(statusOutput: string): string[] {
  const lines = statusOutput.split("\n").filter((l) => l.trim());
  const conflicted: string[] = [];

  for (const line of lines) {
    const match = line.match(/^(UU|AA|DD|DU|UD)\s+(.+)$/);
    if (match) {
      conflicted.push(match[2]);
    }
  }

  return conflicted;
}

/**
 * Build the prompt for the auto-resolve agent.
 */
function buildResolvePrompt(
  conflictedFiles: Array<{ path: string; content: string }>,
  logContent: string,
  taskId: string
): string {
  const parts: string[] = [
    "You are resolving merge conflicts in a git repository.",
    `Task ${taskId} was being merged into main and produced conflicts.`,
    "",
    "In the conflict markers:",
    '- The "<<<<<<< HEAD" / "ours" side is main (accumulated changes from other tasks)',
    '- The "=======" / ">>>>>>> branch" / "theirs" side is the task branch',
    "",
    "## Task context (from log file):",
    logContent,
    "",
    "## Conflicted files:",
    "",
  ];

  for (const file of conflictedFiles) {
    parts.push(`### ${file.path}`, "```", file.content, "```", "");
  }

  parts.push(
    "## Instructions:",
    "1. Read each conflicted file and understand both sides of each conflict",
    "2. Resolve each conflict by combining or choosing the correct changes based on intent",
    "3. Write the resolved content to each file (overwrite the conflicted version)",
    "4. Do NOT run any git commands — just edit the files",
    "5. Do NOT add or remove files — only modify the conflicted ones listed above",
    "6. Remove ALL conflict markers (<<<<<<, =======, >>>>>>>) from the resolved files"
  );

  return parts.join("\n");
}

/**
 * Spawn Claude Code to resolve merge conflicts.
 */
function spawnResolveAgent(
  projectRoot: string,
  prompt: string
): Promise<{ exitCode: number; stdout: string; stderr: string }> {
  return new Promise((resolvePromise) => {
    const child = spawn(
      "claude",
      [
        "-p",
        prompt,
        "--verbose",
        "--dangerously-skip-permissions",
        "--output-format",
        "stream-json",
        "--max-turns",
        String(AUTO_RESOLVE_MAX_TURNS),
      ],
      {
        cwd: projectRoot,
        stdio: ["ignore", "pipe", "pipe"],
        env: { ...process.env },
      }
    );

    const stdoutChunks: string[] = [];
    const stderrChunks: string[] = [];

    child.stdout.on("data", (data: Buffer) => {
      stdoutChunks.push(data.toString());
    });

    child.stderr.on("data", (data: Buffer) => {
      stderrChunks.push(data.toString());
    });

    child.on("close", (code) => {
      resolvePromise({
        exitCode: code ?? 1,
        stdout: stdoutChunks.join(""),
        stderr: stderrChunks.join(""),
      });
    });

    child.on("error", (err) => {
      resolvePromise({
        exitCode: 1,
        stdout: "",
        stderr: err.message,
      });
    });
  });
}

/**
 * Check if any files contain conflict markers.
 */
export function hasConflictMarkers(projectRoot: string, files: string[]): boolean {
  for (const file of files) {
    const filePath = resolve(projectRoot, file);
    if (!existsSync(filePath)) continue;
    const content = readFileSync(filePath, "utf-8");
    if (content.includes("<<<<<<<")) return true;
  }
  return false;
}

/**
 * Run tsc --noEmit to check TypeScript compilation.
 * Times out after 60 seconds.
 */
function runTsc(projectRoot: string): Promise<{ success: boolean; error?: string }> {
  return new Promise((resolvePromise) => {
    let settled = false;

    const child = spawn("npx", ["tsc", "--noEmit"], {
      cwd: projectRoot,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env },
    });

    const stderrChunks: string[] = [];
    const stdoutChunks: string[] = [];

    child.stdout.on("data", (data: Buffer) => stdoutChunks.push(data.toString()));
    child.stderr.on("data", (data: Buffer) => stderrChunks.push(data.toString()));

    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill("SIGKILL");
        resolvePromise({ success: false, error: "tsc --noEmit timed out after 60s" });
      }
    }, TSC_TIMEOUT_MS);

    child.on("close", (code) => {
      clearTimeout(timeout);
      if (settled) return;
      settled = true;
      if (code === 0) {
        resolvePromise({ success: true });
      } else {
        resolvePromise({
          success: false,
          error: (stdoutChunks.join("") + stderrChunks.join("")).slice(0, 500),
        });
      }
    });

    child.on("error", (err) => {
      clearTimeout(timeout);
      if (settled) return;
      settled = true;
      resolvePromise({ success: false, error: err.message });
    });
  });
}

/**
 * Attempt to auto-resolve merge conflicts using Claude Code.
 *
 * Called when we're already in a conflicted merge state with source files
 * that couldn't be trivially resolved. Reads conflicted file contents,
 * invokes Claude Code to edit them, validates the result (no conflict
 * markers + tsc --noEmit), then commits or aborts.
 *
 * Creates a safety branch `pre-resolve-{taskId}` before resolving.
 */
async function attemptAutoResolve(
  mainRoot: string,
  taskId: string,
  conflictedPaths: string[]
): Promise<boolean> {
  console.log(`[watcher] ${taskId}: attempting LLM auto-resolve for ${conflictedPaths.length} file(s)`);

  // Create safety branch from current HEAD (pre-merge state is on main)
  const safetyBranch = `pre-resolve-${taskId}`;
  try {
    execSync(`git branch "${safetyBranch}" HEAD`, { cwd: mainRoot, stdio: "pipe" });
    console.log(`[watcher] ${taskId}: created safety branch ${safetyBranch}`);
  } catch {
    // Branch may already exist from a previous attempt — not fatal
  }

  // Read conflicted file contents (with conflict markers)
  const conflictedFiles: Array<{ path: string; content: string }> = [];
  for (const filePath of conflictedPaths) {
    const fullPath = resolve(mainRoot, filePath);
    if (existsSync(fullPath)) {
      conflictedFiles.push({
        path: filePath,
        content: readFileSync(fullPath, "utf-8"),
      });
    }
  }

  // Read the task's log file for context
  const mainLogsDir = logsDir();
  let logContent = `No log file found for ${taskId}`;
  if (existsSync(mainLogsDir)) {
    const logFiles = readdirSync(mainLogsDir).filter(
      (f) => f.startsWith(taskId) && f.endsWith(".md")
    );
    if (logFiles.length > 0) {
      logContent = readFileSync(resolve(mainLogsDir, logFiles[0]), "utf-8");
    }
  }

  // Build prompt and invoke Claude Code
  const prompt = buildResolvePrompt(conflictedFiles, logContent, taskId);
  console.log(`[watcher] ${taskId}: invoking Claude Code for conflict resolution (max ${AUTO_RESOLVE_MAX_TURNS} turns)`);

  const agentResult = await spawnResolveAgent(mainRoot, prompt);
  console.log(`[watcher] ${taskId}: resolve agent exited with code ${agentResult.exitCode}`);

  if (agentResult.stderr.trim()) {
    console.error(`[watcher] ${taskId}: resolve agent stderr: ${agentResult.stderr.trim().slice(0, 500)}`);
  }

  // Validate: no conflict markers remain
  if (hasConflictMarkers(mainRoot, conflictedPaths)) {
    console.error(`[watcher] ${taskId}: conflict markers still present after resolution attempt`);
    try { execSync("git merge --abort", { cwd: mainRoot, stdio: "pipe" }); } catch {}
    deleteSafetyBranch(mainRoot, safetyBranch);
    return false;
  }

  // Validate: tsc --noEmit passes
  console.log(`[watcher] ${taskId}: running tsc --noEmit to validate resolution`);
  const tscResult = await runTsc(mainRoot);
  if (!tscResult.success) {
    console.error(`[watcher] ${taskId}: tsc --noEmit failed after resolution: ${tscResult.error}`);
    try { execSync("git merge --abort", { cwd: mainRoot, stdio: "pipe" }); } catch {}
    deleteSafetyBranch(mainRoot, safetyBranch);
    return false;
  }
  console.log(`[watcher] ${taskId}: tsc --noEmit passed`);

  // Stage resolved files explicitly instead of git add -A
  try {
    for (const filePath of conflictedPaths) {
      execSync(`git add "${filePath}"`, { cwd: mainRoot, stdio: "pipe" });
    }
    execSync(
      `git commit --no-edit -m "Merge with auto-resolved conflicts for ${taskId}"`,
      { cwd: mainRoot, stdio: "pipe" }
    );
    console.log(`[watcher] ${taskId}: LLM auto-resolve successful — merge committed`);
    deleteSafetyBranch(mainRoot, safetyBranch);
    return true;
  } catch (err) {
    console.error(`[watcher] ${taskId}: commit after auto-resolve failed:`, err);
    try { execSync("git merge --abort", { cwd: mainRoot, stdio: "pipe" }); } catch {}
    deleteSafetyBranch(mainRoot, safetyBranch);
    return false;
  }
}

/**
 * Delete a safety branch (non-fatal).
 */
function deleteSafetyBranch(mainRoot: string, branchName: string): void {
  try {
    execSync(`git branch -D "${branchName}"`, { cwd: mainRoot, stdio: "pipe" });
  } catch {
    // Not fatal — branch may not exist
  }
}

/**
 * Copy log file from worktree to main's .logs/ directory.
 * Used for failed tasks so push-sync can update the DB status.
 */
function copyLogToMain(wtPath: string, taskId: string, mainRoot: string): void {
  try {
    const wtLogsDir = resolve(wtPath, ".logs");
    const mainLogsDir = logsDir();

    if (!existsSync(wtLogsDir)) return;

    const logFiles = readdirSync(wtLogsDir).filter(
      (f) => f.startsWith(taskId) && f.endsWith(".md")
    );

    for (const file of logFiles) {
      const src = resolve(wtLogsDir, file);
      const dest = resolve(mainLogsDir, file);
      const content = readFileSync(src, "utf-8");
      if (!existsSync(mainLogsDir)) {
        mkdirSync(mainLogsDir, { recursive: true });
      }
      writeFileSync(dest, content);
      console.log(`[watcher] ${taskId}: copied ${file} to main .logs/`);
    }

    // Stage and commit the log file on main (explicit path, not -A)
    execSync("git add .logs/", { cwd: mainRoot, stdio: "pipe" });
    const status = execSync("git status --porcelain", { cwd: mainRoot, stdio: "pipe" }).toString().trim();
    if (status) {
      execSync(
        `git commit -m "${taskId}: Failed attempt log"`,
        { cwd: mainRoot, stdio: "pipe" }
      );
    }
  } catch (err) {
    console.error(`[watcher] ${taskId}: failed to copy log:`, err);
  }
}

/**
 * Commit sync state changes on main.
 * Stages only known sync files explicitly to avoid committing unwanted files.
 */
function commitSyncState(mainRoot: string, taskId: string): void {
  try {
    // Stage only known sync files explicitly
    const syncFiles = ["tasks.md", "decisions.md", "id-map.json", ".logs/"];
    for (const file of syncFiles) {
      const fullPath = resolve(mainRoot, file);
      if (existsSync(fullPath)) {
        execSync(`git add "${file}"`, { cwd: mainRoot, stdio: "pipe" });
      }
    }

    const status = execSync("git status --porcelain", { cwd: mainRoot, stdio: "pipe" }).toString().trim();
    if (!status) {
      console.log(`[watcher] ${taskId}: no sync state changes to commit`);
      return;
    }

    execSync(
      `git commit -m "sync: Update state after ${taskId} completion"`,
      { cwd: mainRoot, stdio: "pipe" }
    );
    console.log(`[watcher] ${taskId}: committed sync state`);
  } catch (err) {
    console.error(`[watcher] ${taskId}: failed to commit sync state:`, err);
  }
}

/**
 * Remove the worktree and its branch, then prune stale references.
 */
function cleanupWorktree(wtPath: string, branch: string, mainRoot: string): void {
  try {
    // Remove the worktree
    execSync(`git worktree remove "${wtPath}" --force`, {
      cwd: mainRoot,
      stdio: "pipe",
    });
    console.log(`[watcher] Removed worktree: ${wtPath}`);

    // Delete the branch
    execSync(`git branch -D "${branch}"`, {
      cwd: mainRoot,
      stdio: "pipe",
    });
    console.log(`[watcher] Deleted branch: ${branch}`);
  } catch (err) {
    console.error(`[watcher] Cleanup warning:`, err);
  }

  // Prune stale worktree references (always run, even if removal had errors)
  try {
    execSync("git worktree prune", { cwd: mainRoot, stdio: "pipe" });
  } catch {
    // Non-fatal
  }
}

export { parseLogResult };

// CLI entry point
if (process.argv[1]?.endsWith("watcher.ts")) {
  const args = process.argv.slice(2);
  const options: WatcherOptions = {
    pollInterval: parseInt(getArg(args, "--interval") || "30000", 10),
    once: args.includes("--once"),
  };

  startWatcher(options).catch((err) => {
    console.error("[watcher] Error:", err);
    process.exit(1);
  });
}

function getArg(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx >= 0 && idx + 1 < args.length) return args[idx + 1];
  return undefined;
}
