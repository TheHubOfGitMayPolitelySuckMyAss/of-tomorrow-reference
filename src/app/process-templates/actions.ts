"use server";

import { getConfig } from "@/lib/config";
import { getSupabaseClient } from "@/lib/supabase";
import type { Tables } from "@/lib/database.types";

export type ProcessTemplate = Tables<"process_templates">;

export async function fetchProcessTemplatesList(): Promise<ProcessTemplate[]> {
  const client = getSupabaseClient();
  const cid = getConfig().company_id;

  const { data, error } = await client
    .from("process_templates")
    .select()
    .eq("company_id", cid)
    .order("name");

  if (error)
    throw new Error(`fetchProcessTemplatesList failed: ${error.message}`);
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
