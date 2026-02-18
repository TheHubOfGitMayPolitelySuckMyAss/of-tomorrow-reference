import { readdirSync, readFileSync, writeFileSync, existsSync, statSync, mkdirSync } from "fs";
import { execSync } from "child_process";
import { resolve } from "path";
import { pushSync } from "./sync/push";
import { pullSync } from "./sync/pull";
import { worktreesDir, projectPath, logsDir } from "./lib/paths";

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
export function getWorktreeStatus(worktreePath: string, dirName: string): WorktreeStatus {
  const taskId = dirName.toUpperCase(); // t032 → T032
  const branch = `task/${dirName}`;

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

  // Also check if the agent process is still running by looking for lock files
  // or checking if there are recent file modifications (within last 60s)
  if (result === "unknown") {
    // No log file yet — agent may still be starting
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
    const merged = mergeToMain(wtPath, branch, taskId, mainRoot);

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
 */
function commitWorktreeChanges(wtPath: string, taskId: string, result: string): void {
  try {
    // Stage all changes
    execSync("git add -A", { cwd: wtPath, stdio: "pipe" });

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
function mergeToMain(
  wtPath: string,
  branch: string,
  taskId: string,
  mainRoot: string
): boolean {
  try {
    // Merge from main working directory
    execSync(`git merge "${branch}" --no-edit`, {
      cwd: mainRoot,
      stdio: "pipe",
    });
    console.log(`[watcher] ${taskId}: merged ${branch} into main`);
    return true;
  } catch (err) {
    // Merge conflict
    console.warn(`[watcher] ${taskId}: merge conflict detected, attempting resolution...`);
    return resolveMergeConflict(taskId, branch, mainRoot);
  }
}

/**
 * Attempt to resolve merge conflicts.
 * Strategy: For .logs/ files, always take the incoming (branch) version.
 * For tasks.md/decisions.md, take main (they're regenerated by pull-sync).
 * For other files, try auto-resolution; abort if not possible.
 */
function resolveMergeConflict(taskId: string, branch: string, mainRoot: string): boolean {
  try {
    // Get list of conflicted files
    const conflicts = execSync("git diff --name-only --diff-filter=U", {
      cwd: mainRoot,
      stdio: "pipe",
    })
      .toString()
      .trim()
      .split("\n")
      .filter(Boolean);

    if (conflicts.length === 0) {
      // No actual conflicts, commit the merge
      execSync("git commit --no-edit", { cwd: mainRoot, stdio: "pipe" });
      return true;
    }

    console.log(`[watcher] ${taskId}: conflicted files: ${conflicts.join(", ")}`);

    for (const file of conflicts) {
      if (file.startsWith(".logs/")) {
        // Log files: take the incoming branch version
        execSync(`git checkout --theirs "${file}"`, { cwd: mainRoot, stdio: "pipe" });
        execSync(`git add "${file}"`, { cwd: mainRoot, stdio: "pipe" });
        console.log(`[watcher] ${taskId}: resolved ${file} (took branch version)`);
      } else if (file === "tasks.md" || file === "decisions.md" || file === "id-map.json") {
        // Sync-generated files: take ours (main), pull-sync will regenerate
        execSync(`git checkout --ours "${file}"`, { cwd: mainRoot, stdio: "pipe" });
        execSync(`git add "${file}"`, { cwd: mainRoot, stdio: "pipe" });
        console.log(`[watcher] ${taskId}: resolved ${file} (kept main version, will regenerate)`);
      } else {
        // Source files: try taking theirs (the task's changes)
        // In a more sophisticated version, this could invoke an LLM
        execSync(`git checkout --theirs "${file}"`, { cwd: mainRoot, stdio: "pipe" });
        execSync(`git add "${file}"`, { cwd: mainRoot, stdio: "pipe" });
        console.log(`[watcher] ${taskId}: resolved ${file} (took branch version)`);
      }
    }

    // Commit the resolved merge
    execSync(`git commit --no-edit`, { cwd: mainRoot, stdio: "pipe" });
    console.log(`[watcher] ${taskId}: merge conflicts resolved and committed`);
    return true;
  } catch (err) {
    console.error(`[watcher] ${taskId}: failed to resolve merge conflicts:`, err);
    // Abort the merge to leave main clean
    try {
      execSync("git merge --abort", { cwd: mainRoot, stdio: "pipe" });
    } catch {
      // Already aborted or no merge in progress
    }
    return false;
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

    // Stage and commit the log file on main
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
 * Commit sync state changes (updated tasks.md, decisions.md, id-map.json) on main.
 */
function commitSyncState(mainRoot: string, taskId: string): void {
  try {
    // Stage sync-generated files
    execSync("git add tasks.md decisions.md id-map.json .logs/ 2>/dev/null || true", {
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
