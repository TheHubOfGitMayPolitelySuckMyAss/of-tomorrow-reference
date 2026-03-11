/**
 * Shared log result parser — used by push-sync and watcher.
 * D023: Only "Result: Success" marks a task completed.
 */

export type LogResult = "success" | "failed" | "in_progress" | "unknown";

/**
 * Parse the Result field from log content.
 * Finds the last **Result line at the start of a line (in case of multiple attempts)
 * and classifies it. Tolerates formatting variations (D067):
 * **Result:** X, **Result**: X, **Result** X, **Result:**X
 */
export function parseResult(content: string): LogResult {
  // Match **Result at line start — anchored to prevent matching mid-line prose
  const resultLines = content.match(/^\s*\*\*Result\b.*$/gm);
  if (!resultLines || resultLines.length === 0) return "unknown";

  const lastResult = resultLines[resultLines.length - 1];
  // Strip bold markers and extract value after "Result" + optional colon
  const stripped = lastResult.replace(/\*\*/g, "").trim();
  const valueMatch = stripped.match(/^Result[:\s]*(.+)/i);
  if (!valueMatch) return "unknown";

  const value = valueMatch[1].trim().toLowerCase();

  if (value.includes("success")) return "success";
  if (value.includes("fail")) return "failed";
  if (value.includes("in progress")) return "in_progress";

  return "unknown";
}
