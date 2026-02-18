"use server";

import { getConfig } from "@/lib/config";
import { getSupabaseClient } from "@/lib/supabase";
import { generateId } from "@/lib/ulid";
import type { Tables, Json } from "@/lib/database.types";

export type BuildRun = Tables<"build_runs">;

export async function listBuildRuns(limit = 20): Promise<BuildRun[]> {
  const client = getSupabaseClient();
  const cid = getConfig().company_id;

  const { data, error } = await client
    .from("build_runs")
    .select()
    .eq("company_id", cid)
    .order("started_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error(`listBuildRuns failed: ${error.message}`);
  return data ?? [];
}

export async function createBuildRun(
  mode: "next" | "all" | "custom",
  config?: Record<string, unknown>
): Promise<BuildRun> {
  const client = getSupabaseClient();
  const cid = getConfig().company_id;
  const id = generateId();
  const now = Date.now();

  const { data, error } = await client
    .from("build_runs")
    .insert({
      id,
      company_id: cid,
      mode,
      status: "running",
      config: (config ?? {}) as Json,
      started_at: now,
    })
    .select()
    .single();

  if (error) throw new Error(`createBuildRun failed: ${error.message}`);
  return data;
}

export async function updateBuildRun(
  id: string,
  updates: {
    status?: string;
    output?: string;
    tasks_spawned?: number;
    completed_at?: number;
  }
): Promise<void> {
  const client = getSupabaseClient();

  const { error } = await client
    .from("build_runs")
    .update({ ...updates, updated_at: Date.now() })
    .eq("id", id);

  if (error) throw new Error(`updateBuildRun failed: ${error.message}`);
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
