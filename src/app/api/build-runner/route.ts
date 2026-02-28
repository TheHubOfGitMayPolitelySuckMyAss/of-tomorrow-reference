import { resolve } from "path";
import { devToolRoot, resolveProjectRoot, logFilePath } from "@/lib/paths";
import {
  spawnDetached,
  getProcessStatus,
  killProcess,
  getLogFileSize,
} from "@/lib/process-manager";

/**
 * POST /api/build-runner
 *
 * Spawns `tsx src/loop.ts` as a detached process that writes to a log file.
 * Auto-starts the watcher first if not running.
 * Returns immediately with {pid, logFile}.
 *
 * Body: { mode: "next" | "all", maxParallel?: number, model?: string, dryRun?: boolean }
 * Query: ?process=watcher to start watcher independently
 */
export async function POST(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const processType = url.searchParams.get("process");

  if (processType === "watcher") {
    return startWatcher();
  }

  const status = getProcessStatus();

  if (status.loop.running) {
    return Response.json(
      { error: "A build is already running. Cancel it first." },
      { status: 409 }
    );
  }

  let body: {
    mode: "next" | "all";
    maxParallel?: number;
    model?: string;
    dryRun?: boolean;
  };

  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const projectRoot = resolveProjectRoot();
  const toolRoot = devToolRoot();

  // Auto-start watcher if not running
  if (!status.watcher.running) {
    startWatcherProcess(toolRoot, projectRoot);
  }

  // Build loop args
  const loopScript = resolve(toolRoot, "src", "loop.ts");
  const args = ["tsx", loopScript];

  if (body.mode === "next") {
    args.push("--max-tasks", "1");
  }

  if (body.maxParallel) {
    args.push("--max-parallel", String(body.maxParallel));
  }

  if (body.model) {
    args.push("--model", body.model);
  }

  if (body.dryRun) {
    args.push("--dry-run");
  }

  const loopLog = logFilePath("loop");
  const pid = spawnDetached("loop", "npx", args, loopLog, toolRoot, {
    PROJECT_ROOT: projectRoot,
  });

  return Response.json({ pid, logFile: loopLog });
}

/**
 * GET /api/build-runner
 *
 * Returns the status of both loop and watcher processes.
 * Includes logFiles paths so the client doesn't hardcode them.
 */
export async function GET(): Promise<Response> {
  const status = getProcessStatus();
  const loopLogPath = logFilePath("loop");
  const watcherLogPath = logFilePath("watcher");
  return Response.json({
    ...status,
    logFiles: {
      loop: loopLogPath,
      watcher: watcherLogPath,
    },
    logSizes: {
      loop: getLogFileSize(loopLogPath),
      watcher: getLogFileSize(watcherLogPath),
    },
  });
}

/**
 * DELETE /api/build-runner
 *
 * Kills a process. Query: ?process=loop|watcher (default: loop)
 */
export async function DELETE(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const processName = (url.searchParams.get("process") || "loop") as
    | "loop"
    | "watcher";

  const killed = killProcess(processName);

  if (!killed) {
    return Response.json(
      { error: `No active ${processName} process to cancel` },
      { status: 404 }
    );
  }

  return Response.json({ status: "cancelled", process: processName });
}

function startWatcherProcess(toolRoot: string, projectRoot: string): number {
  const watcherScript = resolve(toolRoot, "src", "watcher.ts");
  const pid = spawnDetached(
    "watcher",
    "npx",
    ["tsx", watcherScript],
    logFilePath("watcher"),
    toolRoot,
    { PROJECT_ROOT: projectRoot }
  );
  return pid;
}

function startWatcher(): Response {
  const status = getProcessStatus();
  if (status.watcher.running) {
    return Response.json(
      { error: "Watcher is already running." },
      { status: 409 }
    );
  }

  const projectRoot = resolveProjectRoot();
  const toolRoot = devToolRoot();
  const pid = startWatcherProcess(toolRoot, projectRoot);
  const watcherLog = logFilePath("watcher");

  return Response.json({ pid, logFile: watcherLog });
}
