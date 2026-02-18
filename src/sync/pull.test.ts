import { describe, it, expect } from "vitest";
import { buildDepsMap, buildRefsMap, generateDecisionsMd, generateTasksMd, groupByPhase } from "./pull";
import type { Database } from "../lib/database.types";

type Entity = Database["public"]["Tables"]["entities"]["Row"];
type Edge = Database["public"]["Tables"]["edges"]["Row"];

// --- Helpers to create minimal test entities/edges ---

function makeEntity(overrides: Partial<Entity> & { id: string; short_id: string; name: string; template_id: string }): Entity {
  return {
    id: overrides.id,
    company_id: "co_test",
    template_id: overrides.template_id,
    name: overrides.name,
    short_id: overrides.short_id,
    status: overrides.status ?? "pending",
    attributes: overrides.attributes ?? null,
    input_data: null,
    output_data: null,
    hypothesis: null,
    prediction: null,
    result: null,
    delta: null,
    decision: null,
    adjusted_variable: null,
    guardrail_metrics: null,
    assignee_type: null,
    assignee_id: null,
    version: null,
    parent_id: null,
    stock_observations: null,
    created_at: Date.now(),
    updated_at: Date.now(),
    created_by: null,
    embedding: null,
  };
}

function makeEdge(overrides: Partial<Edge> & { source_id: string; target_id: string; template_id: string }): Edge {
  return {
    id: `edge_${overrides.source_id}_${overrides.target_id}`,
    company_id: "co_test",
    template_id: overrides.template_id,
    source_id: overrides.source_id,
    target_id: overrides.target_id,
    attributes: null,
    status: null,
    sort_order: null,
    created_at: Date.now(),
    updated_at: Date.now(),
  };
}

describe("pull-sync", () => {
  describe("buildDepsMap", () => {
    it("maps source short_id to array of target short_ids", () => {
      const t1 = makeEntity({ id: "e1", short_id: "T001", name: "Task 1", template_id: "tmpl_task" });
      const t2 = makeEntity({ id: "e2", short_id: "T002", name: "Task 2", template_id: "tmpl_task" });
      const t3 = makeEntity({ id: "e3", short_id: "T003", name: "Task 3", template_id: "tmpl_task" });

      const entityById = new Map<string, Entity>();
      entityById.set("e1", t1);
      entityById.set("e2", t2);
      entityById.set("e3", t3);

      const edges: Edge[] = [
        makeEdge({ source_id: "e2", target_id: "e1", template_id: "etmpl_depends_on" }),
        makeEdge({ source_id: "e3", target_id: "e1", template_id: "etmpl_depends_on" }),
        makeEdge({ source_id: "e3", target_id: "e2", template_id: "etmpl_depends_on" }),
      ];

      const deps = buildDepsMap(edges, entityById);
      expect(deps.get("T002")).toEqual(["T001"]);
      expect(deps.get("T003")).toEqual(["T001", "T002"]);
      expect(deps.has("T001")).toBe(false);
    });

    it("returns empty map for no edges", () => {
      const deps = buildDepsMap([], new Map());
      expect(deps.size).toBe(0);
    });

    it("skips edges with missing entities", () => {
      const t1 = makeEntity({ id: "e1", short_id: "T001", name: "Task 1", template_id: "tmpl_task" });
      const entityById = new Map<string, Entity>();
      entityById.set("e1", t1);

      const edges: Edge[] = [
        makeEdge({ source_id: "e1", target_id: "missing", template_id: "etmpl_depends_on" }),
      ];

      const deps = buildDepsMap(edges, entityById);
      expect(deps.size).toBe(0);
    });
  });

  describe("buildRefsMap", () => {
    it("maps task short_id to decision short_ids via constrains edges", () => {
      const d1 = makeEntity({ id: "d1", short_id: "D001", name: "Decision 1", template_id: "tmpl_decision" });
      const t1 = makeEntity({ id: "t1", short_id: "T001", name: "Task 1", template_id: "tmpl_task" });

      const entityById = new Map<string, Entity>();
      entityById.set("d1", d1);
      entityById.set("t1", t1);

      // constrains: decision(source) → task(target)
      const edges: Edge[] = [
        makeEdge({ source_id: "d1", target_id: "t1", template_id: "etmpl_constrains" }),
      ];

      const refs = buildRefsMap(edges, entityById);
      expect(refs.get("T001")).toEqual(["D001"]);
    });

    it("maps task short_id to decision short_ids via serves edges", () => {
      const d1 = makeEntity({ id: "d1", short_id: "D001", name: "Decision 1", template_id: "tmpl_decision" });
      const t1 = makeEntity({ id: "t1", short_id: "T001", name: "Task 1", template_id: "tmpl_task" });

      const entityById = new Map<string, Entity>();
      entityById.set("d1", d1);
      entityById.set("t1", t1);

      // serves: task(source) → decision(target)
      const edges: Edge[] = [
        makeEdge({ source_id: "t1", target_id: "d1", template_id: "etmpl_serves" }),
      ];

      const refs = buildRefsMap(edges, entityById);
      expect(refs.get("T001")).toEqual(["D001"]);
    });

    it("combines refs from both edge types", () => {
      const d1 = makeEntity({ id: "d1", short_id: "D001", name: "Decision 1", template_id: "tmpl_decision" });
      const d2 = makeEntity({ id: "d2", short_id: "D002", name: "Decision 2", template_id: "tmpl_decision" });
      const t1 = makeEntity({ id: "t1", short_id: "T001", name: "Task 1", template_id: "tmpl_task" });

      const entityById = new Map<string, Entity>();
      entityById.set("d1", d1);
      entityById.set("d2", d2);
      entityById.set("t1", t1);

      const edges: Edge[] = [
        makeEdge({ source_id: "d1", target_id: "t1", template_id: "etmpl_constrains" }),
        makeEdge({ source_id: "t1", target_id: "d2", template_id: "etmpl_serves" }),
      ];

      const refs = buildRefsMap(edges, entityById);
      expect(refs.get("T001")).toEqual(["D001", "D002"]);
    });

    it("ignores edges between non-task/decision entities", () => {
      const t1 = makeEntity({ id: "t1", short_id: "T001", name: "Task 1", template_id: "tmpl_task" });
      const t2 = makeEntity({ id: "t2", short_id: "T002", name: "Task 2", template_id: "tmpl_task" });

      const entityById = new Map<string, Entity>();
      entityById.set("t1", t1);
      entityById.set("t2", t2);

      // task → task edge should not produce refs
      const edges: Edge[] = [
        makeEdge({ source_id: "t1", target_id: "t2", template_id: "etmpl_serves" }),
      ];

      const refs = buildRefsMap(edges, entityById);
      expect(refs.size).toBe(0);
    });
  });

  describe("generateDecisionsMd", () => {
    it("generates markdown with header", () => {
      const md = generateDecisionsMd([]);
      expect(md).toContain("# Decisions");
    });

    it("renders decisions with short_id, name, and rationale", () => {
      const d = makeEntity({
        id: "d1",
        short_id: "D001",
        name: "Use Postgres",
        template_id: "tmpl_decision",
        attributes: { rationale: "Best choice for relational data." },
      });

      const md = generateDecisionsMd([d]);
      expect(md).toContain("### D001 — Use Postgres");
      expect(md).toContain("**Rationale:** Best choice for relational data.");
    });

    it("handles decisions without rationale", () => {
      const d = makeEntity({
        id: "d1",
        short_id: "D001",
        name: "Use Postgres",
        template_id: "tmpl_decision",
        attributes: {},
      });

      const md = generateDecisionsMd([d]);
      expect(md).toContain("### D001 — Use Postgres");
      expect(md).not.toContain("**Rationale:**");
    });

    it("renders multiple decisions separated by ---", () => {
      const decisions = [
        makeEntity({ id: "d1", short_id: "D001", name: "Dec 1", template_id: "tmpl_decision", attributes: { rationale: "R1" } }),
        makeEntity({ id: "d2", short_id: "D002", name: "Dec 2", template_id: "tmpl_decision", attributes: { rationale: "R2" } }),
      ];

      const md = generateDecisionsMd(decisions);
      expect(md).toContain("### D001 — Dec 1");
      expect(md).toContain("### D002 — Dec 2");
      // Multiple --- separators
      expect(md.match(/---/g)!.length).toBeGreaterThanOrEqual(3);
    });
  });

  describe("generateTasksMd", () => {
    it("generates markdown with header", () => {
      const md = generateTasksMd([], new Map(), new Map());
      expect(md).toContain("# Tasks");
    });

    it("renders completed tasks with [x] checkbox", () => {
      const t = makeEntity({
        id: "t1",
        short_id: "T001",
        name: "Setup project",
        template_id: "tmpl_task",
        status: "completed",
        attributes: { phase: 0, phase_name: "Setup" },
      });

      const md = generateTasksMd([t], new Map(), new Map());
      expect(md).toContain("- [x] **T001** — Setup project");
    });

    it("renders pending tasks with [ ] checkbox", () => {
      const t = makeEntity({
        id: "t1",
        short_id: "T001",
        name: "Setup project",
        template_id: "tmpl_task",
        status: "pending",
        attributes: { phase: 0, phase_name: "Setup" },
      });

      const md = generateTasksMd([t], new Map(), new Map());
      expect(md).toContain("- [ ] **T001** — Setup project");
    });

    it("renders deps and refs", () => {
      const t = makeEntity({
        id: "t1",
        short_id: "T002",
        name: "Build API",
        template_id: "tmpl_task",
        attributes: { phase: 0, phase_name: "Setup" },
      });

      const depsMap = new Map([["T002", ["T001"]]]);
      const refsMap = new Map([["T002", ["D001", "D003"]]]);

      const md = generateTasksMd([t], depsMap, refsMap);
      expect(md).toContain("  - refs: D001, D003");
      expect(md).toContain("  - deps: T001");
    });

    it("renders instructions from attributes", () => {
      const t = makeEntity({
        id: "t1",
        short_id: "T001",
        name: "Setup",
        template_id: "tmpl_task",
        attributes: { instructions: "Run npm init", phase: 0, phase_name: "Setup" },
      });

      const md = generateTasksMd([t], new Map(), new Map());
      expect(md).toContain("  - Run npm init");
    });

    it("groups tasks by phase", () => {
      const tasks = [
        makeEntity({ id: "t1", short_id: "T001", name: "Setup", template_id: "tmpl_task", attributes: { phase: 0, phase_name: "Setup & Configuration" } }),
        makeEntity({ id: "t2", short_id: "T020", name: "Init Next.js", template_id: "tmpl_task", attributes: { phase: 2, phase_name: "Core Libraries" } }),
      ];

      const md = generateTasksMd(tasks, new Map(), new Map());
      expect(md).toContain("## Phase 0 — Setup & Configuration");
      expect(md).toContain("## Phase 2 — Core Libraries");
    });
  });

  describe("groupByPhase", () => {
    it("groups tasks by phase attribute", () => {
      const tasks = [
        makeEntity({ id: "t1", short_id: "T001", name: "A", template_id: "tmpl_task", attributes: { phase: 0, phase_name: "Setup" } }),
        makeEntity({ id: "t2", short_id: "T002", name: "B", template_id: "tmpl_task", attributes: { phase: 0, phase_name: "Setup" } }),
        makeEntity({ id: "t3", short_id: "T013", name: "C", template_id: "tmpl_task", attributes: { phase: 1, phase_name: "Seed Data" } }),
      ];

      const phases = groupByPhase(tasks);
      expect(phases).toHaveLength(2);
      expect(phases[0][0]).toBe("Phase 0 — Setup");
      expect(phases[0][1]).toHaveLength(2);
      expect(phases[1][0]).toBe("Phase 1 — Seed Data");
      expect(phases[1][1]).toHaveLength(1);
    });

    it("sorts phases by number", () => {
      const tasks = [
        makeEntity({ id: "t1", short_id: "T020", name: "A", template_id: "tmpl_task", attributes: { phase: 2, phase_name: "Core" } }),
        makeEntity({ id: "t2", short_id: "T001", name: "B", template_id: "tmpl_task", attributes: { phase: 0, phase_name: "Setup" } }),
      ];

      const phases = groupByPhase(tasks);
      expect(phases[0][0]).toBe("Phase 0 — Setup");
      expect(phases[1][0]).toBe("Phase 2 — Core");
    });

    it("handles tasks without phase attribute", () => {
      const tasks = [
        makeEntity({ id: "t1", short_id: "T999", name: "Orphan", template_id: "tmpl_task", attributes: {} }),
      ];

      const phases = groupByPhase(tasks);
      expect(phases).toHaveLength(1);
      expect(phases[0][0]).toBe("Uncategorized");
    });

    it("handles string phase numbers", () => {
      const tasks = [
        makeEntity({ id: "t1", short_id: "T001", name: "A", template_id: "tmpl_task", attributes: { phase: "3", phase_name: "Sync" } }),
      ];

      const phases = groupByPhase(tasks);
      expect(phases[0][0]).toBe("Phase 3 — Sync");
    });

    it("filters out empty phases", () => {
      const tasks = [
        makeEntity({ id: "t1", short_id: "T001", name: "A", template_id: "tmpl_task", attributes: { phase: 0, phase_name: "Setup" } }),
      ];

      const phases = groupByPhase(tasks);
      // Only 1 phase, not 7 empty ones
      expect(phases).toHaveLength(1);
    });

    it("returns empty array for no tasks", () => {
      const phases = groupByPhase([]);
      expect(phases).toHaveLength(0);
    });
  });
});
