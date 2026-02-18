"use server";

import { getConfig } from "@/lib/config";
import { getSupabaseClient, listEntityTemplates, projectId } from "@/lib/supabase";
import type { EntityTemplate } from "@/lib/supabase";
import type { Tables } from "@/lib/database.types";

export type Entity = Tables<"entities">;
export type Process = Tables<"processes">;
export type ProcessTemplate = Tables<"process_templates">;
export type StockAndFlow = Tables<"stocks_and_flows">;

export interface EntityCountByTemplate {
  templateId: string;
  templateName: string;
  templateSlug: string;
  templateColor: string | null;
  templateIcon: string | null;
  count: number;
}

export interface StatusCount {
  status: string;
  count: number;
}

export interface DashboardData {
  entityCountsByTemplate: EntityCountByTemplate[];
  totalEntities: number;
  activeProcesses: Process[];
  processTemplates: ProcessTemplate[];
  recentEntities: Entity[];
  stocksOverview: StockAndFlow[];
  predictionStats: {
    totalWithPrediction: number;
    totalWithResult: number;
  };
  taskStatusCounts: StatusCount[];
  experimentStatusCounts: StatusCount[];
}

export async function fetchDashboardData(): Promise<DashboardData> {
  const client = getSupabaseClient();
  const cid = getConfig().company_id;
  const pid = projectId();

  const templates = await listEntityTemplates();
  const templateMap = new Map<string, EntityTemplate>();
  for (const t of templates) templateMap.set(t.id, t);

  // Fetch counts per template using individual count queries
  const entityCountsByTemplate: EntityCountByTemplate[] = [];
  let totalEntities = 0;

  const countPromises = templates.map(async (t) => {
    const { count, error } = await client
      .from("project_entities")
      .select("*", { count: "exact", head: true })
      .eq("project_id", pid)
      .eq("template_id", t.id);

    if (error) return null;
    return { template: t, count: count ?? 0 };
  });

  const countResults = await Promise.all(countPromises);
  for (const r of countResults) {
    if (!r) continue;
    totalEntities += r.count;
    if (r.count > 0) {
      entityCountsByTemplate.push({
        templateId: r.template.id,
        templateName: r.template.name,
        templateSlug: r.template.slug,
        templateColor: r.template.color,
        templateIcon: r.template.icon,
        count: r.count,
      });
    }
  }

  entityCountsByTemplate.sort((a, b) => b.count - a.count);

  // Active processes
  const { data: activeProcesses } = await client
    .from("processes")
    .select()
    .eq("company_id", cid)
    .in("status", ["active", "in_progress", "pending"])
    .order("updated_at", { ascending: false })
    .limit(10);

  // Process templates
  const { data: processTemplates } = await client
    .from("process_templates")
    .select()
    .eq("company_id", cid)
    .order("name");

  // Recent entities (last 10 created)
  const { data: recentEntitiesRaw } = await client
    .from("project_entities")
    .select()
    .eq("project_id", pid)
    .order("updated_at", { ascending: false })
    .limit(10);
  const recentEntities = (recentEntitiesRaw ?? []) as unknown as Entity[];

  // Stocks overview - most recent per stock_name
  const { data: stocks } = await client
    .from("stocks_and_flows")
    .select()
    .eq("company_id", cid)
    .order("created_at", { ascending: false })
    .limit(20);

  // Prediction accuracy: entities with both prediction and result
  const { count: withPrediction } = await client
    .from("project_entities")
    .select("*", { count: "exact", head: true })
    .eq("project_id", pid)
    .not("prediction", "is", null);

  const { count: withResult } = await client
    .from("project_entities")
    .select("*", { count: "exact", head: true })
    .eq("project_id", pid)
    .not("prediction", "is", null)
    .not("result", "is", null);

  // Task status breakdown (find task template)
  const taskTemplate = templates.find((t) => t.slug === "task");
  const taskStatusCounts: StatusCount[] = [];
  if (taskTemplate) {
    const statuses = ["pending", "active", "in_progress", "completed", "done", "failed", "killed"];
    const statusPromises = statuses.map(async (status) => {
      const { count } = await client
        .from("project_entities")
        .select("*", { count: "exact", head: true })
        .eq("project_id", pid)
        .eq("template_id", taskTemplate.id)
        .eq("status", status);
      return { status, count: count ?? 0 };
    });
    const statusResults = await Promise.all(statusPromises);
    for (const r of statusResults) {
      if (r.count > 0) taskStatusCounts.push(r);
    }
  }

  // Experiment status breakdown (find experiment template)
  const experimentTemplate = templates.find((t) => t.slug === "experiment");
  const experimentStatusCounts: StatusCount[] = [];
  if (experimentTemplate) {
    const statuses = ["draft", "hypothesis", "active", "executing", "completed", "killed"];
    const statusPromises = statuses.map(async (status) => {
      const { count } = await client
        .from("project_entities")
        .select("*", { count: "exact", head: true })
        .eq("project_id", pid)
        .eq("template_id", experimentTemplate.id)
        .eq("status", status);
      return { status, count: count ?? 0 };
    });
    const statusResults = await Promise.all(statusPromises);
    for (const r of statusResults) {
      if (r.count > 0) experimentStatusCounts.push(r);
    }
  }

  return {
    entityCountsByTemplate,
    totalEntities,
    activeProcesses: activeProcesses ?? [],
    processTemplates: processTemplates ?? [],
    recentEntities,
    stocksOverview: stocks ?? [],
    predictionStats: {
      totalWithPrediction: withPrediction ?? 0,
      totalWithResult: withResult ?? 0,
    },
    taskStatusCounts,
    experimentStatusCounts,
  };
}

export async function searchEntities(
  query: string
): Promise<Array<{ id: string; name: string; short_id: string | null; template_id: string; status: string | null }>> {
  const client = getSupabaseClient();
  const pid = projectId();

  // Text search: match name or short_id
  const { data, error } = await client
    .from("project_entities")
    .select("id, name, short_id, template_id, status")
    .eq("project_id", pid)
    .or(`name.ilike.%${query}%,short_id.ilike.%${query}%`)
    .order("updated_at", { ascending: false })
    .limit(20);

  if (error) throw new Error(`searchEntities failed: ${error.message}`);
  return (data ?? []) as Array<{ id: string; name: string; short_id: string | null; template_id: string; status: string | null }>;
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
