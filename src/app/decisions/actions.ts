"use server";

import { getConfig } from "@/lib/config";
import {
  getSupabaseClient,
  getEntity,
  projectId,
  paginatedQuery,
  type Entity,
} from "@/lib/supabase";

const DECISION_TEMPLATE_ID = "tmpl_decision";
const CONSTRAINS_TEMPLATE_ID = "etmpl_constrains";
const ANNOTATES_TEMPLATE_ID = "etmpl_annotates";

// --- List types ---

export interface DecisionRow {
  entity: Entity;
  statement: string | null;
  rationale: string | null;
  feedbackCount: number;
}

// --- Detail types ---

export interface ConstrainedTaskEntity {
  id: string;
  short_id: string;
  name: string;
  status: string;
}

export interface NoteEntity {
  id: string;
  name: string;
  content: string | null;
  created_at: number;
}

export interface FeedbackEntry {
  date?: string;
  feedback?: string;
  source?: string;
  [key: string]: unknown;
}

export interface DecisionDetailData {
  entity: Entity;
  statement: string | null;
  rationale: string | null;
  successCriteria: string | null;
  feedbackLog: FeedbackEntry[];
  constrainedTasks: ConstrainedTaskEntity[];
  notes: NoteEntity[];
}

// --- List actions ---

export async function fetchDecisions(
  options: { status?: string; limit?: number; offset?: number } = {}
): Promise<{ decisions: DecisionRow[]; totalCount: number }> {
  const client = getSupabaseClient();
  const pid = projectId();
  const limit = options.limit ?? 50;
  const offset = options.offset ?? 0;

  let query = client
    .from("project_entities")
    .select()
    .eq("project_id", pid)
    .eq("template_id", DECISION_TEMPLATE_ID);

  if (options.status) query = query.eq("status", options.status);

  query = query.order("created_at", { ascending: false }).range(offset, offset + limit - 1);

  const { data, error } = await query;
  if (error) throw new Error(`fetchDecisions failed: ${error.message}`);
  const entities = (data || []) as unknown as Entity[];

  // Count query
  let countQuery = client
    .from("project_entities")
    .select("*", { count: "exact", head: true })
    .eq("project_id", pid)
    .eq("template_id", DECISION_TEMPLATE_ID);

  if (options.status) countQuery = countQuery.eq("status", options.status);

  const { count } = await countQuery;

  const decisions: DecisionRow[] = entities.map((e) => {
    const attrs = e.attributes as Record<string, unknown> | null;
    const feedbackLog = attrs?.feedback_log;
    return {
      entity: e,
      statement: (attrs?.statement as string) ?? null,
      rationale: (attrs?.rationale as string) ?? null,
      feedbackCount: Array.isArray(feedbackLog) ? feedbackLog.length : 0,
    };
  });

  return { decisions, totalCount: count ?? 0 };
}

// --- Detail actions ---

export async function fetchDecisionDetail(
  id: string
): Promise<DecisionDetailData | null> {
  const entity = await getEntity(id);
  if (!entity) return null;

  const client = getSupabaseClient();
  const pid = projectId();

  // Fetch edges in parallel:
  // constrains: decision(source) → task(target) — find where this decision is source
  // annotates: note(source) → decision(target) — find notes on this decision
  const [constrainsEdges, annotatesEdges] = await Promise.all([
    paginatedQuery(() =>
      client
        .from("project_edges")
        .select("source_id, target_id")
        .eq("project_id", pid)
        .eq("template_id", CONSTRAINS_TEMPLATE_ID)
        .eq("source_id", id)
    ),
    paginatedQuery(() =>
      client
        .from("project_edges")
        .select("source_id, target_id")
        .eq("project_id", pid)
        .eq("template_id", ANNOTATES_TEMPLATE_ID)
        .eq("target_id", id)
    ),
  ]);

  const typedConstrainsEdges = constrainsEdges as unknown as {
    source_id: string;
    target_id: string;
  }[];
  const typedAnnotatesEdges = annotatesEdges as unknown as {
    source_id: string;
    target_id: string;
  }[];

  // Collect entity IDs to fetch
  const taskIds = typedConstrainsEdges.map((e) => e.target_id);
  const noteIds = typedAnnotatesEdges.map((e) => e.source_id);
  const allIds = [...new Set([...taskIds, ...noteIds])];

  // Batch-fetch all related entities
  const entityMap = new Map<string, Entity>();
  for (let i = 0; i < allIds.length; i += 100) {
    const chunk = allIds.slice(i, i + 100);
    const { data } = await client
      .from("entities")
      .select()
      .in("id", chunk);
    if (data) {
      for (const e of data as unknown as Entity[]) {
        entityMap.set(e.id, e);
      }
    }
  }

  // Build constrained tasks list
  const constrainedTasks: ConstrainedTaskEntity[] = taskIds
    .map((tid) => {
      const e = entityMap.get(tid);
      if (!e) return null;
      return {
        id: e.id,
        short_id: e.short_id ?? "",
        name: e.name,
        status: e.status ?? "",
      };
    })
    .filter((t): t is ConstrainedTaskEntity => t !== null);

  // Build notes list
  const notes: NoteEntity[] = [];
  for (const nid of noteIds) {
    const e = entityMap.get(nid);
    if (!e) continue;
    const attrs = e.attributes as Record<string, unknown> | null;
    notes.push({
      id: e.id,
      name: e.name,
      content: (attrs?.content as string) ?? (attrs?.text as string) ?? null,
      created_at: e.created_at,
    });
  }
  notes.sort((a, b) => b.created_at - a.created_at);

  // Extract decision attributes
  const attrs = entity.attributes as Record<string, unknown> | null;
  const feedbackLog = Array.isArray(attrs?.feedback_log)
    ? (attrs.feedback_log as FeedbackEntry[])
    : [];

  return {
    entity,
    statement: (attrs?.statement as string) ?? null,
    rationale: (attrs?.rationale as string) ?? null,
    successCriteria: (attrs?.success_criteria as string) ?? null,
    feedbackLog,
    constrainedTasks,
    notes,
  };
}

// --- Shared ---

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
