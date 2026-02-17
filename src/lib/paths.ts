import { resolve } from "path";

/**
 * Resolves the project root directory.
 * Uses PROJECT_ROOT env var if set, otherwise uses cwd.
 */
export function resolveProjectRoot(): string {
  return process.env.PROJECT_ROOT || process.cwd();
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

/** Path to the .logs directory. */
export function logsDir(): string {
  return projectPath(".logs");
}

/** Path to a specific log file. */
export function logPath(taskId: string, slug: string): string {
  return projectPath(".logs", `${taskId}-${slug}.md`);
}

/** Path to the worktrees directory. */
export function worktreesDir(): string {
  return projectPath("worktrees");
}
