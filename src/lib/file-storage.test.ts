import { describe, it, expect } from "vitest";
import { isLargePayload } from "./file-storage";

describe("file-storage", () => {
  it("detects small payloads as inline", () => {
    expect(isLargePayload({ name: "test" })).toBe(false);
  });

  it("detects large payloads", () => {
    const largeData = { content: "x".repeat(60000) };
    expect(isLargePayload(largeData)).toBe(true);
  });

  it("handles empty data", () => {
    expect(isLargePayload(null)).toBe(false);
    expect(isLargePayload({})).toBe(false);
  });
});
