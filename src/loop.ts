import { readFileSync, existsSync, readdirSync, statSync } from "fs";
import { execSync, spawn, ChildProcess } from "child_process";
import { pullSync } from "./sync/pull";
import { tasksPath, worktreesDir, projectPath } from "./lib/paths";

interface TaskEntry {
  shortId: string;
  name: string;
  completed: boolean;
  deps: string[];
}

interface LoopOptions {
  maxParallel?: number;
  maxTasks?: number;
  maxIterations?: number;
  pollInterval?: number;
  dryRun?: boolean;
}

// Track spawned agents for cleanup on SIGINT
interface SpawnedAgent {
  child: ChildProcess;
  shortId: string;
  worktreePath: string;
  branchName: string;
}

const spawnedAgents: SpawnedAgent[] = [];

/**
 * Clean up all spawned agents: kill processes, remove worktrees, delete branches.
 */
function cleanupAndExit(signal: string): void {
  console.log(`\n[loop] Received ${signal}, cleaning up...`);
  const root = projectPath();

  for (const agent of spawnedAgents) {
    // Kill agent process
    try {
      process.kill(agent.child.pid!, "SIGTERM");
      console.log(`[loop] Killed ${agent.shortId} (PID: ${agent.child.pid})`);
    } catch {
      // Already exited
    }

    // Remove worktree
    try {
      execSync(`git worktree remove "${agent.worktreePath}" --force`, {
        cwd: root,
        stdio: "pipe",
      });
      console.log(`[loop] Removed worktree: ${agent.worktreePath}`);
    } catch {
      // Already removed
    }

    // Delete branch
    try {
      execSync(`git branch -D "${agent.branchName}"`, {
        cwd: root,
        stdio: "pipe",
      });
      console.log(`[loop] Deleted branch: ${agent.branchName}`);
    } catch {
      // Already deleted
    }
  }

  // Prune stale worktree references
  try {
    execSync("git worktree prune", { cwd: root, stdio: "pipe" });
  } catch {
    // Ignore
  }

  console.log("[loop] Cleanup complete.");
  process.exit(0);
}

/**
 * Get task short_ids that have active worktrees.
 */
function getActiveWorktreeTaskIds(): Set<string> {
  const wtDir = worktreesDir();
  if (!existsSync(wtDir)) return new Set();

  const entries = readdirSync(wtDir).filter((e) => {
    try {
      return statSync(`${wtDir}/${e}`).isDirectory();
    } catch {
      return false;
    }
  });

  return new Set(entries.map((e) => e.toUpperCase()));
}

/**
 * Main loop runner.
 * D022: Spawner discovers eligible tasks, creates worktrees, spawns agents.
 * Fire-and-forget — the watcher handles commit/merge/sync/cleanup.
 */
export async function runLoop(options: LoopOptions = {}): Promise<void> {
  const maxParallel = options.maxParallel || 1;
  const maxTasks = options.maxTasks || Infinity;
  const maxIterations = options.maxIterations || 1;
  const pollInterval = options.pollInterval || 10000;
  const dryRun = options.dryRun || false;

  // Set up signal handlers for clean shutdown
  process.on("SIGINT", () => cleanupAndExit("SIGINT"));
  process.on("SIGTERM", () => cleanupAndExit("SIGTERM"));

  console.log("[loop] Starting loop runner...");
  console.log(`[loop] Config: maxParallel=${maxParallel}, maxTasks=${maxTasks}, maxIterations=${maxIterations}, pollInterval=${pollInterval}ms`);

  // Pull-sync once at startup to get initial state from DB
  console.log("[loop] Running initial pull-sync...");
  await pullSync();

  let totalSpawned = 0;

  for (let iteration = 0; iteration < maxIterations; iteration++) {
    console.log(`\n[loop] === Iteration ${iteration + 1}/${maxIterations} ===`);

    // Read local tasks.md (updated by watcher, no DB call)
    const tasks = parseTasksMd();
    const activeTaskIds = getActiveWorktreeTaskIds();
    const eligible = findEligibleTasks(tasks).filter(
      (t) => !activeTaskIds.has(t.shortId)
    );

    const activeCount = activeTaskIds.size;
    const availableSlots = Math.max(0, maxParallel - activeCount);

    console.log(`[loop] Active agents: ${activeCount}/${maxParallel}, available slots: ${availableSlots}`);

    if (eligible.length === 0) {
      if (activeCount > 0) {
        console.log("[loop] No new eligible tasks — waiting for active agents to finish");
      } else {
        console.log("[loop] No eligible tasks found.");
      }
    } else {
      console.log(`[loop] Found ${eligible.length} eligible: ${eligible.map((t) => t.shortId).join(", ")}`);

      const toSpawn = eligible.slice(0, Math.min(availableSlots, maxTasks - totalSpawned));

      for (const task of toSpawn) {
        if (totalSpawned >= maxTasks) break;

        if (dryRun) {
          console.log(`[loop] DRY RUN: Would spawn ${task.shortId} — ${task.name}`);
          totalSpawned++;
          continue;
        }

        try {
          spawnAgent(task);
          totalSpawned++;
        } catch (err) {
          console.error(`[loop] Failed to spawn ${task.shortId}: ${err}`);
        }
      }

      console.log(`[loop] Total spawned this session: ${totalSpawned}`);

      if (totalSpawned >= maxTasks) {
        console.log("[loop] Reached max tasks limit.");
        break;
      }
    }

    // Sleep between iterations (skip after last)
    if (iteration < maxIterations - 1) {
      await new Promise((r) => setTimeout(r, pollInterval));
    }
  }

  console.log(`\n[loop] Loop complete. Spawned ${totalSpawned} total tasks.`);
}

/**
 * Parse tasks.md into structured task entries.
 */
function parseTasksMd(): TaskEntry[] {
  const path = tasksPath();
  if (!existsSync(path)) return [];

  const content = readFileSync(path, "utf-8");
  const tasks: TaskEntry[] = [];
  let currentTask: Partial<TaskEntry> | null = null;

  for (const line of content.split("\n")) {
    // Match task lines: - [ ] **T001** — Name  or  - [x] **T001** — Name
    const taskMatch = line.match(
      /^- \[([ x])\] \*\*(\w+)\*\* — (.+)/
    );
    if (taskMatch) {
      if (currentTask?.shortId) {
        tasks.push(currentTask as TaskEntry);
      }
      currentTask = {
        shortId: taskMatch[2],
        name: taskMatch[3],
        completed: taskMatch[1] === "x",
        deps: [],
      };
      continue;
    }

    // Match deps line
    if (currentTask && line.match(/^\s+- deps:/)) {
      const depsStr = line.replace(/^\s+- deps:\s*/, "");
      currentTask.deps = depsStr.split(",").map((d) => d.trim()).filter(Boolean);
    }
  }

  // Push last task
  if (currentTask?.shortId) {
    tasks.push(currentTask as TaskEntry);
  }

  return tasks;
}

/**
 * Find eligible tasks: unchecked tasks whose deps are all checked.
 */
function findEligibleTasks(tasks: TaskEntry[]): TaskEntry[] {
  const completedSet = new Set(
    tasks.filter((t) => t.completed).map((t) => t.shortId)
  );

  return tasks.filter((t) => {
    if (t.completed) return false;
    return t.deps.every((dep) => completedSet.has(dep));
  });
}

/**
 * Create a worktree and spawn a Claude Code agent for a task.
 * Fire-and-forget per D022 — the watcher handles post-agent lifecycle.
 */
function spawnAgent(task: TaskEntry): void {
  const worktreeBase = worktreesDir();
  const branchName = `task/${task.shortId.toLowerCase()}`;
  const worktreePath = `${worktreeBase}/${task.shortId.toLowerCase()}`;

  console.log(`[loop] Creating worktree for ${task.shortId} at ${worktreePath}...`);

  // Create worktree
  try {
    execSync(`mkdir -p "${worktreeBase}"`, { stdio: "pipe" });
    execSync(
      `git worktree add -b "${branchName}" "${worktreePath}" HEAD`,
      { stdio: "pipe", cwd: projectPath() }
    );
  } catch (err) {
    // Branch might already exist
    try {
      execSync(
        `git worktree add "${worktreePath}" "${branchName}"`,
        { stdio: "pipe", cwd: projectPath() }
      );
    } catch {
      throw new Error(`Failed to create worktree: ${err}`);
    }
  }

  console.log(`[loop] Spawning agent for ${task.shortId} — ${task.name}`);

  // Build env without CLAUDECODE to allow nested invocation
  const env = { ...process.env, TASK: task.shortId, PROJECT_ROOT: worktreePath };
  delete env.CLAUDECODE;

  // Fire-and-forget: spawn detached, pipe output for visibility
  const child = spawn(
    "claude",
    [
      "-p",
      `You are working on task ${task.shortId}: ${task.name}. ` +
        `Read AGENTS.md for instructions. Your worktree is at ${worktreePath}. ` +
        `Create a log file at .logs/${task.shortId}-*.md before starting.`,
      "--verbose",
      "--dangerously-skip-permissions",
      "--output-format",
      "stream-json",
    ],
    {
      cwd: worktreePath,
      stdio: ["ignore", "pipe", "pipe"],
      env,
      detached: true,
    }
  );

  child.stdout!.on("data", (data: Buffer) => {
    process.stdout.write(`[${task.shortId}] ${data.toString()}`);
  });

  child.stderr!.on("data", (data: Buffer) => {
    process.stderr.write(`[${task.shortId}] ${data.toString()}`);
  });

  child.on("close", (code) => {
    console.log(`[loop] Agent for ${task.shortId} exited with code ${code}`);
    // Remove from tracked agents
    const idx = spawnedAgents.findIndex((a) => a.shortId === task.shortId);
    if (idx !== -1) spawnedAgents.splice(idx, 1);
  });

  child.on("error", (err) => {
    console.error(`[loop] Agent for ${task.shortId} spawn error: ${err.message}`);
  });

  child.unref();

  // Track for SIGINT cleanup
  spawnedAgents.push({ child, shortId: task.shortId, worktreePath, branchName });
  console.log(`[loop] Agent spawned for ${task.shortId} (PID: ${child.pid})`);
}

export { parseTasksMd, findEligibleTasks };

// CLI entry point
if (process.argv[1]?.endsWith("loop.ts")) {
  const args = process.argv.slice(2);
  const options: LoopOptions = {
    maxParallel: parseInt(getArg(args, "--max-parallel") || "1", 10),
    maxTasks: parseInt(getArg(args, "--max-tasks") || "999", 10),
    maxIterations: parseInt(getArg(args, "--max-iterations") || "1", 10),
    pollInterval: parseInt(getArg(args, "--poll-interval") || "10000", 10),
    dryRun: args.includes("--dry-run"),
  };

  runLoop(options)
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("[loop] Error:", err);
      process.exit(1);
    });
}

function getArg(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx >= 0 && idx + 1 < args.length) return args[idx + 1];
  return undefined;
}
