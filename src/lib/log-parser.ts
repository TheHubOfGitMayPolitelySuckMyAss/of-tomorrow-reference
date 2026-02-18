/**
 * Shared log result parser — used by push-sync and watcher.
 * D023: Only "Result: Success" marks a task completed.
 */

export type LogResult = "success" | "failed" | "in_progress" | "unknown";

/**
 * Parse the Result field from log content.
 * Finds the last **Result:** line (in case of multiple attempts)
 * and classifies it.
 */
export function parseResult(content: string): LogResult {
  const resultLines = content.match(/\*\*Result:\*\*\s*(.+)/g);
  if (!resultLines || resultLines.length === 0) return "unknown";

  const lastResult = resultLines[resultLines.length - 1];
  const resultMatch = lastResult.match(/\*\*Result:\*\*\s*(.+)/);
  if (!resultMatch) return "unknown";

  const value = resultMatch[1].trim().toLowerCase();

  if (value.includes("success")) return "success";
  if (value.includes("fail")) return "failed";
  if (value.includes("in progress")) return "in_progress";

  return "unknown";
}
