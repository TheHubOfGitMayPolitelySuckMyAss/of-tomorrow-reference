import { describe, it, expect } from "vitest";
import { validateAttributes, validateSchemaTypes } from "./schema-validator";

describe("schema-validator", () => {
  const taskSchema = {
    type: "object",
    properties: {
      instructions: { type: "string" },
      priority: { type: "string", enum: ["critical", "high", "medium", "low"] },
      estimated_effort: { type: "string" },
    },
  };

  it("validates valid data against schema", () => {
    const result = validateAttributes(taskSchema, {
      instructions: "Build the thing",
      priority: "high",
    });
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("rejects invalid enum values", () => {
    const result = validateAttributes(taskSchema, {
      instructions: "Build the thing",
      priority: "urgent", // not in enum
    });
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it("validates empty schema as always valid", () => {
    const result = validateAttributes({}, { anything: "goes" });
    expect(result.valid).toBe(true);
  });

  it("validates custom primitive types (date, url)", () => {
    const schema = {
      type: "object",
      properties: {
        website: { type: "url" },
        founded: { type: "date" },
      },
    };
    const result = validateAttributes(schema, {
      website: "https://example.com",
      founded: "2024-01-01",
    });
    expect(result.valid).toBe(true);
  });

  it("validates nested object schemas", () => {
    const schema = {
      type: "object",
      properties: {
        config: {
          type: "object",
          properties: {
            enabled: { type: "boolean" },
            count: { type: "number" },
          },
        },
      },
    };
    const result = validateAttributes(schema, {
      config: { enabled: true, count: 5 },
    });
    expect(result.valid).toBe(true);
  });

  it("validates array schemas", () => {
    const schema = {
      type: "object",
      properties: {
        tags: { type: "array", items: { type: "string" } },
      },
    };
    const result = validateAttributes(schema, { tags: ["a", "b"] });
    expect(result.valid).toBe(true);
  });

  describe("validateSchemaTypes", () => {
    it("accepts schemas with valid primitive types", () => {
      const schema = {
        type: "object",
        properties: {
          name: { type: "string" },
          website: { type: "url" },
          logo: { type: "image" },
        },
      };
      expect(validateSchemaTypes(schema)).toHaveLength(0);
    });

    it("detects invalid leaf types", () => {
      const schema = {
        type: "object",
        properties: {
          data: { type: "blob" }, // not a valid primitive
        },
      };
      const invalid = validateSchemaTypes(schema);
      expect(invalid).toHaveLength(1);
      expect(invalid[0]).toContain("blob");
    });
  });
});
