import { spawn } from "child_process";
import {
  readFileSync,
  writeFileSync,
  existsSync,
  openSync,
  readSync,
  statSync,
  watch,
  closeSync,
  mkdirSync,
  renameSync,
} from "fs";
import { resolve, dirname } from "path";
import { pidFilePath, logsDir } from "./paths";

export interface ProcessInfo {
  pid: number;
  command: string;
  logFile: string;
  startedAt: number;
}

export interface ProcessState {
  loop?: ProcessInfo;
  watcher?: ProcessInfo;
}

export interface ProcessStatus {
  loop: { running: boolean; pid?: number; logFile?: string; startedAt?: number };
  watcher: { running: boolean; pid?: number; logFile?: string; startedAt?: number };
}

function readPidFile(): ProcessState {
  try {
    const pidFile = pidFilePath();
    if (existsSync(pidFile)) {
      return JSON.parse(readFileSync(pidFile, "utf-8"));
    }
  } catch {
    // Corrupted file — start fresh
  }
  return {};
}

function writePidFile(state: ProcessState): void {
  const pidFile = pidFilePath();
  mkdirSync(dirname(pidFile), { recursive: true });
  writeFileSync(pidFile, JSON.stringify(state, null, 2));
}

function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/**
 * Spawn a detached process that writes stdout/stderr to a log file.
 * Returns the PID immediately — does not wait for process to finish.
 */
export function spawnDetached(
  name: "loop" | "watcher",
  command: string,
  args: string[],
  logFile: string,
  cwd: string,
  env?: Record<string, string | undefined>
): number {
  // Ensure logs directory exists
  mkdirSync(dirname(logFile), { recursive: true });

  // Rotate existing log to {name}-{epoch}.log
  if (existsSync(logFile)) {
    const epoch = Date.now();
    const base = logFile.replace(/\.log$/, "");
    try {
      renameSync(logFile, `${base}-${epoch}.log`);
    } catch {
      // If rename fails (e.g., file locked), continue with append
    }
  }

  const fd = openSync(logFile, "a");

  const child = spawn(command, args, {
    cwd,
    stdio: ["ignore", fd, fd],
    detached: true,
    env: { ...process.env, ...env },
  });

  child.unref();
  closeSync(fd);

  const pid = child.pid!;

  const state = readPidFile();
  state[name] = {
    pid,
    command: `${command} ${args.join(" ")}`,
    logFile,
    startedAt: Date.now(),
  };
  writePidFile(state);

  return pid;
}

/**
 * Get the status of tracked processes.
 */
export function getProcessStatus(): ProcessStatus {
  const state = readPidFile();

  const checkProcess = (
    info?: ProcessInfo
  ): ProcessStatus["loop"] => {
    if (!info) return { running: false };
    const running = isProcessAlive(info.pid);
    if (!running) {
      // Clean up dead process from state
      return { running: false, pid: info.pid, logFile: info.logFile, startedAt: info.startedAt };
    }
    return { running: true, pid: info.pid, logFile: info.logFile, startedAt: info.startedAt };
  };

  const result = {
    loop: checkProcess(state.loop),
    watcher: checkProcess(state.watcher),
  };

  // Clean up dead entries from PID file
  if (!result.loop.running && state.loop) {
    delete state.loop;
    writePidFile(state);
  }
  if (!result.watcher.running && state.watcher) {
    delete state.watcher;
    writePidFile(state);
  }

  return result;
}

/**
 * Kill a tracked process by name.
 */
export function killProcess(name: "loop" | "watcher"): boolean {
  const state = readPidFile();
  const info = state[name];
  if (!info) return false;

  try {
    // Kill the entire process group (negative PID)
    process.kill(-info.pid, "SIGTERM");
  } catch {
    try {
      // Fallback: kill just the process
      process.kill(info.pid, "SIGTERM");
    } catch {
      // Already dead
    }
  }

  delete state[name];
  writePidFile(state);
  return true;
}

/**
 * Get the current size of a log file (for byte offsets).
 */
export function getLogFileSize(logFile: string): number {
  try {
    return statSync(logFile).size;
  } catch {
    return 0;
  }
}

/**
 * Read a chunk of a log file from a byte offset.
 * Returns the data and the new offset.
 */
export function readLogChunk(
  logFile: string,
  fromByte: number
): { data: string; newOffset: number } {
  try {
    const size = statSync(logFile).size;
    if (fromByte >= size) return { data: "", newOffset: fromByte };

    const fd = openSync(logFile, "r");
    const length = size - fromByte;
    const buffer = Buffer.alloc(length);
    readSync(fd, buffer, 0, length, fromByte);
    closeSync(fd);

    return { data: buffer.toString("utf-8"), newOffset: size };
  } catch {
    return { data: "", newOffset: fromByte };
  }
}

/**
 * Watch a log file for changes and call a callback with new data.
 * Returns a cleanup function to stop watching.
 */
export function tailLog(
  logFile: string,
  fromByte: number,
  callback: (data: string, newOffset: number) => void
): () => void {
  let offset = fromByte;
  let closed = false;

  // Initial read for catch-up
  const initial = readLogChunk(logFile, offset);
  if (initial.data) {
    callback(initial.data, initial.newOffset);
    offset = initial.newOffset;
  }

  // Poll for new data (more reliable than fs.watch across platforms)
  const interval = setInterval(() => {
    if (closed) return;
    const chunk = readLogChunk(logFile, offset);
    if (chunk.data) {
      callback(chunk.data, chunk.newOffset);
      offset = chunk.newOffset;
    }
  }, 500);

  // Also use fs.watch as a complement for faster response
  let watcher: ReturnType<typeof watch> | null = null;
  try {
    if (existsSync(logFile)) {
      watcher = watch(logFile, () => {
        if (closed) return;
        const chunk = readLogChunk(logFile, offset);
        if (chunk.data) {
          callback(chunk.data, chunk.newOffset);
          offset = chunk.newOffset;
        }
      });
    }
  } catch {
    // fs.watch may not be available
  }

  return () => {
    closed = true;
    clearInterval(interval);
    watcher?.close();
  };
}
