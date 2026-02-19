"use server";

import { getConfig } from "@/lib/config";
import {
  getSupabaseClient,
  projectId,
  paginatedQuery,
  type Entity,
} from "@/lib/supabase";

const TASK_TEMPLATE_ID = "tmpl_task";
const DEPENDS_ON_TEMPLATE_ID = "etmpl_depends_on";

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
