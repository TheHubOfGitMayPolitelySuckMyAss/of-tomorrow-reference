"use server";

import { readdirSync, readFileSync, existsSync } from "fs";
import { getConfig } from "@/lib/config";
import {
  getSupabaseClient,
  getEntity,
  projectId,
  paginatedQuery,
  type Entity,
} from "@/lib/supabase";
import { buildHistoryDir } from "@/lib/paths";

const TASK_TEMPLATE_ID = "tmpl_task";
const DEPENDS_ON_TEMPLATE_ID = "etmpl_depends_on";
const CONSTRAINS_TEMPLATE_ID = "etmpl_constrains";
const SERVES_TEMPLATE_ID = "etmpl_serves";
const ANNOTATES_TEMPLATE_ID = "etmpl_annotates";

// --- List types ---

export interface TaskDep {
  id: string;
  short_id: string;
  name: string;
  status: string;
}

export interface TaskWithDeps {
  entity: Entity;
  deps: TaskDep[];
  priority: string | null;
  phase: string | null;
  phase_name: string | null;
}

// --- Detail types ---

export interface TaskDepEntity {
  id: string;
  short_id: string;
  name: string;
  status: string;
}

export interface DecisionRefEntity {
  id: string;
  short_id: string;
  name: string;
  status: string;
  statement: string | null;
}

export interface NoteEntity {
  id: string;
  name: string;
  content: string | null;
  created_at: number;
}

export interface LogAttempt {
  number: number;
  approach: string;
  result: string;
  resultStatus: "success" | "failed" | "in_progress" | "unknown";
  details: string;
}

export interface TaskDetailData {
  entity: Entity;
  deps: TaskDepEntity[];
  decisions: DecisionRefEntity[];
  notes: NoteEntity[];
  logs: LogAttempt[];
  priority: string | null;
  phase: string | null;
  phase_name: string | null;
  instructions: string | null;
}

// --- List actions ---

export async function fetchTasks(
  options: { status?: string; phase?: string; limit?: number; offset?: number } = {}
): Promise<{ tasks: TaskWithDeps[]; totalCount: number }> {
  const client = getSupabaseClient();
  const pid = projectId();
  const limit = options.limit ?? 50;
  const offset = options.offset ?? 0;

  // Build task query
  let query = client
    .from("project_entities")
    .select()
    .eq("project_id", pid)
    .eq("template_id", TASK_TEMPLATE_ID);

  if (options.status) query = query.eq("status", options.status);
  if (options.phase) query = query.filter("attributes->>phase", "eq", options.phase);

  query = query.order("created_at", { ascending: false }).range(offset, offset + limit - 1);

  const { data, error } = await query;
  if (error) throw new Error(`fetchTasks failed: ${error.message}`);
  const tasks = (data || []) as unknown as Entity[];

  // Count query (same filters)
  let countQuery = client
    .from("project_entities")
    .select("*", { count: "exact", head: true })
    .eq("project_id", pid)
    .eq("template_id", TASK_TEMPLATE_ID);

  if (options.status) countQuery = countQuery.eq("status", options.status);
  if (options.phase) countQuery = countQuery.filter("attributes->>phase", "eq", options.phase);

  const { count } = await countQuery;

  // Batch-fetch depends_on edges for all tasks on this page
  const taskIds = tasks.map((t) => t.id);
  let depEdges: { source_id: string; target_id: string }[] = [];

  if (taskIds.length > 0) {
    const edges = await paginatedQuery(() =>
      client
        .from("project_edges")
        .select("source_id, target_id")
        .eq("project_id", pid)
        .eq("template_id", DEPENDS_ON_TEMPLATE_ID)
        .in("source_id", taskIds)
    );
    depEdges = edges as unknown as { source_id: string; target_id: string }[];
  }

  // Build entity lookup from current tasks
  const entityMap = new Map<string, TaskDep>();
  for (const t of tasks) {
    entityMap.set(t.id, {
      id: t.id,
      short_id: t.short_id ?? "",
      name: t.name,
      status: t.status ?? "",
    });
  }

  // Fetch any dep targets not already in the current page
  const missingIds = [
    ...new Set(depEdges.map((e) => e.target_id).filter((id) => !entityMap.has(id))),
  ];
  if (missingIds.length > 0) {
    for (let i = 0; i < missingIds.length; i += 100) {
      const chunk = missingIds.slice(i, i + 100);
      const { data: depData } = await client
        .from("entities")
        .select("id, short_id, name, status")
        .in("id", chunk);
      if (depData) {
        for (const e of depData) {
          entityMap.set(e.id, {
            id: e.id,
            short_id: e.short_id ?? "",
            name: e.name,
            status: e.status ?? "",
          });
        }
      }
    }
  }

  // Build deps map: source_id -> dep entities
  const depsMap = new Map<string, TaskDep[]>();
  for (const edge of depEdges) {
    const dep = entityMap.get(edge.target_id);
    if (!dep) continue;
    const existing = depsMap.get(edge.source_id) ?? [];
    existing.push(dep);
    depsMap.set(edge.source_id, existing);
  }

  // Assemble result
  const tasksWithDeps: TaskWithDeps[] = tasks.map((t) => {
    const attrs = t.attributes as Record<string, unknown> | null;
    return {
      entity: t,
      deps: depsMap.get(t.id) ?? [],
      priority: (attrs?.priority as string) ?? null,
      phase: (attrs?.phase as string) ?? null,
      phase_name: (attrs?.phase_name as string) ?? null,
    };
  });

  return { tasks: tasksWithDeps, totalCount: count ?? 0 };
}

export async function fetchPhases(): Promise<{ phase: string; phase_name: string }[]> {
  const client = getSupabaseClient();
  const pid = projectId();

  const { data } = await client
    .from("project_entities")
    .select("attributes")
    .eq("project_id", pid)
    .eq("template_id", TASK_TEMPLATE_ID);

  const phaseMap = new Map<string, string>();
  if (data) {
    for (const row of data) {
      const attrs = row.attributes as Record<string, unknown> | null;
      const phase = attrs?.phase as string | undefined;
      const phaseName = attrs?.phase_name as string | undefined;
      if (phase != null && !phaseMap.has(phase)) {
        phaseMap.set(phase, phaseName ?? `Phase ${phase}`);
      }
    }
  }

  return [...phaseMap.entries()]
    .sort((a, b) => parseInt(a[0]) - parseInt(b[0]))
    .map(([phase, phase_name]) => ({ phase, phase_name }));
}

// --- Detail actions ---

function parseResultStatus(
  resultLine: string
): "success" | "failed" | "in_progress" | "unknown" {
  const lower = resultLine.toLowerCase();
  if (lower.includes("success")) return "success";
  if (lower.includes("fail")) return "failed";
  if (lower.includes("in progress")) return "in_progress";
  return "unknown";
}

function parseLogFile(shortId: string): LogAttempt[] {
  try {
    const dir = buildHistoryDir();
    if (!existsSync(dir)) return [];

    const files = readdirSync(dir).filter((f) =>
      f.startsWith(`${shortId}-`) && f.endsWith(".md")
    );
    if (files.length === 0) return [];

    const content = readFileSync(`${dir}/${files[0]}`, "utf-8");
    const attempts: LogAttempt[] = [];

    const attemptSections = content.split(/^##\s+Attempt\s+(\d+)/m);
    for (let i = 1; i < attemptSections.length; i += 2) {
      const number = parseInt(attemptSections[i], 10);
      const section = attemptSections[i + 1] || "";

      const approachMatch = section.match(
        /\*\*Approach:\*\*\s*([\s\S]*?)(?=\*\*Result:\*\*|$)/
      );
      const approach = approachMatch ? approachMatch[1].trim() : "";

      const resultMatch = section.match(/\*\*Result:\*\*\s*(.+)/);
      const resultLine = resultMatch ? resultMatch[1].trim() : "";
      const resultStatus = parseResultStatus(resultLine);

      const resultIdx = section.indexOf("**Result:**");
      let details = "";
      if (resultIdx !== -1) {
        const afterResult = section.slice(resultIdx);
        const firstNewline = afterResult.indexOf("\n");
        if (firstNewline !== -1) {
          details = afterResult.slice(firstNewline + 1).trim();
        }
      }

      attempts.push({ number, approach, result: resultLine, resultStatus, details });
    }

    return attempts;
  } catch {
    return [];
  }
}

export async function fetchTaskDetail(
  id: string
): Promise<TaskDetailData | null> {
  const entity = await getEntity(id);
  if (!entity) return null;

  const client = getSupabaseClient();
  const pid = projectId();

  // Fetch all edges for this task in parallel
  const [depEdges, constrainsEdges, servesEdges, annotatesEdges] =
    await Promise.all([
      // depends_on: this task is source, deps are targets
      paginatedQuery(() =>
        client
          .from("project_edges")
          .select("source_id, target_id")
          .eq("project_id", pid)
          .eq("template_id", DEPENDS_ON_TEMPLATE_ID)
          .eq("source_id", id)
      ),
      // constrains: decision(source) → task(target) — find where this task is target
      paginatedQuery(() =>
        client
          .from("project_edges")
          .select("source_id, target_id")
          .eq("project_id", pid)
          .eq("template_id", CONSTRAINS_TEMPLATE_ID)
          .eq("target_id", id)
      ),
      // serves: task(source) → decision(target) — find where this task is source
      paginatedQuery(() =>
        client
          .from("project_edges")
          .select("source_id, target_id")
          .eq("project_id", pid)
          .eq("template_id", SERVES_TEMPLATE_ID)
          .eq("source_id", id)
      ),
      // annotates: note(source) → task(target) — find notes on this task
      paginatedQuery(() =>
        client
          .from("project_edges")
          .select("source_id, target_id")
          .eq("project_id", pid)
          .eq("template_id", ANNOTATES_TEMPLATE_ID)
          .eq("target_id", id)
      ),
    ]);

  const typedDepEdges = depEdges as unknown as { source_id: string; target_id: string }[];
  const typedConstrainsEdges = constrainsEdges as unknown as { source_id: string; target_id: string }[];
  const typedServesEdges = servesEdges as unknown as { source_id: string; target_id: string }[];
  const typedAnnotatesEdges = annotatesEdges as unknown as { source_id: string; target_id: string }[];

  // Collect all entity IDs to fetch
  const depTargetIds = typedDepEdges.map((e) => e.target_id);
  const decisionIds = [
    ...typedConstrainsEdges.map((e) => e.source_id),
    ...typedServesEdges.map((e) => e.target_id),
  ];
  const noteIds = typedAnnotatesEdges.map((e) => e.source_id);

  const allIds = [...new Set([...depTargetIds, ...decisionIds, ...noteIds])];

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

  // Build dependency list
  const deps: TaskDepEntity[] = depTargetIds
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
    .filter((d): d is TaskDepEntity => d !== null);

  // Build decision refs (deduplicated)
  const seenDecisions = new Set<string>();
  const decisions: DecisionRefEntity[] = [];
  for (const did of decisionIds) {
    if (seenDecisions.has(did)) continue;
    seenDecisions.add(did);
    const e = entityMap.get(did);
    if (!e) continue;
    const attrs = e.attributes as Record<string, unknown> | null;
    decisions.push({
      id: e.id,
      short_id: e.short_id ?? "",
      name: e.name,
      status: e.status ?? "",
      statement: (attrs?.statement as string) ?? null,
    });
  }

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

  // Parse build logs from filesystem
  const shortId = entity.short_id;
  const logs = shortId ? parseLogFile(shortId) : [];

  const attrs = entity.attributes as Record<string, unknown> | null;

  return {
    entity,
    deps,
    decisions,
    notes,
    logs,
    priority: (attrs?.priority as string) ?? null,
    phase: (attrs?.phase as string) ?? null,
    phase_name: (attrs?.phase_name as string) ?? null,
    instructions: (attrs?.instructions as string) ?? null,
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
