import { describe, it, expect } from "vitest";
import { generateId } from "./ulid";

describe("ulid", () => {
  it("generates a 26-character string", () => {
    const id = generateId();
    expect(id).toHaveLength(26);
  });

  it("generates unique IDs", () => {
    const ids = new Set(Array.from({ length: 100 }, () => generateId()));
    expect(ids.size).toBe(100);
  });

  it("generates IDs with valid Crockford base32 characters", () => {
    const id = generateId();
    expect(id).toMatch(/^[0123456789ABCDEFGHJKMNPQRSTVWXYZ]{26}$/);
  });
});
