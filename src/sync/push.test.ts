import { describe, it, expect } from "vitest";
import { parseResult } from "./push";

describe("push-sync", () => {
  describe("parseResult", () => {
    it("detects success", () => {
      expect(parseResult("**Result:** Success")).toBe("success");
      expect(parseResult("**Result:** Success\n")).toBe("success");
    });

    it("detects failure", () => {
      expect(parseResult("**Result:** Failed — something broke")).toBe("failed");
    });

    it("detects in progress", () => {
      expect(parseResult("**Result:** In Progress")).toBe("in_progress");
    });

    it("returns unknown for missing result", () => {
      expect(parseResult("No result here")).toBe("unknown");
    });

    it("uses last result when multiple attempts exist", () => {
      const content = `## Attempt 1
**Result:** Failed

## Attempt 2
**Result:** Success`;
      expect(parseResult(content)).toBe("success");
    });
  });
});
