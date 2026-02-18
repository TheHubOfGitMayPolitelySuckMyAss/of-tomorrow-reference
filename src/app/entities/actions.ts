"use server";

import { getConfig } from "@/lib/config";
import {
  getSupabaseClient,
  listEntities,
  listEntityTemplates,
  type Entity,
  type EntityTemplate,
  type ListEntitiesOptions,
} from "@/lib/supabase";

export async function fetchEntities(
  options: ListEntitiesOptions = {}
): Promise<{ entities: Entity[]; totalCount: number }> {
  const entities = await listEntities(options);

  const client = getSupabaseClient();
  const companyId = getConfig().company_id;

  let countQuery = client
    .from("entities")
    .select("*", { count: "exact", head: true })
    .eq("company_id", companyId);

  if (options.templateId) countQuery = countQuery.eq("template_id", options.templateId);
  if (options.status) countQuery = countQuery.eq("status", options.status);

  const { count } = await countQuery;

  return { entities, totalCount: count ?? 0 };
}

export async function fetchTemplates(): Promise<EntityTemplate[]> {
  return listEntityTemplates();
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
