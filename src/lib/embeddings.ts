import { getSupabaseClient, getEntity } from "./supabase";

/**
 * Generate an embedding vector for text.
 * Uses Supabase's built-in pgvector support.
 * In production, this would call an embedding API (OpenAI, etc.).
 * For now, returns null as a placeholder — embeddings are populated
 * when an embedding API key is configured.
 */
export async function generateEmbedding(
  _text: string
): Promise<number[] | null> {
  // TODO: Integrate with OpenAI/Anthropic embedding API when configured
  // For now, return null — the embedding column is nullable
  return null;
}

/**
 * Update the embedding for an entity based on its name + attributes.
 * No-op if generateEmbedding returns null (no API configured).
 */
export async function upsertEntityEmbedding(entityId: string): Promise<void> {
  const entity = await getEntity(entityId);
  if (!entity) return;

  const text = [
    entity.name,
    entity.short_id,
    entity.status,
    entity.hypothesis,
    typeof entity.attributes === "object"
      ? JSON.stringify(entity.attributes)
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  const embedding = await generateEmbedding(text);
  if (!embedding) return;

  const client = getSupabaseClient();
  const { error } = await client
    .from("entities")
    .update({ embedding: JSON.stringify(embedding) })
    .eq("id", entityId);

  if (error)
    throw new Error(`upsertEntityEmbedding failed: ${error.message}`);
}

export interface SemanticSearchOptions {
  templateId?: string;
  limit?: number;
  threshold?: number;
}

/**
 * Search entities by semantic similarity.
 * Returns empty array if embeddings are not configured.
 */
export async function semanticSearch(
  query: string,
  options: SemanticSearchOptions = {}
): Promise<Array<{ id: string; name: string; similarity: number }>> {
  const embedding = await generateEmbedding(query);
  if (!embedding) return [];

  const client = getSupabaseClient();
  const limit = options.limit || 10;
  const threshold = options.threshold || 0.7;

  // Use raw SQL for vector similarity search
  const { data, error } = await client.rpc("match_entities" as never, {
    query_embedding: JSON.stringify(embedding),
    match_threshold: threshold,
    match_count: limit,
  } as never);

  if (error) {
    // RPC might not exist yet — gracefully return empty
    console.warn(`semanticSearch: ${error.message}`);
    return [];
  }

  return (data as Array<{ id: string; name: string; similarity: number }>) || [];
}

/**
 * Find entities similar to a given entity.
 * Returns empty array if embeddings are not configured.
 */
export async function findSimilarEntities(
  entityId: string,
  limit: number = 5
): Promise<Array<{ id: string; name: string; similarity: number }>> {
  const entity = await getEntity(entityId);
  if (!entity) return [];

  const text = [entity.name, JSON.stringify(entity.attributes)]
    .filter(Boolean)
    .join(" ");

  return semanticSearch(text, { limit });
}
