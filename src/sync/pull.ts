import { writeFileSync, mkdirSync, existsSync } from "fs";
import { getSupabaseClient, paginatedQuery } from "../lib/supabase";
import { getConfig } from "../lib/config";
import { tasksPath, decisionsPath, buildHistoryDir, projectPath } from "../lib/paths";
import { withRetry } from "../lib/retry";
import type { Database } from "../lib/database.types";

type Entity = Database["public"]["Tables"]["entities"]["Row"];
type Edge = Database["public"]["Tables"]["edges"]["Row"];

interface IdMap {
  [shortId: string]: string; // short_id → id
}

/**
 * Pull-sync: fetch task and decision entities from DB, generate markdown files.
 * This is the bridge between the DB and the agent's markdown interface (D024).
 */
export async function pullSync(): Promise<void> {
  const config = getConfig();
  const client = getSupabaseClient();
  const companyId = config.company_id;

  const projectId = config.project_id;

  console.log("[pull-sync] Starting...");
  console.log(`[pull-sync] Scoping to project: ${projectId}`);

  const retryOpts = { onRetry: (err: unknown, attempt: number) => {
    console.log(`[pull-sync] Retry attempt ${attempt} after error: ${err}`);
  }};

  // Fetch contains edges from the project entity to get scoped entity IDs (D035)
  const containsEdges = await withRetry(
    () => paginatedQuery(() =>
      client
        .from("edges")
        .select("target_id")
        .eq("company_id", companyId)
        .eq("template_id", "etmpl_contains")
        .eq("source_id", projectId)
    ),
    retryOpts,
  );

  const projectEntityIds = new Set(containsEdges.map((e) => e.target_id));
  console.log(`[pull-sync] Found ${projectEntityIds.size} entities in project`);

  if (projectEntityIds.size === 0) {
    console.warn("[pull-sync] No entities found for project. Check project_id in config and contains edges.");
  }

  // Fetch decision entities scoped to this project (paginated)
  const allDecisions = await withRetry(
    () => paginatedQuery(() =>
      client
        .from("entities")
        .select()
        .eq("company_id", companyId)
        .eq("template_id", "tmpl_decision")
        .order("short_id")
    ),
    retryOpts,
  );
  const decisions = allDecisions.filter((d) => projectEntityIds.has(d.id));

  // Fetch task entities scoped to this project (paginated)
  const allTasks = await withRetry(
    () => paginatedQuery(() =>
      client
        .from("entities")
        .select()
        .eq("company_id", companyId)
        .eq("template_id", "tmpl_task")
        .order("short_id")
    ),
    retryOpts,
  );
  const tasks = allTasks.filter((t) => projectEntityIds.has(t.id));

  // Build set of all entity IDs in this project (tasks + decisions) for edge filtering
  const scopedEntityIds = new Set<string>();
  for (const d of decisions) scopedEntityIds.add(d.id);
  for (const t of tasks) scopedEntityIds.add(t.id);

  // Fetch depends_on edges, filtered to project entities (paginated)
  const allDepEdges = await withRetry(
    () => paginatedQuery(() =>
      client
        .from("edges")
        .select()
        .eq("company_id", companyId)
        .eq("template_id", "etmpl_depends_on")
    ),
    retryOpts,
  );
  const depEdges = allDepEdges.filter(
    (e) => scopedEntityIds.has(e.source_id) && scopedEntityIds.has(e.target_id)
  );

  // Fetch serves edges, filtered to project entities (paginated)
  const allServesEdges = await withRetry(
    () => paginatedQuery(() =>
      client
        .from("edges")
        .select()
        .eq("company_id", companyId)
        .eq("template_id", "etmpl_serves")
    ),
    retryOpts,
  );
  const servesEdges = allServesEdges.filter(
    (e) => scopedEntityIds.has(e.source_id) && scopedEntityIds.has(e.target_id)
  );

  // Fetch constrains edges, filtered to project entities (paginated)
  const allConstrainsEdges = await withRetry(
    () => paginatedQuery(() =>
      client
        .from("edges")
        .select()
        .eq("company_id", companyId)
        .eq("template_id", "etmpl_constrains")
    ),
    retryOpts,
  );
  const constrainsEdges = allConstrainsEdges.filter(
    (e) => scopedEntityIds.has(e.source_id) && scopedEntityIds.has(e.target_id)
  );

  // Build lookup maps
  const entityById = new Map<string, Entity>();
  for (const d of decisions) entityById.set(d.id, d);
  for (const t of tasks) entityById.set(t.id, t);

  const depsForTask = buildDepsMap(depEdges, entityById);
  const refsForTask = buildRefsMap(
    [...servesEdges, ...constrainsEdges],
    entityById
  );

  // Generate decisions.md
  const decisionsContent = generateDecisionsMd(decisions);
  writeFileSync(decisionsPath(), decisionsContent);
  console.log(`[pull-sync] Wrote decisions.md (${decisions.length} decisions)`);

  // Generate tasks.md
  const tasksContent = generateTasksMd(tasks, depsForTask, refsForTask);
  writeFileSync(tasksPath(), tasksContent);
  console.log(`[pull-sync] Wrote tasks.md (${tasks.length} tasks)`);

  // Ensure .build-history/ exists
  const logs = buildHistoryDir();
  if (!existsSync(logs)) {
    mkdirSync(logs, { recursive: true });
    console.log("[pull-sync] Created .build-history/");
  }

  // Write id-map.json
  const idMap: IdMap = {};
  for (const d of decisions) {
    if (d.short_id) idMap[d.short_id] = d.id;
  }
  for (const t of tasks) {
    if (t.short_id) idMap[t.short_id] = t.id;
  }
  writeFileSync(projectPath("id-map.json"), JSON.stringify(idMap, null, 2));
  console.log(`[pull-sync] Wrote id-map.json (${Object.keys(idMap).length} entries)`);

  console.log("[pull-sync] Done.");
}

function buildDepsMap(
  edges: Edge[],
  entityById: Map<string, Entity>
): Map<string, string[]> {
  const deps = new Map<string, string[]>();
  for (const edge of edges) {
    const source = entityById.get(edge.source_id);
    const target = entityById.get(edge.target_id);
    if (!source?.short_id || !target?.short_id) continue;

    const existing = deps.get(source.short_id) || [];
    existing.push(target.short_id);
    deps.set(source.short_id, existing);
  }
  return deps;
}

function buildRefsMap(
  edges: Edge[],
  entityById: Map<string, Entity>
): Map<string, string[]> {
  // For tasks, refs are the decisions that constrain or that the task serves
  const refs = new Map<string, string[]>();
  for (const edge of edges) {
    const source = entityById.get(edge.source_id);
    const target = entityById.get(edge.target_id);
    if (!source?.short_id || !target?.short_id) continue;

    // constrains: decision(source) → task(target) → refs include the decision
    if (target.template_id === "tmpl_task" && source.template_id === "tmpl_decision") {
      const existing = refs.get(target.short_id) || [];
      existing.push(source.short_id);
      refs.set(target.short_id, existing);
    }
    // serves: task(source) → decision(target) → refs include the decision
    if (source.template_id === "tmpl_task" && target.template_id === "tmpl_decision") {
      const existing = refs.get(source.short_id) || [];
      existing.push(target.short_id);
      refs.set(source.short_id, existing);
    }
  }
  return refs;
}

function generateDecisionsMd(decisions: Entity[]): string {
  const lines: string[] = ["# Decisions", "", "---", ""];

  for (const d of decisions) {
    const attrs = (d.attributes || {}) as Record<string, string>;
    lines.push(`### ${d.short_id} — ${d.name}`);
    lines.push("");
    if (attrs.rationale) {
      lines.push(`**Rationale:** ${attrs.rationale}`);
    }
    lines.push("");
    lines.push("---");
    lines.push("");
  }

  return lines.join("\n");
}

function generateTasksMd(
  tasks: Entity[],
  depsMap: Map<string, string[]>,
  refsMap: Map<string, string[]>
): string {
  const lines: string[] = ["# Tasks", "", "---", ""];

  // Group tasks by phase (inferred from short_id ranges)
  const phases = groupByPhase(tasks);

  for (const [phaseName, phaseTasks] of phases) {
    lines.push(`## ${phaseName}`);
    lines.push("");

    for (const t of phaseTasks) {
      const shortId = t.short_id || "???";
      const completed = t.status === "completed";
      const checkbox = completed ? "[x]" : "[ ]";

      lines.push(`- ${checkbox} **${shortId}** — ${t.name}`);

      const refs = refsMap.get(shortId);
      if (refs && refs.length > 0) {
        lines.push(`  - refs: ${refs.join(", ")}`);
      }

      const deps = depsMap.get(shortId);
      if (deps && deps.length > 0) {
        lines.push(`  - deps: ${deps.join(", ")}`);
      }

      const attrs = (t.attributes || {}) as Record<string, string>;
      if (attrs.instructions) {
        lines.push(`  - ${attrs.instructions}`);
      }

      lines.push("");
    }

    lines.push("---");
    lines.push("");
  }

  return lines.join("\n");
}

function groupByPhase(
  tasks: Entity[]
): Array<[string, Entity[]]> {
  // Group by phase attribute on entity, falling back to "Uncategorized"
  const phaseMap = new Map<number, { name: string; tasks: Entity[] }>();

  for (const t of tasks) {
    const attrs = (t.attributes || {}) as Record<string, unknown>;
    const phaseNum = typeof attrs.phase === "number"
      ? attrs.phase
      : typeof attrs.phase === "string"
        ? parseInt(attrs.phase, 10)
        : -1;
    const phaseName = typeof attrs.phase_name === "string"
      ? attrs.phase_name
      : "Uncategorized";

    const key = isNaN(phaseNum) ? -1 : phaseNum;
    const existing = phaseMap.get(key);
    if (existing) {
      existing.tasks.push(t);
    } else {
      phaseMap.set(key, { name: phaseName, tasks: [t] });
    }
  }

  // Sort by phase number, format as "Phase N — Name"
  return Array.from(phaseMap.entries())
    .sort(([a], [b]) => a - b)
    .map(([num, { name, tasks }]) => {
      const label = num >= 0 ? `Phase ${num} — ${name}` : name;
      return [label, tasks] as [string, Entity[]];
    })
    .filter(([, tasks]) => tasks.length > 0);
}

export { buildDepsMap, buildRefsMap, generateDecisionsMd, generateTasksMd, groupByPhase };

// Run standalone
if (process.argv[1]?.endsWith("pull.ts")) {
  pullSync()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("[pull-sync] Error:", err);
      process.exit(1);
    });
}
