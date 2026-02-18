"use server";

import { getConfig } from "@/lib/config";
import {
  listEntities,
  listAllEdges,
  listEntityTemplates,
  listEdgeTemplates,
  type Entity,
  type Edge,
  type EntityTemplate,
  type EdgeTemplate,
} from "@/lib/supabase";

export interface GraphData {
  entities: Entity[];
  edges: Edge[];
  entityTemplates: EntityTemplate[];
  edgeTemplates: EdgeTemplate[];
  supabaseUrl: string;
  supabaseKey: string;
  companyId: string;
}

export async function fetchGraphData(): Promise<GraphData> {
  const config = getConfig();

  const [entities, edges, entityTemplates, edgeTemplates] = await Promise.all([
    listEntities({ limit: 10000 }),
    listAllEdges(),
    listEntityTemplates(),
    listEdgeTemplates(),
  ]);

  return {
    entities,
    edges,
    entityTemplates,
    edgeTemplates,
    supabaseUrl: config.supabase.url,
    supabaseKey: config.supabase.publishable_key,
    companyId: config.company_id,
  };
}
