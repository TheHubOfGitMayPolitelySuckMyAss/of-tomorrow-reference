"use server";

import { existsSync } from "fs";
import { getConfig, type ProjectConfig } from "@/lib/config";
import { getSupabaseClient, projectId } from "@/lib/supabase";
import { resolveProjectRoot, configPath, buildHistoryDir, tasksPath, decisionsPath } from "@/lib/paths";

export interface ConnectionTestResult {
  ok: boolean;
  latencyMs: number;
  error?: string;
  tableCount?: number;
}

export interface ConfigStatus {
  exists: boolean;
  valid: boolean;
  config: ProjectConfig | null;
  configPath: string;
  projectRoot: string;
  error?: string;
}

export interface SyncHealth {
  tasksFileExists: boolean;
  decisionsFileExists: boolean;
  buildHistoryDirExists: boolean;
  migrationCount: number;
  entityCount: number;
  templateCount: number;
  edgeCount: number;
}

export async function getConfigStatus(): Promise<ConfigStatus> {
  const root = resolveProjectRoot();
  const path = configPath();

  try {
    const config = getConfig();
    return {
      exists: true,
      valid: true,
      config,
      configPath: path,
      projectRoot: root,
    };
  } catch (error) {
    return {
      exists: existsSync(path),
      valid: false,
      config: null,
      configPath: path,
      projectRoot: root,
      error: String(error),
    };
  }
}

export async function testConnection(): Promise<ConnectionTestResult> {
  try {
    const client = getSupabaseClient();
    const start = Date.now();

    const { count, error } = await client
      .from("entity_templates")
      .select("*", { count: "exact", head: true });

    const latencyMs = Date.now() - start;

    if (error) {
      return { ok: false, latencyMs, error: error.message };
    }

    return { ok: true, latencyMs, tableCount: count ?? 0 };
  } catch (error) {
    return { ok: false, latencyMs: 0, error: String(error) };
  }
}

export async function getSyncHealth(): Promise<SyncHealth> {
  const client = getSupabaseClient();
  const companyId = getConfig().company_id;
  const pid = projectId();

  const [entities, templates, edges, migrations] = await Promise.all([
    client
      .from("project_entities")
      .select("*", { count: "exact", head: true })
      .eq("project_id", pid),
    client
      .from("entity_templates")
      .select("*", { count: "exact", head: true })
      .eq("company_id", companyId),
    client
      .from("project_edges")
      .select("*", { count: "exact", head: true })
      .eq("project_id", pid),
    client.rpc("count_migrations" as never).then(
      () => ({ count: null }),
      () => ({ count: null })
    ),
  ]);

  return {
    tasksFileExists: existsSync(tasksPath()),
    decisionsFileExists: existsSync(decisionsPath()),
    buildHistoryDirExists: existsSync(buildHistoryDir()),
    migrationCount: typeof migrations.count === "number" ? migrations.count : -1,
    entityCount: entities.count ?? 0,
    templateCount: templates.count ?? 0,
    edgeCount: edges.count ?? 0,
  };
}
