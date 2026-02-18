"use server";

import { getConfig } from "@/lib/config";
import { getSupabaseClient } from "@/lib/supabase";
import type { Tables } from "@/lib/database.types";

export type Process = Tables<"processes">;
export type ProcessTemplate = Tables<"process_templates">;

export interface ListProcessesOptions {
  templateId?: string;
  status?: string;
  limit?: number;
  offset?: number;
}

export async function fetchProcesses(
  options: ListProcessesOptions = {}
): Promise<{ processes: Process[]; totalCount: number }> {
  const client = getSupabaseClient();
  const cid = getConfig().company_id;

  let query = client
    .from("processes")
    .select()
    .eq("company_id", cid);

  if (options.templateId) query = query.eq("template_id", options.templateId);
  if (options.status) query = query.eq("status", options.status);

  query = query
    .order("created_at", { ascending: false })
    .range(
      options.offset || 0,
      (options.offset || 0) + (options.limit || 50) - 1
    );

  const { data, error } = await query;
  if (error) throw new Error(`fetchProcesses failed: ${error.message}`);

  // Count
  let countQuery = client
    .from("processes")
    .select("*", { count: "exact", head: true })
    .eq("company_id", cid);

  if (options.templateId) countQuery = countQuery.eq("template_id", options.templateId);
  if (options.status) countQuery = countQuery.eq("status", options.status);

  const { count } = await countQuery;

  return { processes: data || [], totalCount: count ?? 0 };
}

export async function fetchProcessTemplates(): Promise<ProcessTemplate[]> {
  const client = getSupabaseClient();
  const cid = getConfig().company_id;

  const { data, error } = await client
    .from("process_templates")
    .select()
    .eq("company_id", cid)
    .order("name");

  if (error) throw new Error(`fetchProcessTemplates failed: ${error.message}`);
  return data || [];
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
