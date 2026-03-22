import { readFileSync, existsSync, readdirSync, statSync, symlinkSync, lstatSync } from "fs";
import { execSync, spawn, ChildProcess } from "child_process";
import { resolve } from "path";
import { pullSync } from "./sync/pull";
import { tasksPath, worktreesDir, projectPath, buildHistoryDir } from "./lib/paths";
import { claimTask } from "./lib/supabase";
import { WORKTREE_SYMLINK_EXCLUDES } from "./watcher";

// --- Constants ---

const LOOP_DELAY_MS = 5000;
const DEFAULT_MAX_PARALLEL = 1;
const DEFAULT_MODEL = "claude-opus-4-6";
const MAX_ATTEMPTS = 3;

// --- Types ---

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
  model?: string;
  dryRun?: boolean;
}

interface SpawnedAgent {
  child: ChildProcess;
  shortId: string;
  worktreePath: string;
  branchName: string;
}

// --- State ---

const spawnedAgents: SpawnedAgent[] = [];

// --- Cleanup ---

const SIGTERM_WAIT_MS = 5000;

/**
 * Clean up all spawned agents: send SIGTERM, wait for graceful exit,
 * then remove worktrees and delete branches.
 *
 * The SIGTERM wait gives child processes time to write their final log
 * state before we remove the worktree from under them.
 */
async function cleanupAndExit(signal: string): Promise<void> {
  console.log(`\n[loop] Received ${signal}, cleaning up...`);
  const root = projectPath();

  // Step 1: Send SIGTERM to all agents
  for (const agent of spawnedAgents) {
    try {
      process.kill(agent.child.pid!, "SIGTERM");
      console.log(`[loop] Sent SIGTERM to ${agent.shortId} (PID: ${agent.child.pid})`);
    } catch {
      // Already exited
    }
  }

  // Step 2: Wait for agents to exit gracefully
  if (spawnedAgents.length > 0) {
    console.log(`[loop] Waiting ${SIGTERM_WAIT_MS}ms for agents to exit gracefully...`);
    await new Promise((r) => setTimeout(r, SIGTERM_WAIT_MS));
  }

  // Step 3: Force kill any remaining, then remove worktrees
  for (const agent of spawnedAgents) {
    try {
      process.kill(agent.child.pid!, "SIGKILL");
    } catch {
      // Already exited
    }

    try {
      execSync(`git worktree remove "${agent.worktreePath}" --force`, {
        cwd: root,
        stdio: "pipe",
      });
      console.log(`[loop] Removed worktree: ${agent.worktreePath}`);
    } catch {
      // Already removed
    }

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

  try {
    execSync("git worktree prune", { cwd: root, stdio: "pipe" });
    console.log("[loop] Pruned stale worktree references");
  } catch {
    // Ignore
  }

  console.log("[loop] Cleanup complete.");
  process.exit(0);
}

// --- Worktree helpers ---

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

// --- Log file helpers ---

/**
 * Count the number of attempt headers (## Attempt N) in a log file.
 * Used to enforce MAX_ATTEMPTS before spawning.
 */
export function countLogAttempts(logContent: string): number {
  const matches = logContent.match(/^## Attempt \d+/gm);
  return matches ? matches.length : 0;
}

/**
 * Find the log file for a given task short_id in the .build-history/ directory.
 * Returns the full path if found, null otherwise.
 */
export function findLogFile(logsDirPath: string, shortId: string): string | null {
  if (!existsSync(logsDirPath)) return null;
  const files = readdirSync(logsDirPath);
  const match = files.find(
    (f) => f.startsWith(`${shortId}-`) && f.endsWith(".md")
  );
  return match ? resolve(logsDirPath, match) : null;
}

/**
 * Load the id-map.json that maps short_ids to entity ULIDs.
 * Returns empty object if not found.
 */
function loadIdMap(): Record<string, string> {
  const path = projectPath("id-map.json");
  if (!existsSync(path)) return {};
  try {
    return JSON.parse(readFileSync(path, "utf-8"));
  } catch {
    return {};
  }
}

// --- Worktree environment setup ---

/**
 * Symlink items from the project root into a newly created worktree so that
 * agents can run npm test / npm run build without extra setup.
 *
 * Symlinks (not copies) to keep worktrees lightweight:
 * - .oftomorrow/ → project root's .oftomorrow/ (provides config.json)
 * - node_modules/ → project root's node_modules/ (provides dependencies)
 */
export function setupWorktreeEnvironment(worktreePath: string): void {
  const root = projectPath();

  const items = WORKTREE_SYMLINK_EXCLUDES;

  for (const item of items) {
    const target = resolve(root, item);
    const link = resolve(worktreePath, item);

    // Skip if the target doesn't exist in the project root
    if (!existsSync(target)) {
      console.log(`[loop] setupWorktreeEnv: ${item} not found in project root, skipping`);
      continue;
    }

    // Skip if already exists in the worktree (e.g., checked into git or already symlinked)
    // lstatSync is needed because existsSync returns false for broken symlinks
    try {
      if (lstatSync(link)) continue;
    } catch {
      // lstatSync throws if path doesn't exist at all — that's what we want
    }

    try {
      symlinkSync(target, link);
      console.log(`[loop] setupWorktreeEnv: symlinked ${item}`);
    } catch (err) {
      console.error(`[loop] setupWorktreeEnv: failed to symlink ${item}: ${err}`);
    }
  }
}

// --- Task parsing ---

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
    const taskMatch = line.match(
      /^- \[([ x])\] \*\*([\w-]+)\*\* — (.+)/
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

    if (currentTask && line.match(/^\s+- deps:/)) {
      const depsStr = line.replace(/^\s+- deps:\s*/, "");
      currentTask.deps = depsStr.split(",").map((d) => d.trim()).filter(Boolean);
    }
  }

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

// --- Agent spawning ---

/**
 * Create a worktree and spawn a Claude Code agent for a task.
 * Fire-and-forget per D022 — the watcher handles post-agent lifecycle.
 *
 * Returns true if the agent was spawned, false if skipped (max attempts
 * reached or claim failed).
 */
async function spawnAgent(task: TaskEntry, model: string): Promise<boolean> {
  const shortId = task.shortId;

  // --- Max-attempts check ---
  const logsDirPath = buildHistoryDir();
  const existingLogPath = findLogFile(logsDirPath, shortId);
  if (existingLogPath) {
    const logContent = readFileSync(existingLogPath, "utf-8");
    const attemptCount = countLogAttempts(logContent);
    if (attemptCount >= MAX_ATTEMPTS) {
      console.log(
        `[loop] ${shortId}: reached MAX_ATTEMPTS (${attemptCount}/${MAX_ATTEMPTS}) — auto-failing`
      );
      // Auto-fail in DB if we have a mapping
      const idMap = loadIdMap();
      const entityId = idMap[shortId];
      if (entityId) {
        try {
          const { updateEntity } = await import("./lib/supabase");
          await updateEntity(entityId, { status: "failed" });
          console.log(`[loop] ${shortId}: marked as failed in DB`);
        } catch (err) {
          console.error(`[loop] ${shortId}: failed to update DB status: ${err}`);
        }
      }
      return false;
    }
  }

  // --- Task claiming (optimistic locking) ---
  const idMap = loadIdMap();
  const entityId = idMap[shortId];
  if (entityId) {
    try {
      const { claimed } = await claimTask(entityId);
      if (!claimed) {
        console.log(
          `[loop] ${shortId}: could not claim — already in progress or completed`
        );
        return false;
      }
      console.log(`[loop] ${shortId}: claimed`);
    } catch (err) {
      console.error(`[loop] ${shortId}: claim error: ${err}`);
      return false;
    }
  }

  // --- Create worktree ---
  const worktreeBase = worktreesDir();
  const branchName = `task/${shortId.toLowerCase()}`;
  const worktreePath = `${worktreeBase}/${shortId.toLowerCase()}`;

  console.log(`[loop] Creating worktree for ${shortId} at ${worktreePath}...`);

  try {
    execSync(`mkdir -p "${worktreeBase}"`, { stdio: "pipe" });
    execSync(
      `git worktree add -b "${branchName}" "${worktreePath}" HEAD`,
      { stdio: "pipe", cwd: projectPath() }
    );
  } catch (err) {
    try {
      execSync(
        `git worktree add "${worktreePath}" "${branchName}"`,
        { stdio: "pipe", cwd: projectPath() }
      );
    } catch {
      throw new Error(`Failed to create worktree: ${err}`);
    }
  }

  // --- Set up worktree environment (symlinks) ---
  setupWorktreeEnvironment(worktreePath);

  // --- Spawn agent ---
  console.log(`[loop] Spawning agent for ${shortId} — ${task.name}`);

  const { CLAUDECODE: _, ...restEnv } = process.env;
  const env = { ...restEnv, TASK: shortId, PROJECT_ROOT: worktreePath };

  const child = spawn(
    "claude",
    [
      "-p",
      `You are working on task ${shortId}: ${task.name}. ` +
        `Read AGENTS.md for instructions. ` +
        `Create a log file at .build-history/${shortId}-*.md before starting.`,
      "--model", model,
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
    process.stdout.write(`[${shortId}] ${data.toString()}`);
  });

  child.stderr!.on("data", (data: Buffer) => {
    process.stderr.write(`[${shortId}] ${data.toString()}`);
  });

  child.on("close", (code) => {
    console.log(`[loop] Agent for ${shortId} exited with code ${code}`);
    const idx = spawnedAgents.findIndex((a) => a.shortId === shortId);
    if (idx !== -1) spawnedAgents.splice(idx, 1);
  });

  child.on("error", (err) => {
    console.error(`[loop] Agent for ${shortId} spawn error: ${err.message}`);
  });

  child.unref();

  spawnedAgents.push({ child, shortId, worktreePath, branchName });
  console.log(`[loop] Agent spawned for ${shortId} (PID: ${child.pid})`);
  return true;
}

// --- Iteration planning ---

interface SpawnPlan {
  shouldContinue: boolean;
  toSpawn: TaskEntry[];
}

/**
 * Pure decision logic: given current state, determine what to do.
 * Separated from side effects for testability.
 */
function computeSpawnPlan(
  eligible: TaskEntry[],
  activeCount: number,
  maxParallel: number,
  maxTasks: number,
  totalSpawned: number
): SpawnPlan {
  if (eligible.length === 0) {
    // No eligible + agents running = wait for watcher to finish and refresh tasks
    // No eligible + no agents = all done
    return { shouldContinue: activeCount > 0, toSpawn: [] };
  }

  const availableSlots = Math.max(0, maxParallel - activeCount);
  if (availableSlots === 0) {
    return { shouldContinue: true, toSpawn: [] };
  }

  const remaining = maxTasks - totalSpawned;
  const toSpawn = eligible.slice(0, Math.min(availableSlots, remaining));
  const wouldHitMax = totalSpawned + toSpawn.length >= maxTasks;

  return { shouldContinue: !wouldHitMax, toSpawn };
}

// --- Iteration ---

/**
 * Run one iteration of the loop. Returns true to keep looping, false to stop.
 */
async function runIteration(
  maxParallel: number,
  maxTasks: number,
  totalSpawned: number,
  model: string,
  dryRun: boolean
): Promise<{ shouldContinue: boolean; spawned: number }> {
  const tasks = parseTasksMd();
  const activeTaskIds = getActiveWorktreeTaskIds();
  const eligible = findEligibleTasks(tasks).filter(
    (t) => !activeTaskIds.has(t.shortId)
  );

  const activeCount = activeTaskIds.size;
  console.log(`[loop] Active agents: ${activeCount}/${maxParallel}, available slots: ${Math.max(0, maxParallel - activeCount)}`);

  const plan = computeSpawnPlan(eligible, activeCount, maxParallel, maxTasks, totalSpawned);

  if (plan.toSpawn.length === 0) {
    if (eligible.length === 0 && activeCount > 0) {
      console.log("[loop] No new eligible tasks — waiting for active agents to finish");
    } else if (eligible.length === 0) {
      console.log("[loop] No eligible tasks and no active agents — all done");
    } else {
      console.log("[loop] No available slots — waiting for agents to finish");
    }
    return { shouldContinue: plan.shouldContinue, spawned: 0 };
  }

  console.log(`[loop] Found ${eligible.length} eligible: ${eligible.map((t) => t.shortId).join(", ")}`);

  let spawned = 0;
  for (const task of plan.toSpawn) {
    if (dryRun) {
      console.log(`[loop] DRY RUN: Would spawn ${task.shortId} — ${task.name}`);
      spawned++;
      continue;
    }

    try {
      const didSpawn = await spawnAgent(task, model);
      if (didSpawn) spawned++;
    } catch (err) {
      console.error(`[loop] Failed to spawn ${task.shortId}: ${err}`);
    }
  }

  if (!plan.shouldContinue) {
    console.log("[loop] Reached max tasks limit.");
  }

  return { shouldContinue: plan.shouldContinue, spawned };
}

// --- Main loop ---

/**
 * Main loop runner.
 * Runs continuously by default (like the old app-builder pattern).
 * The loop itself keeps the process alive — no separate "wait for agents" step.
 */
export async function runLoop(options: LoopOptions = {}): Promise<void> {
  const maxParallel = options.maxParallel ?? DEFAULT_MAX_PARALLEL;
  const maxTasks = options.maxTasks ?? 999;
  const maxIterations = options.maxIterations ?? Infinity;
  const model = options.model ?? DEFAULT_MODEL;
  const dryRun = options.dryRun ?? false;

  // Set up signal handlers for clean shutdown
  process.on("SIGINT", () => { cleanupAndExit("SIGINT"); });
  process.on("SIGTERM", () => { cleanupAndExit("SIGTERM"); });

  console.log("[loop] Starting loop runner...");
  console.log(
    `[loop] Config: maxParallel=${maxParallel}, maxTasks=${maxTasks}, ` +
      `maxIterations=${maxIterations === Infinity ? "∞" : maxIterations}, ` +
      `model=${model}, loopDelay=${LOOP_DELAY_MS}ms`
  );

  // Pull-sync once at startup to get initial state from DB
  console.log("[loop] Running initial pull-sync...");
  await pullSync();

  // Commit sync files so worktrees branch from a clean HEAD
  try {
    execSync(
      'git add tasks.md decisions.md id-map.json && git diff --cached --quiet || git commit -m "Sync state from pull-sync"',
      { cwd: projectPath(), stdio: "pipe" }
    );
    console.log("[loop] Committed sync state to main");
  } catch {
    // Nothing to commit or not a git repo
  }

  // Commit any rotated log files before creating worktrees (D066)
  try {
    execSync("git add .build-history/logs/", { cwd: projectPath(), stdio: "pipe" });
    execSync("git diff --cached --quiet", { cwd: projectPath(), stdio: "pipe" });
  } catch {
    // git diff --cached --quiet exits non-zero when there ARE staged changes
    try {
      execSync(
        'git commit -m "chore: commit rotated build logs"',
        { cwd: projectPath(), stdio: "pipe" }
      );
      console.log("[loop] Committed rotated build logs");
    } catch {
      // Commit failed or nothing to commit
    }
  }

  let totalSpawned = 0;
  let iteration = 0;

  while (true) {
    if (iteration >= maxIterations) break;

    console.log(
      `\n[loop] === Iteration ${iteration + 1}/${maxIterations === Infinity ? "∞" : maxIterations} ===`
    );

    const result = await runIteration(maxParallel, maxTasks, totalSpawned, model, dryRun);
    totalSpawned += result.spawned;

    if (result.spawned > 0) {
      console.log(`[loop] Total spawned this session: ${totalSpawned}`);
    }

    if (!result.shouldContinue) break;

    iteration++;
    await new Promise((r) => setTimeout(r, LOOP_DELAY_MS));
  }

  console.log(`\n[loop] Loop ended. ${totalSpawned} total tasks spawned.`);
}

export { parseTasksMd, findEligibleTasks, computeSpawnPlan };

// --- CLI entry point ---

if (process.argv[1]?.endsWith("loop.ts")) {
  const args = process.argv.slice(2);
  const options: LoopOptions = {};

  const maxParallel = getArg(args, "--max-parallel");
  if (maxParallel) options.maxParallel = parseInt(maxParallel, 10);

  const maxTasks = getArg(args, "--max-tasks");
  if (maxTasks) options.maxTasks = parseInt(maxTasks, 10);

  const maxIterations = getArg(args, "--max-iterations");
  if (maxIterations) options.maxIterations = parseInt(maxIterations, 10);

  const model = getArg(args, "--model");
  if (model) options.model = model;

  if (args.includes("--dry-run")) options.dryRun = true;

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
