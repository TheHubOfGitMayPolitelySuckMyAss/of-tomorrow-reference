import { existsSync, realpathSync } from "fs";
import { resolve } from "path";

/**
 * Resolves the project root directory — the outermost ancestor
 * containing .oftomorrow/config.json.
 *
 * 1. If PROJECT_ROOT env var is set, return resolve(PROJECT_ROOT)
 * 2. Otherwise, walk up from cwd to find the outermost .oftomorrow/config.json
 * 3. Fallback to cwd if none found
 *
 * This is critical for submodule installs where cwd is /parent/dev
 * but the config lives at /parent/.oftomorrow/config.json.
 */
export function resolveProjectRoot(): string {
  const envRoot = process.env.PROJECT_ROOT;
  if (envRoot) {
    return resolve(envRoot);
  }

  // Use realpathSync to handle macOS /var → /private/var symlinks
  let dir: string;
  try {
    dir = realpathSync(process.cwd());
  } catch {
    dir = process.cwd();
  }

  const root = resolve("/");
  let outermost: string | null = null;

  while (dir !== root) {
    if (existsSync(resolve(dir, ".oftomorrow", "config.json"))) {
      outermost = dir;
    }
    dir = resolve(dir, "..");
  }

  return outermost ?? process.cwd();
}

/**
 * Returns the dev tool's own root directory (always cwd).
 * Use this when you need to locate files within the dev tool itself
 * (e.g., loop.ts, watcher.ts) rather than the parent project.
 */
export function devToolRoot(): string {
  return process.cwd();
}

/** Resolve a path relative to the project root. */
export function projectPath(...segments: string[]): string {
  return resolve(resolveProjectRoot(), ...segments);
}

/** Path to the .oftomorrow config directory. */
export function configDir(): string {
  return projectPath(".oftomorrow");
}

/** Path to the .oftomorrow/config.json file. */
export function configPath(): string {
  return projectPath(".oftomorrow", "config.json");
}

/** Path to the decisions.md file. */
export function decisionsPath(): string {
  return projectPath("decisions.md");
}

/** Path to the tasks.md file. */
export function tasksPath(): string {
  return projectPath("tasks.md");
}

/** Path to the .build-history directory. */
export function buildHistoryDir(): string {
  return projectPath(".build-history");
}

/** Path to a specific build history file. */
export function buildHistoryPath(taskId: string, slug: string): string {
  return projectPath(".build-history", `${taskId}-${slug}.md`);
}

/** Path to the .build-history/logs directory. */
export function logsDir(): string {
  return projectPath(".build-history", "logs");
}

/** Path to a specific service log file. */
export function logFilePath(service: "loop" | "watcher"): string {
  return projectPath(".build-history", "logs", `${service}.log`);
}

/** Path to the process state PID file. */
export function pidFilePath(): string {
  return projectPath(".build-history", "logs", "processes.json");
}

/** Path to the worktrees directory. */
export function worktreesDir(): string {
  return projectPath("worktrees");
}
