import { readdirSync, readFileSync, writeFileSync, existsSync, statSync, mkdirSync } from "fs";
import { execSync, spawn } from "child_process";
import { resolve } from "path";
import { pushSync } from "./sync/push";
import { pullSync } from "./sync/pull";
import { worktreesDir, projectPath, buildHistoryDir } from "./lib/paths";
import { parseResult, normalizeResultLine } from "./lib/log-parser";

const AUTO_RESOLVE_MAX_TURNS = 10;
const TSC_TIMEOUT_MS = 60_000;

/** Items symlinked into worktrees by setupWorktreeEnvironment() — must never be committed. */
export const WORKTREE_SYMLINK_EXCLUDES = [".oftomorrow", "node_modules"];

/** Unstage symlinked items that must never be committed to any branch. */
function unstageWorktreeSymlinks(cwd: string): void {
  const paths = WORKTREE_SYMLINK_EXCLUDES.join(" ");
  try {
    execSync(`git reset HEAD -- ${paths}`, { cwd, stdio: "pipe" });
  } catch {
    // Not staged — nothing to unstage
  }
}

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

  console.log("[watcher] Starting filesystem watcher...");
  console.log(`[watcher] Poll interval: ${pollInterval}ms`);
  console.log(`[watcher] Project root: ${projectPath()}`);

  const run = async () => {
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
 */
export async function pollWorktrees(): Promise<void> {
  const wtDir = worktreesDir();
  if (!existsSync(wtDir)) {
    console.log("[watcher] No worktrees directory found.");
    return;
  }

  const entries = readdirSync(wtDir).filter((e) => {
    const full = resolve(wtDir, e);
    return statSync(full).isDirectory();
  });

  if (entries.length === 0) {
    console.log("[watcher] No active worktrees.");
    return;
  }

  console.log(`[watcher] Found ${entries.length} worktree(s): ${entries.join(", ")}`);

  for (const entry of entries) {
    const worktreePath = resolve(wtDir, entry);
    const status = getWorktreeStatus(worktreePath, entry);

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
export function getWorktreeStatus(worktreePath: string, dirName: string, branch?: string): WorktreeStatus {
  const taskId = dirName.toUpperCase(); // t032 → T032
  const effectiveBranch = branch || `task/${dirName}`;

  // Find log file in the worktree's .build-history/
  const wtLogsDir = resolve(worktreePath, ".build-history");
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

  // Also check if the agent process is still running by looking for lock files
  // or checking if there are recent file modifications (within last 60s)
  if (result === "unknown") {
    // No log file yet — agent may still be starting
    result = "in_progress";
  }

  return { taskId, path: worktreePath, branch: effectiveBranch, result, logFile };
}

/**
 * Parse the result from a log file's content.
 * Delegates to shared parseResult in lib/log-parser.ts.
 */
function parseLogResult(content: string): WorktreeStatus["result"] {
  return parseResult(content);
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
 * Normalize the result line in a worktree's log file to canonical format (D067).
 */
function normalizeWorktreeLog(wtPath: string, taskId: string): void {
  const wtLogsDir = resolve(wtPath, ".build-history");
  if (!existsSync(wtLogsDir)) return;

  const logFiles = readdirSync(wtLogsDir).filter(
    (f) => f.startsWith(taskId) && f.endsWith(".md")
  );
  if (logFiles.length === 0) return;

  const logPath = resolve(wtLogsDir, logFiles[0]);
  const content = readFileSync(logPath, "utf-8");
  const normalized = normalizeResultLine(content);

  if (normalized !== content) {
    writeFileSync(logPath, normalized);
    console.log(`[watcher] ${taskId}: normalized result line in ${logFiles[0]}`);
  }
}

/**
 * Stage and commit all changes in the worktree.
 */
function commitWorktreeChanges(wtPath: string, taskId: string, result: string): void {
  try {
    // Normalize result format in log file before staging (D067)
    normalizeWorktreeLog(wtPath, taskId);

    // Stage all changes
    execSync("git add -A", { cwd: wtPath, stdio: "pipe" });
    unstageWorktreeSymlinks(wtPath);

    // Check if there's anything to commit
    const status = execSync("git status --porcelain", { cwd: wtPath, stdio: "pipe" }).toString().trim();
    if (!status) {
      console.log(`[watcher] ${taskId}: no changes to commit`);
      return;
    }

    // Commit
    const msg = `${taskId}: ${result === "success" ? "Complete" : "Failed attempt"}\n\nAutomated commit by watcher`;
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
      // Git auto-merged content but merge isn't committed yet.
      // Stage all modified files and commit.
      console.log(`[watcher] ${taskId}: no conflict markers, auto-merged files detected`);
      console.log(`[watcher] ${taskId}: git status: ${statusOutput.trim().slice(0, 500)}`);
      try {
        execSync("git add -A", { cwd: mainRoot, stdio: "pipe" });
        execSync("git commit --no-edit", { cwd: mainRoot, stdio: "pipe" });
        console.log(`[watcher] ${taskId}: auto-merged files committed`);
        return true;
      } catch {
        try { execSync("git merge --abort", { cwd: mainRoot, stdio: "pipe" }); } catch {}
        return false;
      }
    }

    console.log(`[watcher] ${taskId}: conflicted files: ${allConflicted.join(", ")}`);

    // Fast-path: resolve trivially-resolvable files
    const needsLlm: string[] = [];
    for (const file of allConflicted) {
      if (file.startsWith(".build-history/")) {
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
  const mainLogsDir = buildHistoryDir();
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

  // Stage and commit
  try {
    execSync("git add -A", { cwd: mainRoot, stdio: "pipe" });
    unstageWorktreeSymlinks(mainRoot);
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
 * Copy log file from worktree to main's .build-history/ directory.
 * Used for failed tasks so push-sync can update the DB status.
 */
function copyLogToMain(wtPath: string, taskId: string, mainRoot: string): void {
  try {
    const wtLogsDir = resolve(wtPath, ".build-history");
    const mainLogsDir = buildHistoryDir();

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
      console.log(`[watcher] ${taskId}: copied ${file} to main .build-history/`);
    }

    // Stage and commit the log file on main
    execSync("git add .build-history/", { cwd: mainRoot, stdio: "pipe" });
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
 * Commit sync state changes (updated tasks.md, decisions.md, id-map.json) on main.
 */
function commitSyncState(mainRoot: string, taskId: string): void {
  try {
    // Stage sync-generated files
    execSync("git add tasks.md decisions.md id-map.json .build-history/ 2>/dev/null || true", {
      cwd: mainRoot,
      stdio: "pipe",
    });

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
 * Remove the worktree and its branch.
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
}

export { parseLogResult };

// ── Worktree list parsing ─────────────────────────────────────

export interface TaskWorktree {
  path: string;
  branch: string;
  shortId: string;
}

/**
 * Parse `git worktree list --porcelain` output into TaskWorktree entries.
 * Only includes worktrees on task/* branches.
 */
export function parseWorktreeList(output: string): TaskWorktree[] {
  if (!output.trim()) return [];

  const results: TaskWorktree[] = [];
  const blocks = output.split("\n\n").filter((b) => b.trim());

  for (const block of blocks) {
    const lines = block.split("\n");
    let path = "";
    let branch = "";

    for (const line of lines) {
      if (line.startsWith("worktree ")) {
        path = line.slice("worktree ".length);
      } else if (line.startsWith("branch refs/heads/")) {
        branch = line.slice("branch refs/heads/".length);
      }
    }

    // Only include task/* branches
    const match = branch.match(/^task\/(.+)$/);
    if (match) {
      results.push({
        path,
        branch,
        shortId: match[1].toUpperCase(),
      });
    }
  }

  return results;
}

// ── Stale code detection ──────────────────────────────────────

export const WATCHED_SOURCE_FILES = [
  "src/watcher.ts",
  "src/loop.ts",
  "src/sync/push.ts",
  "src/sync/pull.ts",
  "src/lib/supabase.ts",
  "src/lib/config.ts",
  "src/lib/paths.ts",
  "src/lib/ulid.ts",
];

/**
 * Snapshot mtimes of watched source files that exist at basePath.
 */
export function snapshotSourceMtimes(basePath: string): Record<string, number> {
  const snapshot: Record<string, number> = {};
  for (const file of WATCHED_SOURCE_FILES) {
    const full = resolve(basePath, file);
    if (existsSync(full)) {
      snapshot[file] = statSync(full).mtimeMs;
    }
  }
  return snapshot;
}

/**
 * Detect source files whose mtime changed since the given snapshot.
 */
export function detectStaleSourceFiles(
  basePath: string,
  snapshot: Record<string, number>
): string[] {
  const changed: string[] = [];
  for (const file of WATCHED_SOURCE_FILES) {
    const full = resolve(basePath, file);
    if (!existsSync(full)) continue;
    const currentMtime = statSync(full).mtimeMs;
    const previousMtime = snapshot[file];
    if (previousMtime !== undefined && currentMtime !== previousMtime) {
      changed.push(file);
    }
  }
  return changed;
}

/**
 * Print a warning about stale source files that changed while the watcher was running.
 */
export function printStaleCodeWarning(files: string[]): void {
  if (files.length === 0) return;
  console.warn(`[watcher] WARNING: ${files.length} source file(s) changed while watcher is running:`);
  for (const file of files) {
    console.warn(`[watcher]   - ${file}`);
  }
  console.warn("[watcher] Restart the watcher to pick up these changes.");
}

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
