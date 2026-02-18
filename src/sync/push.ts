import { readdirSync, readFileSync, existsSync } from "fs";
import { getSupabaseClient } from "../lib/supabase";
import { getConfig } from "../lib/config";
import { logsDir, projectPath } from "../lib/paths";
import { upsertEntityEmbedding } from "../lib/embeddings";
import { withRetry } from "../lib/retry";

// ── Push-sync mutex ──────────────────────────────────────────
// Prevents concurrent push-sync runs. If already running, callers
// get a skip instead of corrupting state.

let pushSyncLocked = false;

/** Check if push-sync is currently running. */
export function isPushSyncLocked(): boolean {
  return pushSyncLocked;
}

/** Reset the lock (for testing only). */
export function resetPushSyncLock(): void {
  pushSyncLocked = false;
}

interface LogParseResult {
  shortId: string;
  slug: string;
  result: "success" | "failed" | "in_progress" | "unknown";
  content: string;
}

/**
 * Push-sync: read .logs/ files, parse results, update entity status in DB.
 * D023: Log files are the sole completion signal.
 */
export async function pushSync(): Promise<void> {
  if (pushSyncLocked) {
    console.log("[push-sync] Already running — skipping concurrent invocation");
    return;
  }

  pushSyncLocked = true;
  try {
    await pushSyncInternal();
  } finally {
    pushSyncLocked = false;
  }
}

async function pushSyncInternal(): Promise<void> {
  const config = getConfig();
  const client = getSupabaseClient();
  const companyId = config.company_id;

  console.log("[push-sync] Starting...");

  // Read id-map.json for short_id → id mapping
  const idMapPath = projectPath("id-map.json");
  if (!existsSync(idMapPath)) {
    console.log("[push-sync] No id-map.json found. Run pull-sync first.");
    return;
  }
  const idMap: Record<string, string> = JSON.parse(
    readFileSync(idMapPath, "utf-8")
  );

  // Read all log files
  const logsDirPath = logsDir();
  if (!existsSync(logsDirPath)) {
    console.log("[push-sync] No .logs/ directory found.");
    return;
  }

  const logFiles = readdirSync(logsDirPath).filter((f) => f.endsWith(".md"));
  console.log(`[push-sync] Found ${logFiles.length} log files`);

  let updated = 0;
  let skipped = 0;

  for (const file of logFiles) {
    const parsed = parseLogFile(file, readFileSync(`${logsDirPath}/${file}`, "utf-8"));
    if (!parsed) {
      skipped++;
      continue;
    }

    const entityId = idMap[parsed.shortId];
    if (!entityId) {
      console.log(`[push-sync] No entity found for ${parsed.shortId}, skipping`);
      skipped++;
      continue;
    }

    // Determine new status based on result
    let newStatus: string | null = null;
    if (parsed.result === "success") {
      newStatus = "completed";
    } else if (parsed.result === "failed") {
      newStatus = "failed";
    } else if (parsed.result === "in_progress") {
      newStatus = "in_progress";
    }

    if (!newStatus) {
      skipped++;
      continue;
    }

    const retryOpts = { onRetry: (err: unknown, attempt: number) => {
      console.log(`[push-sync] Retry attempt ${attempt} for ${parsed.shortId}: ${err}`);
    }};

    // Check current status to avoid unnecessary updates
    const { data: current } = await withRetry(
      () => client
        .from("entities")
        .select("status")
        .eq("id", entityId)
        .single(),
      retryOpts,
    );

    if (current?.status === newStatus) {
      skipped++;
      continue;
    }

    // Update entity status
    const { error } = await withRetry(
      () => client
        .from("entities")
        .update({
          status: newStatus,
          updated_at: Date.now(),
        })
        .eq("id", entityId),
      retryOpts,
    );

    if (error) {
      console.error(`[push-sync] Failed to update ${parsed.shortId}: ${error.message}`);
      continue;
    }

    console.log(`[push-sync] Updated ${parsed.shortId} → ${newStatus}`);
    updated++;

    // Update embedding on status change
    try {
      await upsertEntityEmbedding(entityId);
    } catch {
      // Non-fatal — embeddings may not be configured
    }
  }

  console.log(
    `[push-sync] Done. Updated: ${updated}, Skipped: ${skipped}`
  );
}

/**
 * Parse a log file to extract short_id and result status.
 */
function parseLogFile(filename: string, content: string): LogParseResult | null {
  // Extract short_id from filename: T001-slug.md → T001
  const match = filename.match(/^(T\d+)-(.+)\.md$/);
  if (!match) return null;

  const shortId = match[1];
  const slug = match[2];

  // Parse result from content
  const result = parseResult(content);

  return { shortId, slug, result, content };
}

/**
 * Parse the Result field from log content.
 * D023: Only "Result: Success" marks a task completed.
 */
function parseResult(
  content: string
): "success" | "failed" | "in_progress" | "unknown" {
  // Find the last Result line (in case of multiple attempts)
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

export { parseLogFile, parseResult };

// Run standalone
if (process.argv[1]?.endsWith("push.ts")) {
  pushSync()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("[push-sync] Error:", err);
      process.exit(1);
    });
}
