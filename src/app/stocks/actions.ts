"use server";

import { getConfig } from "@/lib/config";
import { getSupabaseClient, projectId } from "@/lib/supabase";
import type { Tables } from "@/lib/database.types";

export type StockAndFlow = Tables<"stocks_and_flows">;
export type Entity = Tables<"entities">;

export interface StockSummary {
  stockName: string;
  unit: string | null;
  entityId: string;
  entityName: string;
  latestLevel: number | null;
  latestCreatedAt: number;
  observationCount: number;
  sparklineData: number[];
  normalRange: { min: number; max: number } | null;
  isOutOfRange: boolean;
}

export interface StockDetail {
  stockName: string;
  unit: string | null;
  entityId: string;
  entityName: string;
  normalRange: { min: number; max: number } | null;
  observations: StockAndFlow[];
}

export interface StocksPageData {
  stocks: StockSummary[];
  supabaseUrl: string;
  supabaseKey: string;
  companyId: string;
}

export async function fetchStocksPageData(): Promise<StocksPageData> {
  const client = getSupabaseClient();
  const config = getConfig();
  const cid = config.company_id;

  // Fetch all stock observations ordered by creation time
  const { data: allStocks, error } = await client
    .from("stocks_and_flows")
    .select()
    .eq("company_id", cid)
    .order("created_at", { ascending: false });

  if (error) throw new Error(`fetchStocksPageData failed: ${error.message}`);

  const records = allStocks ?? [];

  // Group by entity_id + stock_name
  const grouped = new Map<string, StockAndFlow[]>();
  for (const record of records) {
    const key = `${record.entity_id}::${record.stock_name}`;
    const existing = grouped.get(key);
    if (existing) {
      existing.push(record);
    } else {
      grouped.set(key, [record]);
    }
  }

  // Fetch entity names for all referenced entity IDs
  const entityIds = [...new Set(records.map((r) => r.entity_id))];
  const entityMap = new Map<string, string>();

  if (entityIds.length > 0) {
    const { data: entities } = await client
      .from("entities")
      .select("id, name, stock_observations")
      .in("id", entityIds);

    for (const e of entities ?? []) {
      entityMap.set(e.id, e.name);
    }
  }

  // Also get entities with stock_observations configured but no data yet
  const pid = projectId();
  const { data: entitiesWithConfig } = await client
    .from("project_entities")
    .select("id, name, stock_observations")
    .eq("project_id", pid)
    .not("stock_observations", "is", null);

  // Build stock observation config map for normal ranges
  const normalRangeMap = new Map<string, { min: number; max: number }>();
  for (const e of entitiesWithConfig ?? []) {
    if (!e.id || !e.name) continue;
    entityMap.set(e.id, e.name);
    const obs = e.stock_observations as Array<{
      stock_name?: string;
      normal_range?: { min: number; max: number };
    }> | null;
    if (Array.isArray(obs)) {
      for (const o of obs) {
        if (o.stock_name && o.normal_range) {
          normalRangeMap.set(`${e.id}::${o.stock_name}`, o.normal_range);
        }
      }
    }
  }

  // Build summaries
  const stocks: StockSummary[] = [];
  for (const [key, observations] of grouped) {
    const [entityId, stockName] = key.split("::");
    const latest = observations[0]; // already sorted DESC
    const normalRange = normalRangeMap.get(key) ?? null;

    // Sparkline: last 20 observations in chronological order
    const sparklineObs = observations.slice(0, 20).reverse();
    const sparklineData = sparklineObs
      .map((o) => o.level)
      .filter((l): l is number => l != null);

    const isOutOfRange =
      normalRange != null &&
      latest.level != null &&
      (latest.level < normalRange.min || latest.level > normalRange.max);

    stocks.push({
      stockName,
      unit: latest.unit,
      entityId,
      entityName: entityMap.get(entityId) ?? entityId,
      latestLevel: latest.level,
      latestCreatedAt: latest.created_at,
      observationCount: observations.length,
      sparklineData,
      normalRange,
      isOutOfRange,
    });
  }

  // Sort by stock name
  stocks.sort((a, b) => a.stockName.localeCompare(b.stockName));

  return {
    stocks,
    supabaseUrl: config.supabase.url,
    supabaseKey: config.supabase.publishable_key,
    companyId: cid,
  };
}

export async function fetchStockDetail(
  entityId: string,
  stockName: string
): Promise<StockDetail> {
  const client = getSupabaseClient();
  const cid = getConfig().company_id;

  const [{ data: observations, error }, { data: entity }] = await Promise.all([
    client
      .from("stocks_and_flows")
      .select()
      .eq("company_id", cid)
      .eq("entity_id", entityId)
      .eq("stock_name", stockName)
      .order("created_at", { ascending: false }),
    client
      .from("entities")
      .select("id, name, stock_observations")
      .eq("id", entityId)
      .single(),
  ]);

  if (error) throw new Error(`fetchStockDetail failed: ${error.message}`);

  // Extract normal range from entity config
  let normalRange: { min: number; max: number } | null = null;
  if (entity?.stock_observations) {
    const obs = entity.stock_observations as Array<{
      stock_name?: string;
      normal_range?: { min: number; max: number };
    }>;
    if (Array.isArray(obs)) {
      const config = obs.find((o) => o.stock_name === stockName);
      if (config?.normal_range) {
        normalRange = config.normal_range;
      }
    }
  }

  return {
    stockName,
    unit: observations?.[0]?.unit ?? null,
    entityId,
    entityName: entity?.name ?? entityId,
    normalRange,
    observations: observations ?? [],
  };
}

export async function fetchStockNotes(
  entityId: string
): Promise<Array<{ id: string; name: string; content: string; created_at: number }>> {
  const client = getSupabaseClient();
  const pid = projectId();

  // Find note entities connected to this entity via annotates edges
  const { data: edges } = await client
    .from("project_edges")
    .select("source_id")
    .eq("project_id", pid)
    .eq("target_id", entityId);

  if (!edges || edges.length === 0) return [];

  const noteEntityIds = edges.map((e) => e.source_id).filter((id): id is string => id != null);

  // Fetch the note entities
  const { data: notes } = await client
    .from("entities")
    .select("id, name, attributes, created_at")
    .in("id", noteEntityIds)
    .order("created_at", { ascending: false });

  return (notes ?? []).map((n) => ({
    id: n.id,
    name: n.name,
    content:
      (n.attributes as Record<string, unknown>)?.content as string ?? "",
    created_at: n.created_at,
  }));
}
