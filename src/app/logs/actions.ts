"use server";

import { getConfig } from "@/lib/config";
import {
  getSupabaseClient,
  listEntities,
  type Entity,
  type ListEntitiesOptions,
} from "@/lib/supabase";

const TASK_TEMPLATE_ID = "tmpl_task";

export async function fetchTaskEntities(
  options: { status?: string; limit?: number; offset?: number } = {}
): Promise<{ tasks: Entity[]; totalCount: number }> {
  const opts: ListEntitiesOptions = {
    templateId: TASK_TEMPLATE_ID,
    status: options.status,
    limit: options.limit ?? 50,
    offset: options.offset ?? 0,
  };

  const tasks = await listEntities(opts);

  const client = getSupabaseClient();
  const companyId = getConfig().company_id;

  let countQuery = client
    .from("entities")
    .select("*", { count: "exact", head: true })
    .eq("company_id", companyId)
    .eq("template_id", TASK_TEMPLATE_ID);

  if (options.status) countQuery = countQuery.eq("status", options.status);

  const { count } = await countQuery;

  return { tasks, totalCount: count ?? 0 };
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
