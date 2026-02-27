"use server";

import { getConfig } from "@/lib/config";
import { getSupabaseClient, projectId } from "@/lib/supabase";
import { pullSync } from "@/sync/pull";
import type { Tables } from "@/lib/database.types";

export type Entity = Tables<"entities">;

const TASK_TEMPLATE_ID = "tmpl_task";
const DECISION_TEMPLATE_ID = "tmpl_decision";
const CONSTRAINS_TEMPLATE_ID = "etmpl_constrains";

export interface TaskStatusCounts {
  total: number;
  in_progress: number;
  failed: number;
  completed: number;
}

export interface LogEntry {
  shortId: string;
  name: string;
  status: string;
  updatedAt: number;
}

export interface DecisionAttention {
  id: string;
  shortId: string;
  name: string;
  statement: string | null;
  status: string;
}

export interface DashboardData {
  taskCounts: TaskStatusCounts;
  recentLogs: LogEntry[];
  decisionsNeedingAttention: DecisionAttention[];
}

export async function fetchDashboardData(): Promise<DashboardData> {
  const client = getSupabaseClient();
  const pid = projectId();

  // Task status counts
  const statuses = ["in_progress", "failed", "completed", "done"] as const;
  const countPromises = statuses.map(async (status) => {
    const { count } = await client
      .from("project_entities")
      .select("*", { count: "exact", head: true })
      .eq("project_id", pid)
      .eq("template_id", TASK_TEMPLATE_ID)
      .eq("status", status);
    return { status, count: count ?? 0 };
  });

  const { count: totalTasks } = await client
    .from("project_entities")
    .select("*", { count: "exact", head: true })
    .eq("project_id", pid)
    .eq("template_id", TASK_TEMPLATE_ID);

  const statusResults = await Promise.all(countPromises);
  const statusMap = Object.fromEntries(statusResults.map((r) => [r.status, r.count]));

  const taskCounts: TaskStatusCounts = {
    total: totalTasks ?? 0,
    in_progress: statusMap["in_progress"] ?? 0,
    failed: statusMap["failed"] ?? 0,
    completed: (statusMap["completed"] ?? 0) + (statusMap["done"] ?? 0),
  };

  // Decisions needing attention:
  // 1) challenged or ab_testing status
  const { data: statusDecisions } = await client
    .from("project_entities")
    .select("id, short_id, name, attributes, status")
    .eq("project_id", pid)
    .eq("template_id", DECISION_TEMPLATE_ID)
    .in("status", ["challenged", "ab_testing"])
    .order("updated_at", { ascending: false })
    .limit(10);

  // 2) active decisions with zero constrained tasks, older than 24 hours
  const twentyFourHoursAgo = Date.now() - 24 * 60 * 60 * 1000;
  const { data: activeDecisions } = await client
    .from("project_entities")
    .select("id, short_id, name, attributes, status, created_at")
    .eq("project_id", pid)
    .eq("template_id", DECISION_TEMPLATE_ID)
    .eq("status", "active")
    .lt("created_at", twentyFourHoursAgo)
    .order("updated_at", { ascending: false })
    .limit(50);

  // Find which active decisions have constrains edges (decision is source)
  const activeDecisionIds = (activeDecisions ?? [])
    .filter((d): d is typeof d & { id: string } => d.id != null)
    .map((d) => d.id);

  let linkedDecisionIds = new Set<string>();
  if (activeDecisionIds.length > 0) {
    const { data: constrainsEdges } = await client
      .from("project_edges")
      .select("source_id")
      .eq("project_id", pid)
      .eq("template_id", CONSTRAINS_TEMPLATE_ID)
      .in("source_id", activeDecisionIds);

    linkedDecisionIds = new Set(
      (constrainsEdges ?? [])
        .map((e) => e.source_id)
        .filter((id): id is string => id != null)
    );
  }

  const unlinkedDecisions = (activeDecisions ?? [])
    .filter((d) => d.id != null && !linkedDecisionIds.has(d.id));

  // Combine and deduplicate
  const allAttention = [...(statusDecisions ?? []), ...unlinkedDecisions];
  const seen = new Set<string>();
  const decisionsNeedingAttention: DecisionAttention[] = [];

  for (const d of allAttention) {
    if (!d.id || !d.name || seen.has(d.id)) continue;
    seen.add(d.id);
    const attrs = d.attributes as Record<string, unknown> | null;
    decisionsNeedingAttention.push({
      id: d.id,
      shortId: d.short_id ?? "",
      name: d.name,
      statement: (attrs?.statement as string) ?? null,
      status: d.status ?? "",
    });
  }

  // Recent activity: tasks ordered by most recently updated
  const { data: recentTasks } = await client
    .from("project_entities")
    .select("short_id, name, status, updated_at")
    .eq("project_id", pid)
    .eq("template_id", TASK_TEMPLATE_ID)
    .order("updated_at", { ascending: false })
    .limit(8);

  const recentLogs: LogEntry[] = (recentTasks ?? [])
    .filter((t) => t.short_id && t.name)
    .map((t) => ({
      shortId: t.short_id!,
      name: t.name!,
      status: t.status ?? "unknown",
      updatedAt: typeof t.updated_at === "number" ? t.updated_at : 0,
    }));

  return {
    taskCounts,
    recentLogs,
    decisionsNeedingAttention,
  };
}

export async function triggerSync(): Promise<void> {
  await pullSync();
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
