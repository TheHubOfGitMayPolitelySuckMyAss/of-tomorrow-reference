"use server";

import { getConfig } from "@/lib/config";
import {
  getSupabaseClient,
  listEntities,
  listEntityTemplates,
  createEntity,
  createEdge,
  projectId,
  type Entity,
  type EntityTemplate,
} from "@/lib/supabase";
import { generateId } from "@/lib/ulid";
import type { Tables, Json } from "@/lib/database.types";

export type ChatSession = Tables<"chat_sessions">;
export type ChatMessage = Tables<"chat_messages">;

// ── Session CRUD ────────────────────────────────────────────

export async function listSessions(): Promise<ChatSession[]> {
  const client = getSupabaseClient();
  const cid = getConfig().company_id;

  const { data, error } = await client
    .from("chat_sessions")
    .select()
    .eq("company_id", cid)
    .order("updated_at", { ascending: false });

  if (error) throw new Error(`listSessions failed: ${error.message}`);
  return data ?? [];
}

export async function createSession(title?: string): Promise<ChatSession> {
  const client = getSupabaseClient();
  const cid = getConfig().company_id;
  const id = generateId();

  const { data, error } = await client
    .from("chat_sessions")
    .insert({
      id,
      company_id: cid,
      title: title || "New Chat",
    })
    .select()
    .single();

  if (error) throw new Error(`createSession failed: ${error.message}`);
  return data;
}

export async function updateSessionTitle(
  sessionId: string,
  title: string
): Promise<void> {
  const client = getSupabaseClient();

  const { error } = await client
    .from("chat_sessions")
    .update({ title, updated_at: Date.now() })
    .eq("id", sessionId);

  if (error) throw new Error(`updateSessionTitle failed: ${error.message}`);
}

export async function deleteSession(sessionId: string): Promise<void> {
  const client = getSupabaseClient();

  const { error } = await client
    .from("chat_sessions")
    .delete()
    .eq("id", sessionId);

  if (error) throw new Error(`deleteSession failed: ${error.message}`);
}

// ── Message CRUD ────────────────────────────────────────────

export async function getMessages(
  sessionId: string
): Promise<ChatMessage[]> {
  const client = getSupabaseClient();

  const { data, error } = await client
    .from("chat_messages")
    .select()
    .eq("session_id", sessionId)
    .order("created_at", { ascending: true });

  if (error) throw new Error(`getMessages failed: ${error.message}`);
  return data ?? [];
}

export async function addMessage(
  sessionId: string,
  role: "user" | "assistant" | "system",
  content: string,
  metadata?: Record<string, unknown>
): Promise<ChatMessage> {
  const client = getSupabaseClient();
  const cid = getConfig().company_id;
  const id = generateId();

  const { data, error } = await client
    .from("chat_messages")
    .insert({
      id,
      session_id: sessionId,
      company_id: cid,
      role,
      content,
      metadata: (metadata ?? {}) as Json,
    })
    .select()
    .single();

  if (error) throw new Error(`addMessage failed: ${error.message}`);

  // Touch session updated_at
  await client
    .from("chat_sessions")
    .update({ updated_at: Date.now() })
    .eq("id", sessionId);

  return data;
}

// ── Project Context ─────────────────────────────────────────

export interface ProjectContext {
  decisions: Array<{
    shortId: string;
    name: string;
    status: string | null;
    statement: string | null;
  }>;
  tasks: Array<{
    shortId: string;
    name: string;
    status: string | null;
    instructions: string | null;
  }>;
  recentChanges: Array<{
    id: string;
    name: string;
    shortId: string | null;
    status: string | null;
    templateName: string;
    updatedAt: number;
  }>;
  templates: Array<{
    id: string;
    name: string;
    slug: string;
  }>;
}

export async function getProjectContext(): Promise<ProjectContext> {
  const templates = await listEntityTemplates();
  const templateMap = new Map<string, EntityTemplate>();
  for (const t of templates) templateMap.set(t.id, t);

  const decisionTemplate = templates.find((t) => t.slug === "decision");
  const taskTemplate = templates.find((t) => t.slug === "task");

  // Fetch decisions
  const decisions: ProjectContext["decisions"] = [];
  if (decisionTemplate) {
    const decisionEntities = await listEntities({
      templateId: decisionTemplate.id,
      limit: 50,
    });
    for (const d of decisionEntities) {
      const attrs = d.attributes as Record<string, unknown> | null;
      decisions.push({
        shortId: d.short_id ?? d.id.slice(0, 8),
        name: d.name,
        status: d.status,
        statement: (attrs?.statement as string) ?? null,
      });
    }
  }

  // Fetch tasks
  const tasks: ProjectContext["tasks"] = [];
  if (taskTemplate) {
    const taskEntities = await listEntities({
      templateId: taskTemplate.id,
      limit: 50,
    });
    for (const t of taskEntities) {
      const attrs = t.attributes as Record<string, unknown> | null;
      tasks.push({
        shortId: t.short_id ?? t.id.slice(0, 8),
        name: t.name,
        status: t.status,
        instructions: (attrs?.instructions as string) ?? null,
      });
    }
  }

  // Recent changes (last 10 updated entities)
  const recentEntities = await listEntities({ limit: 10 });
  const recentChanges = recentEntities.map((e) => ({
    id: e.id,
    name: e.name,
    shortId: e.short_id,
    status: e.status,
    templateName: templateMap.get(e.template_id)?.name ?? "Unknown",
    updatedAt: e.updated_at,
  }));

  return {
    decisions,
    tasks,
    recentChanges,
    templates: templates.map((t) => ({ id: t.id, name: t.name, slug: t.slug })),
  };
}

// ── Semantic Search ─────────────────────────────────────────

export async function searchEntities(
  query: string
): Promise<Array<{ id: string; name: string; shortId: string | null; status: string | null; templateName: string }>> {
  const client = getSupabaseClient();
  const pid = projectId();
  const templates = await listEntityTemplates();
  const templateMap = new Map<string, string>();
  for (const t of templates) templateMap.set(t.id, t.name);

  // Text search: match name or short_id (project-scoped)
  const { data, error } = await client
    .from("project_entities")
    .select("id, name, short_id, template_id, status")
    .eq("project_id", pid)
    .or(`name.ilike.%${query}%,short_id.ilike.%${query}%`)
    .order("updated_at", { ascending: false })
    .limit(20);

  if (error) throw new Error(`searchEntities failed: ${error.message}`);

  return (data ?? []).map((e) => ({
    id: e.id as string,
    name: e.name as string,
    shortId: e.short_id,
    status: e.status,
    templateName: templateMap.get(e.template_id as string) ?? "Unknown",
  }));
}

// ── Entity/Edge Creation (function calling support) ─────────

export interface CreateEntityRequest {
  templateSlug: string;
  name: string;
  attributes?: Record<string, unknown>;
  status?: string;
}

export async function createEntityFromChat(
  req: CreateEntityRequest
): Promise<Entity> {
  const templates = await listEntityTemplates();
  const template = templates.find((t) => t.slug === req.templateSlug);
  if (!template) throw new Error(`Unknown template slug: ${req.templateSlug}`);

  return createEntity({
    template_id: template.id,
    name: req.name,
    attributes: (req.attributes ?? {}) as Json,
    status: req.status ?? "pending",
  });
}

export interface CreateEdgeRequest {
  templateSlug: string;
  sourceId: string;
  targetId: string;
  attributes?: Record<string, unknown>;
}

export async function createEdgeFromChat(
  req: CreateEdgeRequest
): Promise<void> {
  const client = getSupabaseClient();
  const cid = getConfig().company_id;

  const { data: edgeTemplates } = await client
    .from("edge_templates")
    .select()
    .eq("company_id", cid)
    .eq("slug", req.templateSlug)
    .single();

  if (!edgeTemplates) throw new Error(`Unknown edge template slug: ${req.templateSlug}`);

  await createEdge({
    template_id: edgeTemplates.id,
    source_id: req.sourceId,
    target_id: req.targetId,
    attributes: (req.attributes ?? {}) as Json,
  });
}

// ── Supabase Config (for client-side realtime) ──────────────

export async function getSupabaseConfig(): Promise<{
  url: string;
  publishableKey: string;
  companyId: string;
}> {
  const config = getConfig();
  return {
    url: config.supabase.url,
    publishableKey: config.supabase.publishable_key,
    companyId: config.company_id,
  };
}
