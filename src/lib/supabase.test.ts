import { describe, it, expect, vi, beforeEach } from "vitest";

// Track all .eq() and .neq() calls to verify company_id scoping
let eqCalls: Array<[string, string]> = [];
let neqCalls: Array<[string, string]> = [];

// Mock entity for return values
const mockEntity = {
  id: "ent-1",
  company_id: "comp-1",
  template_id: "tmpl-1",
  name: "Test Entity",
  short_id: "T001",
  status: "pending",
  attributes: {},
  input_data: {},
  output_data: {},
  hypothesis: null,
  prediction: null,
  result: null,
  delta: null,
  decision: null,
  adjusted_variable: null,
  guardrail_metrics: null,
  assignee_type: null,
  assignee_id: null,
  version: 1,
  parent_id: null,
  stock_observations: null,
  created_at: 0,
  updated_at: 0,
  created_by: null,
  embedding: null,
};

const mockEdge = {
  id: "edge-1",
  company_id: "comp-1",
  template_id: "etmpl-1",
  source_id: "ent-1",
  target_id: "ent-2",
  attributes: {},
  status: "active",
  sort_order: 0,
  created_at: 0,
  updated_at: 0,
};

const mockTemplate = {
  id: "tmpl-1",
  company_id: "comp-1",
  name: "Task",
  slug: "task",
  description: null,
  attribute_schema: {},
  input_schema: {},
  output_schema: {},
  lifecycle_states: [],
  icon: null,
  color: null,
  config: {},
  requires_prediction: false,
  has_guardrails: false,
  created_at: 0,
  updated_at: 0,
};

const mockEdgeTemplate = {
  id: "etmpl-1",
  company_id: "comp-1",
  name: "Contains",
  slug: "contains",
  description: null,
  source_template_ids: [],
  target_template_ids: [],
  attribute_schema: {},
  edge_behavior: "static",
  trigger_config: null,
  max_outgoing: null,
  max_incoming: null,
  config: {},
  created_at: 0,
  updated_at: 0,
};

// Build a chainable query mock that tracks eq/neq calls
function createQueryChain(result: { data: unknown; error: null }) {
  const chain: Record<string, unknown> = {};
  const self = () => chain;

  chain.select = vi.fn().mockReturnValue(chain);
  chain.insert = vi.fn().mockReturnValue(chain);
  chain.update = vi.fn().mockReturnValue(chain);
  chain.delete = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockImplementation((col: string, val: string) => {
    eqCalls.push([col, val]);
    return chain;
  });
  chain.neq = vi.fn().mockImplementation((col: string, val: string) => {
    neqCalls.push([col, val]);
    return chain;
  });
  chain.in = vi.fn().mockReturnValue(chain);
  chain.order = vi.fn().mockReturnValue(chain);
  chain.range = vi.fn().mockReturnValue(chain);
  chain.limit = vi.fn().mockReturnValue(chain);
  chain.single = vi.fn().mockResolvedValue(result);
  // For queries without .single(), make chain itself thenable
  chain.then = vi.fn().mockImplementation((resolve: (v: unknown) => void) => {
    resolve(result);
  });

  return chain;
}

// Mock getConfig
vi.mock("./config", () => ({
  getConfig: () => ({
    company_id: "comp-1",
    supabase: {
      url: "https://test.supabase.co",
      secret_key: "test-secret",
      publishable_key: "test-pub",
    },
  }),
}));

// Mock ulid
vi.mock("./ulid", () => ({
  generateId: () => "generated-id",
}));

// We need fine-grained per-test control over query chains
let entityChain: ReturnType<typeof createQueryChain>;
let edgeChain: ReturnType<typeof createQueryChain>;
let entityTemplateChain: ReturnType<typeof createQueryChain>;
let edgeTemplateChain: ReturnType<typeof createQueryChain>;

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: (table: string) => {
      switch (table) {
        case "entities":
          return entityChain;
        case "edges":
          return edgeChain;
        case "entity_templates":
          return entityTemplateChain;
        case "edge_templates":
          return edgeTemplateChain;
        default:
          return createQueryChain({ data: null, error: null });
      }
    },
  }),
}));

// Import after mocks
import {
  getEntity,
  updateEntity,
  deleteEntity,
  getEdgesForEntity,
  deleteEdge,
  getEntityTemplate,
  getEdgeTemplate,
  listEntityTemplates,
  listEdgeTemplates,
  listAllEdges,
  claimTask,
  resetClientCache,
} from "./supabase";

describe("supabase company_id scoping", () => {
  beforeEach(() => {
    eqCalls = [];
    neqCalls = [];
    entityChain = createQueryChain({ data: mockEntity, error: null });
    edgeChain = createQueryChain({ data: mockEdge, error: null });
    entityTemplateChain = createQueryChain({ data: mockTemplate, error: null });
    edgeTemplateChain = createQueryChain({
      data: mockEdgeTemplate,
      error: null,
    });
    resetClientCache();
  });

  describe("getEntity", () => {
    it("includes company_id in query", async () => {
      await getEntity("ent-1");
      expect(eqCalls).toContainEqual(["id", "ent-1"]);
      expect(eqCalls).toContainEqual(["company_id", "comp-1"]);
    });
  });

  describe("updateEntity", () => {
    it("includes company_id in query", async () => {
      await updateEntity("ent-1", { name: "Updated" });
      expect(eqCalls).toContainEqual(["id", "ent-1"]);
      expect(eqCalls).toContainEqual(["company_id", "comp-1"]);
    });

    it("adds neq guard when updating status", async () => {
      await updateEntity("ent-1", { status: "completed" });
      expect(neqCalls).toContainEqual(["status", "completed"]);
    });

    it("does not add neq guard when not updating status", async () => {
      await updateEntity("ent-1", { name: "Updated" });
      expect(neqCalls).toHaveLength(0);
    });

    it("returns existing entity when status already matches (PGRST116)", async () => {
      // The chain's .single() returns PGRST116 first (update found no rows to change),
      // then returns the entity on the second call (getEntity fallback)
      const chain = createQueryChain({ data: null, error: null });
      (chain.single as ReturnType<typeof vi.fn>)
        .mockResolvedValueOnce({
          data: null,
          error: { code: "PGRST116", message: "No rows" },
        })
        .mockResolvedValueOnce({
          data: mockEntity,
          error: null,
        });
      entityChain = chain;
      resetClientCache();

      const result = await updateEntity("ent-1", { status: "completed" });
      expect(result).toEqual(mockEntity);
    });
  });

  describe("deleteEntity", () => {
    it("includes company_id in query", async () => {
      await deleteEntity("ent-1");
      expect(eqCalls).toContainEqual(["id", "ent-1"]);
      expect(eqCalls).toContainEqual(["company_id", "comp-1"]);
    });
  });

  describe("deleteEdge", () => {
    it("includes company_id in query", async () => {
      await deleteEdge("edge-1");
      expect(eqCalls).toContainEqual(["id", "edge-1"]);
      expect(eqCalls).toContainEqual(["company_id", "comp-1"]);
    });
  });

  describe("getEdgesForEntity", () => {
    it("includes company_id for source direction", async () => {
      // Make chain thenable for non-single queries
      (edgeChain as Record<string, unknown>).then = vi
        .fn()
        .mockImplementation((resolve: (v: unknown) => void) => {
          resolve({ data: [mockEdge], error: null });
        });
      await getEdgesForEntity("ent-1", "source");
      expect(eqCalls).toContainEqual(["source_id", "ent-1"]);
      expect(eqCalls).toContainEqual(["company_id", "comp-1"]);
    });

    it("includes company_id for target direction", async () => {
      (edgeChain as Record<string, unknown>).then = vi
        .fn()
        .mockImplementation((resolve: (v: unknown) => void) => {
          resolve({ data: [mockEdge], error: null });
        });
      await getEdgesForEntity("ent-1", "target");
      expect(eqCalls).toContainEqual(["target_id", "ent-1"]);
      expect(eqCalls).toContainEqual(["company_id", "comp-1"]);
    });

    it("includes company_id for both directions", async () => {
      (edgeChain as Record<string, unknown>).then = vi
        .fn()
        .mockImplementation((resolve: (v: unknown) => void) => {
          resolve({ data: [mockEdge], error: null });
        });
      await getEdgesForEntity("ent-1", "both");
      // Should have company_id for both source and target queries
      const companyIdCalls = eqCalls.filter(
        ([col]) => col === "company_id"
      );
      expect(companyIdCalls.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe("getEntityTemplate", () => {
    it("includes company_id in query", async () => {
      await getEntityTemplate("tmpl-1");
      expect(eqCalls).toContainEqual(["id", "tmpl-1"]);
      expect(eqCalls).toContainEqual(["company_id", "comp-1"]);
    });
  });

  describe("getEdgeTemplate", () => {
    it("includes company_id in query", async () => {
      await getEdgeTemplate("etmpl-1");
      expect(eqCalls).toContainEqual(["id", "etmpl-1"]);
      expect(eqCalls).toContainEqual(["company_id", "comp-1"]);
    });
  });

  describe("listEntityTemplates", () => {
    it("includes company_id in query", async () => {
      (entityTemplateChain as Record<string, unknown>).then = vi
        .fn()
        .mockImplementation((resolve: (v: unknown) => void) => {
          resolve({ data: [mockTemplate], error: null });
        });
      await listEntityTemplates();
      expect(eqCalls).toContainEqual(["company_id", "comp-1"]);
    });
  });

  describe("listEdgeTemplates", () => {
    it("includes company_id in query", async () => {
      (edgeTemplateChain as Record<string, unknown>).then = vi
        .fn()
        .mockImplementation((resolve: (v: unknown) => void) => {
          resolve({ data: [mockEdgeTemplate], error: null });
        });
      await listEdgeTemplates();
      expect(eqCalls).toContainEqual(["company_id", "comp-1"]);
    });
  });

  describe("listAllEdges", () => {
    it("includes company_id in query", async () => {
      (edgeChain as Record<string, unknown>).then = vi
        .fn()
        .mockImplementation((resolve: (v: unknown) => void) => {
          resolve({ data: [mockEdge], error: null });
        });
      await listAllEdges();
      expect(eqCalls).toContainEqual(["company_id", "comp-1"]);
    });
  });

  describe("claimTask", () => {
    it("includes company_id in query", async () => {
      // Mock .select() to return data array (not .single())
      (entityChain.select as ReturnType<typeof vi.fn>).mockResolvedValue({
        data: [mockEntity],
        error: null,
      });
      await claimTask("ent-1");
      expect(eqCalls).toContainEqual(["id", "ent-1"]);
      expect(eqCalls).toContainEqual(["company_id", "comp-1"]);
    });

    it("uses .in() filter for optimistic locking", async () => {
      (entityChain.select as ReturnType<typeof vi.fn>).mockResolvedValue({
        data: [mockEntity],
        error: null,
      });
      await claimTask("ent-1");
      expect(entityChain.in).toHaveBeenCalledWith("status", [
        "pending",
        "failed",
      ]);
    });

    it("returns claimed=true when update affects rows", async () => {
      (entityChain.select as ReturnType<typeof vi.fn>).mockResolvedValue({
        data: [mockEntity],
        error: null,
      });
      const result = await claimTask("ent-1");
      expect(result.claimed).toBe(true);
    });

    it("returns claimed=false when no rows affected", async () => {
      (entityChain.select as ReturnType<typeof vi.fn>).mockResolvedValue({
        data: [],
        error: null,
      });
      const result = await claimTask("ent-1");
      expect(result.claimed).toBe(false);
    });

    it("throws on supabase error", async () => {
      (entityChain.select as ReturnType<typeof vi.fn>).mockResolvedValue({
        data: null,
        error: { message: "DB error" },
      });
      await expect(claimTask("ent-1")).rejects.toThrow("claimTask failed");
    });
  });
});
