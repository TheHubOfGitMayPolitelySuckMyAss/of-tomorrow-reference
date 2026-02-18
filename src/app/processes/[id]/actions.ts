"use server";

import { getConfig } from "@/lib/config";
import { getSupabaseClient } from "@/lib/supabase";
import type { Tables } from "@/lib/database.types";

export type Process = Tables<"processes">;
export type ProcessTemplate = Tables<"process_templates">;
export type Entity = Tables<"entities">;

export interface ProcessDetailData {
  process: Process;
  template: ProcessTemplate;
  parentEntity: Entity | null;
  supabaseUrl: string;
  supabaseKey: string;
  companyId: string;
}

export async function fetchProcessDetail(
  id: string
): Promise<ProcessDetailData | null> {
  const client = getSupabaseClient();

  const { data: process, error } = await client
    .from("processes")
    .select()
    .eq("id", id)
    .single();

  if (error?.code === "PGRST116") return null;
  if (error) throw new Error(`fetchProcessDetail failed: ${error.message}`);
  if (!process) return null;

  const { data: template, error: tmplError } = await client
    .from("process_templates")
    .select()
    .eq("id", process.template_id)
    .single();

  if (tmplError || !template) return null;

  // Fetch parent entity if linked
  let parentEntity: Entity | null = null;
  if (process.parent_entity_id) {
    const { data } = await client
      .from("entities")
      .select()
      .eq("id", process.parent_entity_id)
      .single();
    parentEntity = data;
  }

  const config = getConfig();

  return {
    process,
    template,
    parentEntity,
    supabaseUrl: config.supabase.url,
    supabaseKey: config.supabase.publishable_key,
    companyId: config.company_id,
  };
}

export async function updateProcessStatus(
  processId: string,
  newStatus: string
): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();

  const updates: Record<string, unknown> = {
    status: newStatus,
    updated_at: Date.now(),
  };

  if (newStatus === "completed" || newStatus === "failed" || newStatus === "cancelled") {
    updates.completed_at = Date.now();
  }

  if (newStatus === "running" || newStatus === "active") {
    updates.started_at = Date.now();
  }

  const { error } = await client
    .from("processes")
    .update(updates)
    .eq("id", processId);

  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function updateProcessHandoff(
  processId: string,
  handoffNotes: string
): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();

  const { error } = await client
    .from("processes")
    .update({
      handoff_notes: handoffNotes,
      status: "handed_off",
      updated_at: Date.now(),
    })
    .eq("id", processId);

  if (error) return { success: false, error: error.message };
  return { success: true };
}
