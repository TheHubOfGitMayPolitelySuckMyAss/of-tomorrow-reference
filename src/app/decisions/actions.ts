"use server";

import { getConfig } from "@/lib/config";
import {
  getSupabaseClient,
  projectId,
  type Entity,
} from "@/lib/supabase";

const DECISION_TEMPLATE_ID = "tmpl_decision";

export interface DecisionRow {
  entity: Entity;
  statement: string | null;
  rationale: string | null;
  feedbackCount: number;
}

export async function fetchDecisions(
  options: { status?: string; limit?: number; offset?: number } = {}
): Promise<{ decisions: DecisionRow[]; totalCount: number }> {
  const client = getSupabaseClient();
  const pid = projectId();
  const limit = options.limit ?? 50;
  const offset = options.offset ?? 0;

  let query = client
    .from("project_entities")
    .select()
    .eq("project_id", pid)
    .eq("template_id", DECISION_TEMPLATE_ID);

  if (options.status) query = query.eq("status", options.status);

  query = query.order("created_at", { ascending: false }).range(offset, offset + limit - 1);

  const { data, error } = await query;
  if (error) throw new Error(`fetchDecisions failed: ${error.message}`);
  const entities = (data || []) as unknown as Entity[];

  // Count query
  let countQuery = client
    .from("project_entities")
    .select("*", { count: "exact", head: true })
    .eq("project_id", pid)
    .eq("template_id", DECISION_TEMPLATE_ID);

  if (options.status) countQuery = countQuery.eq("status", options.status);

  const { count } = await countQuery;

  const decisions: DecisionRow[] = entities.map((e) => {
    const attrs = e.attributes as Record<string, unknown> | null;
    const feedbackLog = attrs?.feedback_log;
    return {
      entity: e,
      statement: (attrs?.statement as string) ?? null,
      rationale: (attrs?.rationale as string) ?? null,
      feedbackCount: Array.isArray(feedbackLog) ? feedbackLog.length : 0,
    };
  });

  return { decisions, totalCount: count ?? 0 };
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
