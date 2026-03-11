/**
 * Shared log result parser — used by push-sync and watcher.
 * D023: Only "Result: Success" marks a task completed.
 */

export type LogResult = "success" | "failed" | "in_progress" | "unknown";

/**
 * Test if a line contains a result declaration by stripping bold markers first (D067).
 * Returns the extracted value (e.g. "Success", "Failed — reason") or null.
 */
function extractResultValue(line: string): string | null {
  // Strip all ** bold markers, then look for Result: <value>
  const stripped = line.replace(/\*\*/g, "");
  const match = stripped.match(/Result:\s*(.+)/i);
  return match ? match[1].trim() : null;
}

/**
 * Parse the Result field from log content.
 * Finds the last Result line (in case of multiple attempts)
 * and classifies it. Tolerates formatting variations (D067).
 */
export function parseResult(content: string): LogResult {
  const lines = content.split("\n");
  let lastValue: string | null = null;

  for (const line of lines) {
    const value = extractResultValue(line);
    if (value) lastValue = value;
  }

  if (!lastValue) return "unknown";

  const lower = lastValue.toLowerCase();
  if (lower.includes("success")) return "success";
  if (lower.includes("fail")) return "failed";
  if (lower.includes("in progress")) return "in_progress";

  return "unknown";
}

/**
 * Normalize a non-standard result line to the canonical **Result:** format.
 * Returns the content with the last result line rewritten, or unchanged if already canonical.
 */
export function normalizeResultLine(content: string): string {
  const lines = content.split("\n");
  let lastResultIdx = -1;

  for (let i = lines.length - 1; i >= 0; i--) {
    if (extractResultValue(lines[i]) !== null) {
      lastResultIdx = i;
      break;
    }
  }

  if (lastResultIdx === -1) return content;

  const line = lines[lastResultIdx];
  const value = extractResultValue(line)!;
  const canonical = `**Result:** ${value}`;

  if (line.trim() === canonical) return content;

  const leadingWs = line.match(/^(\s*)/)?.[1] || "";
  lines[lastResultIdx] = leadingWs + canonical;
  return lines.join("\n");
}
