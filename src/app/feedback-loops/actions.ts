"use server";

import { getConfig } from "@/lib/config";
import { getSupabaseClient, projectId } from "@/lib/supabase";
import type { Tables } from "@/lib/database.types";

export type FeedbackLoopTemplate = Tables<"feedback_loop_templates">;
export type Entity = Tables<"entities">;

/** A loop evaluation entity's attributes structure */
export interface LoopEvaluation {
  id: string;
  name: string;
  status: string | null;
  created_at: number;
  attributes: {
    loop_template_id?: string;
    loop_template_name?: string;
    confidence?: number;
    action_taken?: string;
    reasoning?: string;
    observation_summary?: string;
    data_snapshot?: Record<string, unknown>;
    escalated?: boolean;
  };
}

export interface LoopSummary {
  template: FeedbackLoopTemplate;
  evaluationCount: number;
  latestEvaluation: LoopEvaluation | null;
  confidenceTrend: number[];
  confidenceTrendLabels: string[];
  actionDistribution: Record<string, number>;
  averageConfidence: number | null;
  isConfidenceDeclining: boolean;
  recentEvaluations: LoopEvaluation[];
}

export interface FeedbackLoopsPageData {
  loops: LoopSummary[];
  supabaseUrl: string;
  supabaseKey: string;
  companyId: string;
}

export async function fetchFeedbackLoopsPageData(): Promise<FeedbackLoopsPageData> {
  const client = getSupabaseClient();
  const config = getConfig();
  const cid = config.company_id;

  // Fetch all feedback loop templates
  const { data: templates, error: templatesError } = await client
    .from("feedback_loop_templates")
    .select()
    .eq("company_id", cid)
    .order("name");

  if (templatesError)
    throw new Error(`fetchFeedbackLoopsPageData failed: ${templatesError.message}`);

  // Find the loop_evaluation entity template
  const { data: evalTemplate } = await client
    .from("entity_templates")
    .select("id")
    .eq("company_id", cid)
    .eq("slug", "loop_evaluation")
    .single();

  // Fetch all loop_evaluation entities (these are the evaluation records)
  const pid = projectId();
  let evaluationEntities: Entity[] = [];
  if (evalTemplate) {
    const { data: evals } = await client
      .from("project_entities")
      .select()
      .eq("project_id", pid)
      .eq("template_id", evalTemplate.id)
      .order("created_at", { ascending: false });

    evaluationEntities = (evals ?? []) as unknown as Entity[];
  }

  // Build summaries for each template
  const loops: LoopSummary[] = (templates ?? []).map((template) => {
    // Filter evaluations for this template
    const templateEvals = evaluationEntities.filter((e) => {
      const attrs = e.attributes as Record<string, unknown> | null;
      return (
        attrs?.loop_template_id === template.id ||
        attrs?.loop_template_name === template.name ||
        attrs?.loop_template_name === template.slug
      );
    });

    // Parse as LoopEvaluation
    const parsed: LoopEvaluation[] = templateEvals.map((e) => ({
      id: e.id,
      name: e.name,
      status: e.status,
      created_at: e.created_at,
      attributes: (e.attributes ?? {}) as LoopEvaluation["attributes"],
    }));

    // Confidence trend (chronological order, last 20)
    const chronological = [...parsed].reverse();
    const confidenceData = chronological
      .filter((e) => e.attributes.confidence != null)
      .slice(-20);
    const confidenceTrend = confidenceData.map(
      (e) => e.attributes.confidence!
    );
    const confidenceTrendLabels = confidenceData.map((e) =>
      new Date(e.created_at).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      })
    );

    // Action distribution
    const actionDistribution: Record<string, number> = {};
    for (const e of parsed) {
      const action = e.attributes.action_taken ?? "unknown";
      actionDistribution[action] = (actionDistribution[action] ?? 0) + 1;
    }

    // Average confidence
    const confidenceValues = parsed
      .map((e) => e.attributes.confidence)
      .filter((c): c is number => c != null);
    const averageConfidence =
      confidenceValues.length > 0
        ? confidenceValues.reduce((a, b) => a + b, 0) / confidenceValues.length
        : null;

    // Declining confidence: compare last 5 avg to previous 5 avg
    let isConfidenceDeclining = false;
    if (confidenceValues.length >= 6) {
      const recent = confidenceValues.slice(0, 5);
      const previous = confidenceValues.slice(5, 10);
      const recentAvg = recent.reduce((a, b) => a + b, 0) / recent.length;
      const prevAvg = previous.reduce((a, b) => a + b, 0) / previous.length;
      isConfidenceDeclining = recentAvg < prevAvg - 0.05; // 5% threshold
    }

    return {
      template,
      evaluationCount: parsed.length,
      latestEvaluation: parsed[0] ?? null,
      confidenceTrend,
      confidenceTrendLabels,
      actionDistribution,
      averageConfidence,
      isConfidenceDeclining,
      recentEvaluations: parsed.slice(0, 10),
    };
  });

  // Sort: active first, then by name
  loops.sort((a, b) => {
    const aActive = a.template.is_active !== false ? 0 : 1;
    const bActive = b.template.is_active !== false ? 0 : 1;
    if (aActive !== bActive) return aActive - bActive;
    return a.template.name.localeCompare(b.template.name);
  });

  return {
    loops,
    supabaseUrl: config.supabase.url,
    supabaseKey: config.supabase.publishable_key,
    companyId: cid,
  };
}

export async function fetchLoopDetail(
  templateId: string
): Promise<LoopSummary | null> {
  const client = getSupabaseClient();
  const config = getConfig();
  const cid = config.company_id;

  const { data: template, error } = await client
    .from("feedback_loop_templates")
    .select()
    .eq("id", templateId)
    .single();

  if (error || !template) return null;

  // Find the loop_evaluation entity template
  const { data: evalTemplate } = await client
    .from("entity_templates")
    .select("id")
    .eq("company_id", cid)
    .eq("slug", "loop_evaluation")
    .single();

  const pid2 = projectId();
  let evaluationEntities: Entity[] = [];
  if (evalTemplate) {
    const { data: evals } = await client
      .from("project_entities")
      .select()
      .eq("project_id", pid2)
      .eq("template_id", evalTemplate.id)
      .order("created_at", { ascending: false });

    evaluationEntities = ((evals ?? []) as unknown as Entity[]).filter((e) => {
      const attrs = e.attributes as Record<string, unknown> | null;
      return (
        attrs?.loop_template_id === template.id ||
        attrs?.loop_template_name === template.name ||
        attrs?.loop_template_name === template.slug
      );
    });
  }

  const parsed: LoopEvaluation[] = evaluationEntities.map((e) => ({
    id: e.id,
    name: e.name,
    status: e.status,
    created_at: e.created_at,
    attributes: (e.attributes ?? {}) as LoopEvaluation["attributes"],
  }));

  const chronological = [...parsed].reverse();
  const confidenceData = chronological
    .filter((e) => e.attributes.confidence != null)
    .slice(-50);
  const confidenceTrend = confidenceData.map((e) => e.attributes.confidence!);
  const confidenceTrendLabels = confidenceData.map((e) =>
    new Date(e.created_at).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    })
  );

  const actionDistribution: Record<string, number> = {};
  for (const e of parsed) {
    const action = e.attributes.action_taken ?? "unknown";
    actionDistribution[action] = (actionDistribution[action] ?? 0) + 1;
  }

  const confidenceValues = parsed
    .map((e) => e.attributes.confidence)
    .filter((c): c is number => c != null);
  const averageConfidence =
    confidenceValues.length > 0
      ? confidenceValues.reduce((a, b) => a + b, 0) / confidenceValues.length
      : null;

  let isConfidenceDeclining = false;
  if (confidenceValues.length >= 6) {
    const recent = confidenceValues.slice(0, 5);
    const previous = confidenceValues.slice(5, 10);
    const recentAvg = recent.reduce((a, b) => a + b, 0) / recent.length;
    const prevAvg = previous.reduce((a, b) => a + b, 0) / previous.length;
    isConfidenceDeclining = recentAvg < prevAvg - 0.05;
  }

  return {
    template,
    evaluationCount: parsed.length,
    latestEvaluation: parsed[0] ?? null,
    confidenceTrend,
    confidenceTrendLabels,
    actionDistribution,
    averageConfidence,
    isConfidenceDeclining,
    recentEvaluations: parsed.slice(0, 20),
  };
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
