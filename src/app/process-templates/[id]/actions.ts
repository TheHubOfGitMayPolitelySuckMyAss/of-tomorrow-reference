"use server";

import { getConfig } from "@/lib/config";
import { getSupabaseClient } from "@/lib/supabase";
import { generateId } from "@/lib/ulid";
import type { Tables, Json } from "@/lib/database.types";

export type ProcessTemplate = Tables<"process_templates">;
export type EntityTemplate = Tables<"entity_templates">;

export interface StepDef {
  id: string;
  name: string;
  next: string | null;
  routing: "static" | "llm";
  routing_prompt?: string;
  entity_template?: string;
}

export interface ProcessTemplateDetailData {
  template: ProcessTemplate;
  entityTemplates: EntityTemplate[];
  versions: ProcessTemplate[];
  supabaseUrl: string;
  supabaseKey: string;
  companyId: string;
}

export async function fetchProcessTemplateDetail(
  id: string
): Promise<ProcessTemplateDetailData | null> {
  const client = getSupabaseClient();
  const config = getConfig();

  const { data: template, error } = await client
    .from("process_templates")
    .select()
    .eq("id", id)
    .single();

  if (error?.code === "PGRST116") return null;
  if (error)
    throw new Error(`fetchProcessTemplateDetail failed: ${error.message}`);
  if (!template) return null;

  // Fetch entity templates for step assignment
  const { data: entityTemplates } = await client
    .from("entity_templates")
    .select()
    .eq("company_id", config.company_id)
    .order("name");

  // Fetch all versions of this template (same slug)
  const { data: versions } = await client
    .from("process_templates")
    .select()
    .eq("company_id", config.company_id)
    .eq("slug", template.slug)
    .order("version", { ascending: false });

  return {
    template,
    entityTemplates: entityTemplates || [],
    versions: versions || [],
    supabaseUrl: config.supabase.url,
    supabaseKey: config.supabase.publishable_key,
    companyId: config.company_id,
  };
}

export async function updateProcessTemplate(
  id: string,
  updates: {
    name?: string;
    description?: string | null;
    purpose?: string | null;
    steps?: Json;
    feedback_loops?: Json;
    default_guardrails?: Json;
    required_certifications?: Json;
    is_sop?: boolean;
    sop_confidence?: number | null;
    config?: Json;
  }
): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();

  const { error } = await client
    .from("process_templates")
    .update({
      ...updates,
      updated_at: Date.now(),
    })
    .eq("id", id);

  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function forkProcessTemplate(
  sourceId: string
): Promise<{ success: boolean; newId?: string; error?: string }> {
  const client = getSupabaseClient();
  const config = getConfig();

  // Fetch source template
  const { data: source, error: fetchError } = await client
    .from("process_templates")
    .select()
    .eq("id", sourceId)
    .single();

  if (fetchError || !source)
    return { success: false, error: "Source template not found" };

  // Find the highest version for this slug
  const { data: existing } = await client
    .from("process_templates")
    .select("version")
    .eq("company_id", config.company_id)
    .eq("slug", source.slug)
    .order("version", { ascending: false })
    .limit(1);

  const nextVersion = ((existing?.[0]?.version ?? source.version ?? 1) + 1);
  const newId = generateId();

  const { error: insertError } = await client
    .from("process_templates")
    .insert({
      id: newId,
      company_id: config.company_id,
      name: source.name,
      slug: source.slug,
      description: source.description,
      purpose: source.purpose,
      steps: source.steps,
      feedback_loops: source.feedback_loops,
      required_certifications: source.required_certifications,
      default_guardrails: source.default_guardrails,
      is_sop: false,
      sop_confidence: null,
      version: nextVersion,
      parent_id: source.id,
      performance: null,
      config: source.config,
      created_at: Date.now(),
      updated_at: Date.now(),
    });

  if (insertError) return { success: false, error: insertError.message };
  return { success: true, newId };
}

export async function promoteToSop(
  id: string,
  confidence: number
): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();
  const config = getConfig();

  // Fetch the template to get its slug
  const { data: template, error: fetchError } = await client
    .from("process_templates")
    .select("slug")
    .eq("id", id)
    .single();

  if (fetchError || !template)
    return { success: false, error: "Template not found" };

  // Demote any existing SOPs for this slug
  await client
    .from("process_templates")
    .update({ is_sop: false, updated_at: Date.now() })
    .eq("company_id", config.company_id)
    .eq("slug", template.slug)
    .eq("is_sop", true);

  // Promote this version
  const { error } = await client
    .from("process_templates")
    .update({
      is_sop: true,
      sop_confidence: confidence,
      updated_at: Date.now(),
    })
    .eq("id", id);

  if (error) return { success: false, error: error.message };
  return { success: true };
}
