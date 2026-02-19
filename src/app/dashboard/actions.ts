"use server";

import { getConfig } from "@/lib/config";
import { getSupabaseClient, projectId } from "@/lib/supabase";
import type { Tables } from "@/lib/database.types";

export type Entity = Tables<"entities">;

const TASK_TEMPLATE_ID = "tmpl_task";
const DECISION_TEMPLATE_ID = "tmpl_decision";

export interface TaskStatusCounts {
  total: number;
  in_progress: number;
  failed: number;
  completed: number;
}

export interface LogEntry {
  shortId: string;
  slug: string;
  title: string;
  approach: string;
  result: string;
  resultStatus: "success" | "failed" | "in_progress" | "unknown";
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

  // Decisions needing attention: challenged or ab_testing
  const { data: attentionDecisions } = await client
    .from("project_entities")
    .select("id, short_id, name, attributes, status")
    .eq("project_id", pid)
    .eq("template_id", DECISION_TEMPLATE_ID)
    .in("status", ["challenged", "ab_testing"])
    .order("updated_at", { ascending: false })
    .limit(10);

  const decisionsNeedingAttention: DecisionAttention[] = (attentionDecisions ?? [])
    .filter((d): d is typeof d & { id: string; name: string } => d.id != null && d.name != null)
    .map((d) => {
      const attrs = d.attributes as Record<string, unknown> | null;
      return {
        id: d.id,
        shortId: d.short_id ?? "",
        name: d.name,
        statement: (attrs?.statement as string) ?? null,
        status: d.status ?? "",
      };
    });

  return {
    taskCounts,
    recentLogs: [], // Populated client-side from /api/logs
    decisionsNeedingAttention,
  };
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
