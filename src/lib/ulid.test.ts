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

  it("generates time-sortable IDs", () => {
    const id1 = generateId();
    const id2 = generateId();
    expect(id2 >= id1).toBe(true);
  });
});
