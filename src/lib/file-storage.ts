import { getSupabaseClient } from "./supabase";
import { getConfig } from "./config";

const INLINE_THRESHOLD = 50 * 1024; // 50KB
const BUCKET = "entity-files";

/**
 * Check if data exceeds the inline storage threshold.
 */
export function isLargePayload(data: unknown): boolean {
  const size = JSON.stringify(data).length;
  return size > INLINE_THRESHOLD;
}

/**
 * Upload a file to entity storage.
 * Path: entity-files/{company_id}/{entity_id}/{filename}
 */
export async function uploadEntityFile(
  entityId: string,
  file: Blob | Buffer,
  filename: string,
  contentType?: string
): Promise<{ url: string; path: string }> {
  const client = getSupabaseClient();
  const config = getConfig();
  const path = `${config.company_id}/${entityId}/${filename}`;

  const { error } = await client.storage
    .from(BUCKET)
    .upload(path, file, {
      contentType,
      upsert: true,
    });

  if (error) throw new Error(`uploadEntityFile failed: ${error.message}`);

  const {
    data: { publicUrl },
  } = client.storage.from(BUCKET).getPublicUrl(path);

  return { url: publicUrl, path };
}

/**
 * Store input/output data, auto-routing between inline JSONB and file storage.
 * Returns the data to store in the entity (either inline or a file reference).
 */
export async function storeInputOutput(
  entityId: string,
  field: "input_data" | "output_data",
  data: unknown
): Promise<unknown> {
  if (!isLargePayload(data)) {
    return data;
  }

  // Large payload — store as file
  const filename = `${field}.json`;
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });

  const { url } = await uploadEntityFile(entityId, blob, filename, "application/json");

  return {
    type: "file",
    url,
    mime_type: "application/json",
    original_size: JSON.stringify(data).length,
  };
}

/**
 * Download a file from entity storage.
 */
export async function downloadEntityFile(
  path: string
): Promise<Blob> {
  const client = getSupabaseClient();
  const { data, error } = await client.storage.from(BUCKET).download(path);
  if (error) throw new Error(`downloadEntityFile failed: ${error.message}`);
  return data;
}
