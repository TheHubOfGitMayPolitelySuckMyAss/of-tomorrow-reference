/**
 * WARNING: This module uses the service role key (secret_key) which bypasses RLS.
 * It must NEVER be imported from client components — only from server actions,
 * API routes, and CLI scripts (sync, loop, watcher).
 *
 * All queries include company_id scoping as a defense-in-depth measure.
 */
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { getConfig } from "./config";
import { generateId } from "./ulid";
import type { Database, Tables, TablesInsert, TablesUpdate } from "./database.types";

export type Entity = Tables<"entities">;
export type EntityInsert = TablesInsert<"entities">;
export type EntityUpdate = TablesUpdate<"entities">;
export type Edge = Tables<"edges">;
export type EdgeInsert = TablesInsert<"edges">;
export type EntityTemplate = Tables<"entity_templates">;
export type EdgeTemplate = Tables<"edge_templates">;

let cachedClient: SupabaseClient<Database> | null = null;

/** Get or create a typed Supabase client from project config. */
export function getSupabaseClient(): SupabaseClient<Database> {
  if (cachedClient) return cachedClient;

  const config = getConfig();
  cachedClient = createClient<Database>(
    config.supabase.url,
    config.supabase.secret_key
  );
  return cachedClient;
}

/** Reset client cache (for testing). */
export function resetClientCache(): void {
  cachedClient = null;
}

/** Get the company_id from config. */
function companyId(): string {
  return getConfig().company_id;
}

/** Get the project_id from config. */
export function projectId(): string {
  return getConfig().project_id;
}

// ── Pagination ───────────────────────────────────────────────

export const PAGE_SIZE = 1000;

/** A query builder with .range() that resolves to { data, error }. */
interface RangeableQuery<T> {
  range(from: number, to: number): PromiseLike<{ data: T[] | null; error: { message: string } | null }>;
}

/**
 * Fetch all rows from a query using pagination.
 * Supabase returns max 1000 rows by default. This fetches in batches
 * of PAGE_SIZE using .range(from, to) until fewer rows than PAGE_SIZE
 * are returned, indicating we've reached the end.
 *
 * @param buildQuery - Function that returns a fresh query builder each call.
 *   Must NOT include .range() — paginatedQuery adds it.
 */
export async function paginatedQuery<T>(
  buildQuery: () => RangeableQuery<T>,
): Promise<T[]> {
  const allRows: T[] = [];
  let offset = 0;

  while (true) {
    const { data, error } = await buildQuery().range(offset, offset + PAGE_SIZE - 1);

    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;

    allRows.push(...data);

    if (data.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }

  return allRows;
}

// ── Entity CRUD ──────────────────────────────────────────────

export async function createEntity(
  data: Omit<EntityInsert, "id" | "company_id"> & { id?: string; company_id?: string }
): Promise<Entity> {
  const client = getSupabaseClient();
  const row: EntityInsert = {
    id: data.id || generateId(),
    company_id: data.company_id || companyId(),
    ...data,
  };

  const { data: entity, error } = await client
    .from("entities")
    .insert(row)
    .select()
    .single();

  if (error) throw new Error(`createEntity failed: ${error.message}`);
  return entity;
}

export async function getEntity(id: string): Promise<Entity | null> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from("entities")
    .select()
    .eq("id", id)
    .eq("company_id", companyId())
    .single();

  if (error?.code === "PGRST116") return null;
  if (error) throw new Error(`getEntity failed: ${error.message}`);
  return data;
}

export async function getEntityByShortId(shortId: string): Promise<Entity | null> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from("entities")
    .select()
    .eq("short_id", shortId)
    .eq("company_id", companyId())
    .single();

  if (error?.code === "PGRST116") return null;
  if (error) throw new Error(`getEntityByShortId failed: ${error.message}`);
  return data;
}

export interface ListEntitiesOptions {
  templateId?: string;
  status?: string;
  limit?: number;
  offset?: number;
}

export async function listEntities(
  options: ListEntitiesOptions = {}
): Promise<Entity[]> {
  const client = getSupabaseClient();
  const pid = projectId();

  let query = client
    .from("project_entities")
    .select()
    .eq("project_id", pid);

  if (options.templateId) query = query.eq("template_id", options.templateId);
  if (options.status) query = query.eq("status", options.status);

  query = query
    .order("created_at", { ascending: false })
    .range(
      options.offset || 0,
      (options.offset || 0) + (options.limit || 50) - 1
    );

  const { data, error } = await query;
  if (error) throw new Error(`listEntities failed: ${error.message}`);
  // Cast view rows (nullable fields) to Entity type — view rows from
  // project_entities always have non-null id/name/etc since they come
  // from the entities table via an INNER JOIN.
  return (data || []) as unknown as Entity[];
}

export async function updateEntity(
  id: string,
  updates: EntityUpdate
): Promise<Entity> {
  const client = getSupabaseClient();
  let query = client
    .from("entities")
    .update({
      ...updates,
      updated_at: Date.now(),
    })
    .eq("id", id)
    .eq("company_id", companyId());

  // Prevent duplicate trigger fires when status hasn't actually changed
  if (updates.status) {
    query = query.neq("status", updates.status);
  }

  const { data, error } = await query.select().single();

  // PGRST116 = no rows returned — status was already the target value
  if (updates.status && error?.code === "PGRST116") {
    const existing = await getEntity(id);
    if (existing) return existing;
  }

  if (error) throw new Error(`updateEntity failed: ${error.message}`);
  return data;
}

export async function deleteEntity(id: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client
    .from("entities")
    .delete()
    .eq("id", id)
    .eq("company_id", companyId());
  if (error) throw new Error(`deleteEntity failed: ${error.message}`);
}

// ── Edge CRUD ────────────────────────────────────────────────

export async function createEdge(
  data: Omit<EdgeInsert, "id" | "company_id"> & { id?: string; company_id?: string }
): Promise<Edge> {
  const client = getSupabaseClient();
  const row: EdgeInsert = {
    id: data.id || generateId(),
    company_id: data.company_id || companyId(),
    ...data,
  };

  const { data: edge, error } = await client
    .from("edges")
    .insert(row)
    .select()
    .single();

  if (error) throw new Error(`createEdge failed: ${error.message}`);
  return edge;
}

export async function getEdgesForEntity(
  entityId: string,
  direction: "source" | "target" | "both" = "both"
): Promise<Edge[]> {
  const client = getSupabaseClient();
  const pid = projectId();

  if (direction === "source") {
    const rows = await paginatedQuery(() =>
      client.from("project_edges").select().eq("source_id", entityId).eq("project_id", pid)
    );
    return rows as unknown as Edge[];
  }

  if (direction === "target") {
    const rows = await paginatedQuery(() =>
      client.from("project_edges").select().eq("target_id", entityId).eq("project_id", pid)
    );
    return rows as unknown as Edge[];
  }

  // both directions
  const [sourceEdges, targetEdges] = await Promise.all([
    paginatedQuery(() =>
      client.from("project_edges").select().eq("source_id", entityId).eq("project_id", pid)
    ),
    paginatedQuery(() =>
      client.from("project_edges").select().eq("target_id", entityId).eq("project_id", pid)
    ),
  ]);

  return [...sourceEdges, ...targetEdges] as unknown as Edge[];
}

export async function deleteEdge(id: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client
    .from("edges")
    .delete()
    .eq("id", id)
    .eq("company_id", companyId());
  if (error) throw new Error(`deleteEdge failed: ${error.message}`);
}

// ── Template helpers ─────────────────────────────────────────

export async function getEntityTemplate(id: string): Promise<EntityTemplate | null> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from("entity_templates")
    .select()
    .eq("id", id)
    .eq("company_id", companyId())
    .single();

  if (error?.code === "PGRST116") return null;
  if (error) throw new Error(`getEntityTemplate failed: ${error.message}`);
  return data;
}

export async function listEntityTemplates(): Promise<EntityTemplate[]> {
  const client = getSupabaseClient();
  return paginatedQuery(() =>
    client.from("entity_templates").select().eq("company_id", companyId()).order("name")
  );
}

export async function getEdgeTemplate(id: string): Promise<EdgeTemplate | null> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from("edge_templates")
    .select()
    .eq("id", id)
    .eq("company_id", companyId())
    .single();

  if (error?.code === "PGRST116") return null;
  if (error) throw new Error(`getEdgeTemplate failed: ${error.message}`);
  return data;
}

export async function listEdgeTemplates(): Promise<EdgeTemplate[]> {
  const client = getSupabaseClient();
  return paginatedQuery(() =>
    client.from("edge_templates").select().eq("company_id", companyId()).order("name")
  );
}

// ── Task claiming ─────────────────────────────────────────────

/**
 * Claim a task entity with optimistic locking.
 * Sets status to 'in_progress' only if current status is 'pending' or 'failed'.
 * Returns { claimed: true } if the update affected a row, { claimed: false } if
 * the task was already claimed (in_progress or completed).
 */
export async function claimTask(
  entityId: string
): Promise<{ claimed: boolean }> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from("entities")
    .update({
      status: "in_progress",
      updated_at: Date.now(),
    })
    .eq("id", entityId)
    .eq("company_id", companyId())
    .in("status", ["pending", "failed"])
    .select();

  if (error) throw new Error(`claimTask failed: ${error.message}`);
  return { claimed: (data?.length ?? 0) > 0 };
}

export async function listAllEdges(): Promise<Edge[]> {
  const client = getSupabaseClient();
  const pid = projectId();
  const rows = await paginatedQuery(() =>
    client.from("project_edges").select().eq("project_id", pid)
  );
  return rows as unknown as Edge[];
}
