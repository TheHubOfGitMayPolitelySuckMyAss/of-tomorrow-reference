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
const CONTAINS_TEMPLATE_ID = "etmpl_contains";

// --- List types ---

export interface DecisionRow {
  entity: Entity;
  statement: string | null;
  rationale: string | null;
  feedbackCount: number;
  constrainedTaskCount: number;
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

  query = query.order("updated_at", { ascending: false }).range(offset, offset + limit - 1);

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

  // Batch-fetch constrained task counts for all decisions
  const decisionIds = entities.map((e) => e.id);
  const taskCountMap = new Map<string, number>();
  if (decisionIds.length > 0) {
    for (let i = 0; i < decisionIds.length; i += 100) {
      const chunk = decisionIds.slice(i, i + 100);
      const { data: edges } = await client
        .from("project_edges")
        .select("source_id")
        .eq("project_id", pid)
        .eq("template_id", CONSTRAINS_TEMPLATE_ID)
        .in("source_id", chunk);
      if (edges) {
        for (const edge of edges) {
          const sid = (edge as unknown as { source_id: string }).source_id;
          taskCountMap.set(sid, (taskCountMap.get(sid) ?? 0) + 1);
        }
      }
    }
  }

  const decisions: DecisionRow[] = entities.map((e) => {
    const attrs = e.attributes as Record<string, unknown> | null;
    const feedbackLog = attrs?.feedback_log;
    return {
      entity: e,
      statement: (attrs?.statement as string) ?? null,
      rationale: (attrs?.rationale as string) ?? null,
      feedbackCount: Array.isArray(feedbackLog) ? feedbackLog.length : 0,
      constrainedTaskCount: taskCountMap.get(e.id) ?? 0,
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

// --- Creation types ---

export interface DecisionCreateInput {
  statement: string;
  rationale: string;
  successCriteria?: string;
  status?: string;
}

export type { ParsedDecision } from "./parse-decisions";

// --- Creation actions ---

/** Get the next available D-number short_id, optionally scoped to a prefix. */
async function getNextDecisionShortId(prefix?: string): Promise<string> {
  const client = getSupabaseClient();
  const config = getConfig();

  // Query for IDs matching the prefix pattern (e.g. "PUB-D%" or "D%")
  // When unprefixed, exclude prefixed IDs (containing hyphens) that also match D%
  // (e.g. "DR-D001" starts with D and would match "D%")
  const likePattern = prefix ? `${prefix}D%` : "D%";
  let query = client
    .from("project_entities")
    .select("short_id")
    .eq("project_id", config.project_id)
    .eq("template_id", DECISION_TEMPLATE_ID)
    .like("short_id", likePattern);
  if (!prefix) {
    query = query.not("short_id", "like", "%-%");
  }
  const { data } = await query;

  if (!data || data.length === 0) return `${prefix || ""}D001`;

  // Extract numeric suffix from each short_id and find the max
  let maxNum = 0;
  for (const row of data as unknown as { short_id: string | null }[]) {
    const match = row.short_id?.match(/D(\d+)$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `${prefix || ""}D${String(maxNum + 1).padStart(3, "0")}`;
}

/** Create a single decision entity with contains edge from project. */
export async function createDecision(
  input: DecisionCreateInput
): Promise<{ id: string; short_id: string }> {
  const { createEntity, createEdge } = await import("@/lib/supabase");
  const pid = projectId();

  const shortId = await getNextDecisionShortId();
  const now = Date.now();

  const entity = await createEntity({
    template_id: DECISION_TEMPLATE_ID,
    name: input.statement,
    short_id: shortId,
    status: input.status || "active",
    attributes: {
      statement: input.statement,
      rationale: input.rationale,
      ...(input.successCriteria ? { success_criteria: input.successCriteria } : {}),
      feedback_log: [],
    },
    created_at: now,
    updated_at: now,
  });

  // Contains edge: project → decision
  await createEdge({
    template_id: CONTAINS_TEMPLATE_ID,
    source_id: pid,
    target_id: entity.id,
    created_at: now,
    updated_at: now,
  });

  return { id: entity.id, short_id: shortId };
}

/** Bulk create decisions from parsed markdown data. */
export async function bulkCreateDecisions(
  parsedDecisions: import("./parse-decisions").ParsedDecision[]
): Promise<{ created: number; errors: string[] }> {
  const { createEntity, createEdge } = await import("@/lib/supabase");
  const pid = projectId();

  // Collect unique prefixes to get the next available number for each
  const prefixes = new Set(parsedDecisions.map((d) => d.prefix));
  const nextNums = new Map<string, number>();
  for (const prefix of prefixes) {
    const nextId = await getNextDecisionShortId(prefix || undefined);
    const match = nextId.match(/D(\d+)$/);
    nextNums.set(prefix, match ? parseInt(match[1], 10) : 1);
  }
  const errors: string[] = [];
  let created = 0;

  for (const decision of parsedDecisions) {
    if (decision.errors.length > 0) {
      errors.push(`${decision.short_id || decision.statement}: ${decision.errors.join(", ")}`);
      continue;
    }

    try {
      // Always auto-assign the numeric portion, preserving prefix if present
      const num = nextNums.get(decision.prefix)!;
      nextNums.set(decision.prefix, num + 1);
      const shortId = `${decision.prefix}D${String(num).padStart(3, "0")}`;
      const now = Date.now();

      const entity = await createEntity({
        template_id: DECISION_TEMPLATE_ID,
        name: decision.statement,
        short_id: shortId,
        status: "active",
        attributes: {
          statement: decision.statement,
          rationale: decision.rationale,
          ...(decision.successCriteria ? { success_criteria: decision.successCriteria } : {}),
          feedback_log: [],
        },
        created_at: now,
        updated_at: now,
      });

      // Contains edge: project → decision
      await createEdge({
        template_id: CONTAINS_TEMPLATE_ID,
        source_id: pid,
        target_id: entity.id,
        created_at: now,
        updated_at: now,
      });

      created++;
    } catch (err) {
      errors.push(
        `${decision.short_id || decision.statement}: ${err instanceof Error ? err.message : "Unknown error"}`
      );
    }
  }

  return { created, errors };
}

// --- Update types ---

export interface DecisionUpdateInput {
  id: string;
  statement: string;
  status: string;
  rationale: string;
  successCriteria?: string;
}

// --- Update actions ---

export async function updateDecision(
  input: DecisionUpdateInput
): Promise<DecisionDetailData | null> {
  const { updateEntity } = await import("@/lib/supabase");

  // Fetch current entity to preserve existing attributes (especially feedback_log)
  const current = await getEntity(input.id);
  if (!current) throw new Error("Decision not found");

  const existingAttrs = (current.attributes as Record<string, unknown>) ?? {};
  const updatedAttrs = {
    ...existingAttrs,
    statement: input.statement,
    rationale: input.rationale,
    ...(input.successCriteria != null ? { success_criteria: input.successCriteria } : {}),
  };

  await updateEntity(input.id, {
    name: input.statement,
    status: input.status,
    attributes: updatedAttrs,
  });

  return fetchDecisionDetail(input.id);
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
