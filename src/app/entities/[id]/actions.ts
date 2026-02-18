"use server";

import { getConfig } from "@/lib/config";
import {
  getSupabaseClient,
  getEntity,
  getEntityTemplate,
  getEdgesForEntity,
  updateEntity,
  createEntity,
  createEdge,
  listEdgeTemplates,
  type Entity,
  type EntityTemplate,
  type Edge,
  type EdgeTemplate,
} from "@/lib/supabase";
import { canTransitionStatus } from "@/lib/prediction-guard";
import { generateId } from "@/lib/ulid";
import type { Tables } from "@/lib/database.types";

type EntityHistory = Tables<"entity_history">;

export interface EntityDetailData {
  entity: Entity;
  template: EntityTemplate;
  edges: Edge[];
  edgeTemplates: EdgeTemplate[];
  connectedEntities: Record<string, Entity>;
  history: EntityHistory[];
  supabaseUrl: string;
  supabaseKey: string;
  companyId: string;
}

export async function fetchEntityDetail(
  id: string
): Promise<EntityDetailData | null> {
  const entity = await getEntity(id);
  if (!entity) return null;

  const template = await getEntityTemplate(entity.template_id);
  if (!template) return null;

  const [edges, edgeTemplates, history] = await Promise.all([
    getEdgesForEntity(entity.id),
    listEdgeTemplates(),
    fetchEntityHistory(entity.id),
  ]);

  // Collect all connected entity IDs
  const connectedIds = new Set<string>();
  for (const edge of edges) {
    if (edge.source_id !== entity.id) connectedIds.add(edge.source_id);
    if (edge.target_id !== entity.id) connectedIds.add(edge.target_id);
  }

  // Fetch connected entities
  const connectedEntities: Record<string, Entity> = {};
  if (connectedIds.size > 0) {
    const client = getSupabaseClient();
    const { data } = await client
      .from("entities")
      .select()
      .in("id", Array.from(connectedIds));
    if (data) {
      for (const e of data) connectedEntities[e.id] = e;
    }
  }

  const config = getConfig();

  return {
    entity,
    template,
    edges,
    edgeTemplates,
    connectedEntities,
    history,
    supabaseUrl: config.supabase.url,
    supabaseKey: config.supabase.publishable_key,
    companyId: config.company_id,
  };
}

async function fetchEntityHistory(entityId: string): Promise<EntityHistory[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from("entity_history")
    .select()
    .eq("entity_id", entityId)
    .order("changed_at", { ascending: false })
    .limit(50);

  if (error) return [];
  return data || [];
}

export async function updateEntityStatus(
  entityId: string,
  newStatus: string
): Promise<{ success: boolean; error?: string }> {
  const entity = await getEntity(entityId);
  if (!entity) return { success: false, error: "Entity not found" };

  const check = await canTransitionStatus(entity, newStatus);
  if (!check.allowed) {
    return { success: false, error: check.reason };
  }

  await updateEntity(entityId, { status: newStatus });
  return { success: true };
}

export async function createNote(
  entityId: string,
  noteText: string
): Promise<{ success: boolean; error?: string; noteId?: string }> {
  const config = getConfig();

  // Find the 'note' entity template
  const client = getSupabaseClient();
  const { data: noteTemplate } = await client
    .from("entity_templates")
    .select()
    .eq("company_id", config.company_id)
    .eq("slug", "note")
    .single();

  if (!noteTemplate) {
    return { success: false, error: "Note template not found" };
  }

  // Find the 'annotates' edge template
  const { data: annotatesTemplate } = await client
    .from("edge_templates")
    .select()
    .eq("company_id", config.company_id)
    .eq("slug", "annotates")
    .single();

  if (!annotatesTemplate) {
    return { success: false, error: "Annotates edge template not found" };
  }

  const noteId = generateId();
  const now = Date.now();

  // Create note entity
  await createEntity({
    id: noteId,
    name: noteText.length > 80 ? noteText.slice(0, 77) + "..." : noteText,
    template_id: noteTemplate.id,
    status: "active",
    attributes: { content: noteText },
    created_at: now,
    updated_at: now,
  });

  // Create annotates edge: note -> entity
  await createEdge({
    template_id: annotatesTemplate.id,
    source_id: noteId,
    target_id: entityId,
  });

  return { success: true, noteId };
}
