import { readFileSync, existsSync } from "fs";
import { execSync, spawn } from "child_process";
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
  dryRun?: boolean;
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
  const dryRun = options.dryRun || false;

  console.log("[loop] Starting loop runner...");
  console.log(`[loop] Config: maxParallel=${maxParallel}, maxTasks=${maxTasks}, maxIterations=${maxIterations}`);

  let totalSpawned = 0;

  for (let iteration = 0; iteration < maxIterations; iteration++) {
    console.log(`\n[loop] === Iteration ${iteration + 1}/${maxIterations} ===`);

    // Step 1: Pull-sync to get latest state
    console.log("[loop] Running pull-sync...");
    await pullSync();

    // Step 2: Parse tasks.md to find eligible tasks
    const tasks = parseTasksMd();
    const eligible = findEligibleTasks(tasks);

    if (eligible.length === 0) {
      console.log("[loop] No eligible tasks found. Waiting...");
      continue;
    }

    console.log(`[loop] Found ${eligible.length} eligible tasks: ${eligible.map((t) => t.shortId).join(", ")}`);

    // Step 3: Spawn up to maxParallel tasks
    const toSpawn = eligible.slice(0, Math.min(maxParallel, maxTasks - totalSpawned));

    for (const task of toSpawn) {
      if (totalSpawned >= maxTasks) break;

      if (dryRun) {
        console.log(`[loop] DRY RUN: Would spawn ${task.shortId} — ${task.name}`);
        totalSpawned++;
        continue;
      }

      try {
        await spawnAgent(task);
        totalSpawned++;
      } catch (err) {
        console.error(`[loop] Failed to spawn ${task.shortId}: ${err}`);
      }
    }

    console.log(`[loop] Total spawned: ${totalSpawned}`);

    if (totalSpawned >= maxTasks) {
      console.log("[loop] Reached max tasks limit.");
      break;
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
 * Fire-and-forget per D022.
 */
async function spawnAgent(task: TaskEntry): Promise<void> {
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

  // Fire-and-forget spawn of Claude Code
  const child = spawn(
    "claude",
    [
      "--print",
      `You are working on task ${task.shortId}: ${task.name}. ` +
        `Read AGENTS.md for instructions. Your worktree is at ${worktreePath}. ` +
        `Create a log file at .logs/${task.shortId}-*.md before starting.`,
    ],
    {
      cwd: worktreePath,
      stdio: "ignore",
      detached: true,
      env: {
        ...process.env,
        TASK: task.shortId,
        PROJECT_ROOT: worktreePath,
      },
    }
  );

  child.unref();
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
