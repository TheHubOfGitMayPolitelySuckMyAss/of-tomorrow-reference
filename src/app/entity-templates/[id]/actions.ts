"use server";

import { getConfig } from "@/lib/config";
import { getSupabaseClient } from "@/lib/supabase";
import type { Tables, Json } from "@/lib/database.types";

export type EntityTemplate = Tables<"entity_templates">;

export interface EntityTemplateDetailData {
  template: EntityTemplate;
  supabaseUrl: string;
  supabaseKey: string;
  companyId: string;
}

export async function fetchEntityTemplateDetail(
  id: string
): Promise<EntityTemplateDetailData | null> {
  const client = getSupabaseClient();
  const config = getConfig();

  const { data: template, error } = await client
    .from("entity_templates")
    .select()
    .eq("id", id)
    .single();

  if (error?.code === "PGRST116") return null;
  if (error)
    throw new Error(`fetchEntityTemplateDetail failed: ${error.message}`);
  if (!template) return null;

  return {
    template,
    supabaseUrl: config.supabase.url,
    supabaseKey: config.supabase.publishable_key,
    companyId: config.company_id,
  };
}

export async function updateEntityTemplate(
  id: string,
  updates: {
    name?: string;
    description?: string | null;
    attribute_schema?: Json;
    input_schema?: Json;
    output_schema?: Json;
    lifecycle_states?: Json;
    icon?: string | null;
    color?: string | null;
    requires_prediction?: boolean;
    has_guardrails?: boolean;
    config?: Json;
  }
): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();

  const { error } = await client
    .from("entity_templates")
    .update({
      ...updates,
      updated_at: Date.now(),
    })
    .eq("id", id);

  if (error) return { success: false, error: error.message };
  return { success: true };
}
