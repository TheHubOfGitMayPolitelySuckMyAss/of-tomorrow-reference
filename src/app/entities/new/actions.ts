"use server";

import { getConfig } from "@/lib/config";
import {
  getSupabaseClient,
  createEntity,
  listEntityTemplates,
  projectId,
  type Entity,
  type EntityTemplate,
} from "@/lib/supabase";
import { generateId } from "@/lib/ulid";
import { storeInputOutput } from "@/lib/file-storage";
import type { Json } from "@/lib/database.types";

export async function fetchTemplatesForCreate(): Promise<EntityTemplate[]> {
  return listEntityTemplates();
}

/**
 * Generate the next short_id for a given template slug.
 * Queries existing entities of that template type and increments the max numeric suffix.
 */
export async function generateNextShortId(
  templateSlug: string
): Promise<string> {
  const client = getSupabaseClient();
  const config = getConfig();

  // Get the prefix from the template slug
  // Convention: first letter(s) uppercase. e.g. task -> T, decision -> D, experiment -> EXP, etc.
  const prefixMap: Record<string, string> = {
    task: "T",
    decision: "D",
    experiment: "EXP",
    business: "BIZ",
    worker: "W",
    certification: "CERT",
    contact: "CON",
    project: "PRJ",
    metric: "MET",
    tool: "TOOL",
    alert: "ALR",
    improvement_suggestion: "IMP",
    loop_evaluation: "EVAL",
    note: "N",
  };

  const prefix = prefixMap[templateSlug] ?? templateSlug.slice(0, 3).toUpperCase();

  // Find the highest existing short_id with this prefix (project-scoped)
  const pid = projectId();
  const { data } = await client
    .from("project_entities")
    .select("short_id")
    .eq("project_id", pid)
    .like("short_id", `${prefix}%`)
    .order("short_id", { ascending: false })
    .limit(50);

  let maxNum = 0;
  if (data) {
    for (const row of data) {
      if (!row.short_id) continue;
      const numPart = row.short_id.slice(prefix.length);
      const parsed = parseInt(numPart, 10);
      if (!isNaN(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }

  const nextNum = maxNum + 1;
  // Pad to at least 3 digits
  const padded = String(nextNum).padStart(3, "0");
  return `${prefix}${padded}`;
}

export interface CreateEntityInput {
  templateId: string;
  name: string;
  status: string;
  attributes: Record<string, unknown>;
  shortId?: string;
  inputData?: Record<string, unknown>;
  outputData?: Record<string, unknown>;
  hypothesis?: string;
}

export async function createNewEntity(
  input: CreateEntityInput
): Promise<{ success: boolean; entityId?: string; error?: string }> {
  try {
    const entityId = generateId();
    const now = Date.now();

    // Handle large input/output data
    let inputData: Json | null = (input.inputData as Json) ?? null;
    let outputData: Json | null = (input.outputData as Json) ?? null;

    if (input.inputData && Object.keys(input.inputData).length > 0) {
      inputData = (await storeInputOutput(entityId, "input_data", input.inputData)) as Json;
    }
    if (input.outputData && Object.keys(input.outputData).length > 0) {
      outputData = (await storeInputOutput(entityId, "output_data", input.outputData)) as Json;
    }

    await createEntity({
      id: entityId,
      name: input.name,
      template_id: input.templateId,
      status: input.status,
      short_id: input.shortId || null,
      attributes: input.attributes as Json,
      input_data: inputData,
      output_data: outputData,
      hypothesis: input.hypothesis || null,
      created_at: now,
      updated_at: now,
    });

    return { success: true, entityId };
  } catch (e) {
    return {
      success: false,
      error: e instanceof Error ? e.message : "Failed to create entity",
    };
  }
}

export interface BulkCreateInput {
  templateId: string;
  entries: Array<{ name: string; attributes?: Record<string, unknown> }>;
  defaultStatus: string;
}

export async function bulkCreateEntities(
  input: BulkCreateInput
): Promise<{
  success: boolean;
  created: number;
  errors: string[];
}> {
  const errors: string[] = [];
  let created = 0;

  // Find template slug for short_id generation
  const client = getSupabaseClient();
  const { data: template } = await client
    .from("entity_templates")
    .select("slug")
    .eq("id", input.templateId)
    .single();

  const templateSlug = template?.slug ?? "ENT";

  for (let i = 0; i < input.entries.length; i++) {
    const entry = input.entries[i];
    if (!entry.name.trim()) {
      errors.push(`Entry ${i + 1}: Name is required`);
      continue;
    }

    try {
      const shortId = await generateNextShortId(templateSlug);
      await createNewEntity({
        templateId: input.templateId,
        name: entry.name.trim(),
        status: input.defaultStatus,
        attributes: entry.attributes ?? {},
        shortId,
      });
      created++;
    } catch (e) {
      errors.push(
        `Entry ${i + 1} ("${entry.name}"): ${e instanceof Error ? e.message : "Failed"}`
      );
    }
  }

  return { success: errors.length === 0, created, errors };
}
