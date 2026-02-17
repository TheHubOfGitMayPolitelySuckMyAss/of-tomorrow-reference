import { describe, it, expect } from "vitest";
import { canTransitionStatusSync, canModifyPrediction } from "./prediction-guard";
import type { Entity, EntityTemplate } from "./supabase";

const experimentTemplate: EntityTemplate = {
  id: "tmpl_experiment",
  company_id: "test",
  name: "Experiment",
  slug: "experiment",
  description: null,
  attribute_schema: {},
  input_schema: {},
  output_schema: {},
  lifecycle_states: [
    { name: "draft", is_executing: false, is_terminal: false },
    { name: "predicting", is_executing: false, is_terminal: false },
    { name: "executing", is_executing: true, is_terminal: false },
    { name: "decided", is_executing: false, is_terminal: true },
  ],
  icon: null,
  color: null,
  config: {},
  requires_prediction: true,
  has_guardrails: true,
  created_at: 0,
  updated_at: 0,
};

const taskTemplate: EntityTemplate = {
  ...experimentTemplate,
  id: "tmpl_task",
  name: "Task",
  slug: "task",
  requires_prediction: false,
  has_guardrails: false,
  lifecycle_states: [
    { name: "pending", is_executing: false },
    { name: "in_progress", is_executing: true },
    { name: "completed", is_executing: false, is_terminal: true },
  ],
};

function makeEntity(overrides: Partial<Entity> = {}): Entity {
  return {
    id: "test-entity",
    company_id: "test",
    template_id: "tmpl_experiment",
    name: "Test",
    short_id: null,
    status: "draft",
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
    ...overrides,
  };
}

describe("prediction-guard", () => {
  it("blocks executing state without prediction", () => {
    const entity = makeEntity({ prediction: null });
    const result = canTransitionStatusSync(entity, "executing", experimentTemplate);
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("prediction");
  });

  it("allows executing state with prediction", () => {
    const entity = makeEntity({ prediction: { metric: 100 } });
    const result = canTransitionStatusSync(entity, "executing", experimentTemplate);
    expect(result.allowed).toBe(true);
  });

  it("allows non-executing states without prediction", () => {
    const entity = makeEntity({ prediction: null });
    const result = canTransitionStatusSync(entity, "predicting", experimentTemplate);
    expect(result.allowed).toBe(true);
  });

  it("allows any transition for non-prediction templates", () => {
    const entity = makeEntity({ template_id: "tmpl_task", prediction: null });
    const result = canTransitionStatusSync(entity, "in_progress", taskTemplate);
    expect(result.allowed).toBe(true);
  });

  it("rejects unknown status", () => {
    const entity = makeEntity();
    const result = canTransitionStatusSync(entity, "nonexistent", experimentTemplate);
    expect(result.allowed).toBe(false);
  });

  describe("canModifyPrediction", () => {
    it("allows setting prediction when null", () => {
      const entity = makeEntity({ prediction: null });
      expect(canModifyPrediction(entity).allowed).toBe(true);
    });

    it("blocks modifying existing prediction", () => {
      const entity = makeEntity({ prediction: { metric: 100 } });
      expect(canModifyPrediction(entity).allowed).toBe(false);
      expect(canModifyPrediction(entity).reason).toContain("immutable");
    });
  });
});
