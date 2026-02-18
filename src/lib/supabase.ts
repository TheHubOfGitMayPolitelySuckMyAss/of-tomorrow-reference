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
  let query = client
    .from("entities")
    .select()
    .eq("company_id", companyId());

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
  return data || [];
}

export async function updateEntity(
  id: string,
  updates: EntityUpdate
): Promise<Entity> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from("entities")
    .update({
      ...updates,
      updated_at: Date.now(),
    })
    .eq("id", id)
    .select()
    .single();

  if (error) throw new Error(`updateEntity failed: ${error.message}`);
  return data;
}

export async function deleteEntity(id: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.from("entities").delete().eq("id", id);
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

  if (direction === "source") {
    const { data, error } = await client
      .from("edges")
      .select()
      .eq("source_id", entityId);
    if (error) throw new Error(`getEdgesForEntity failed: ${error.message}`);
    return data || [];
  }

  if (direction === "target") {
    const { data, error } = await client
      .from("edges")
      .select()
      .eq("target_id", entityId);
    if (error) throw new Error(`getEdgesForEntity failed: ${error.message}`);
    return data || [];
  }

  // both directions
  const [sourceResult, targetResult] = await Promise.all([
    client.from("edges").select().eq("source_id", entityId),
    client.from("edges").select().eq("target_id", entityId),
  ]);

  if (sourceResult.error)
    throw new Error(`getEdgesForEntity failed: ${sourceResult.error.message}`);
  if (targetResult.error)
    throw new Error(`getEdgesForEntity failed: ${targetResult.error.message}`);

  return [...(sourceResult.data || []), ...(targetResult.data || [])];
}

export async function deleteEdge(id: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.from("edges").delete().eq("id", id);
  if (error) throw new Error(`deleteEdge failed: ${error.message}`);
}

// ── Template helpers ─────────────────────────────────────────

export async function getEntityTemplate(id: string): Promise<EntityTemplate | null> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from("entity_templates")
    .select()
    .eq("id", id)
    .single();

  if (error?.code === "PGRST116") return null;
  if (error) throw new Error(`getEntityTemplate failed: ${error.message}`);
  return data;
}

export async function listEntityTemplates(): Promise<EntityTemplate[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from("entity_templates")
    .select()
    .eq("company_id", companyId())
    .order("name");

  if (error) throw new Error(`listEntityTemplates failed: ${error.message}`);
  return data || [];
}

export async function getEdgeTemplate(id: string): Promise<EdgeTemplate | null> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from("edge_templates")
    .select()
    .eq("id", id)
    .single();

  if (error?.code === "PGRST116") return null;
  if (error) throw new Error(`getEdgeTemplate failed: ${error.message}`);
  return data;
}

export async function listEdgeTemplates(): Promise<EdgeTemplate[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from("edge_templates")
    .select()
    .eq("company_id", companyId())
    .order("name");

  if (error) throw new Error(`listEdgeTemplates failed: ${error.message}`);
  return data || [];
}

export async function listAllEdges(): Promise<Edge[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from("edges")
    .select()
    .eq("company_id", companyId());

  if (error) throw new Error(`listAllEdges failed: ${error.message}`);
  return data || [];
}
