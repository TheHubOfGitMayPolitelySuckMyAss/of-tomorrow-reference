import { describe, it, expect } from "vitest";
import { parseResult } from "./log-parser";

describe("log-parser", () => {
  describe("parseResult", () => {
    it("detects success", () => {
      expect(parseResult("**Result:** Success")).toBe("success");
      expect(parseResult("**Result:** Success\n")).toBe("success");
    });

    it("detects success case-insensitively", () => {
      expect(parseResult("**Result:** SUCCESS — all tests pass")).toBe("success");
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

    it("returns unknown for empty string", () => {
      expect(parseResult("")).toBe("unknown");
    });

    it("uses last result when multiple attempts exist", () => {
      const content = `## Attempt 1
**Result:** Failed

## Attempt 2
**Result:** Success`;
      expect(parseResult(content)).toBe("success");
    });

    it("uses last result even if earlier was success", () => {
      const content = `## Attempt 1
**Result:** Success

## Attempt 2
**Result:** Failed — regression`;
      expect(parseResult(content)).toBe("failed");
    });

    // D067: flexible format variants
    it("detects result with colon outside bold", () => {
      expect(parseResult("**Result**: Success")).toBe("success");
    });

    it("detects result with no space after colon", () => {
      expect(parseResult("**Result:**Success")).toBe("success");
    });

    it("detects result with no colon", () => {
      expect(parseResult("**Result** Success")).toBe("success");
    });

    it("ignores **Result:** appearing mid-line in prose", () => {
      const content = `## Attempt 1
**Result:** Success

**Changes:**
1. Replaced rigid **Result:** regex with a flexible helper.
2. Added **Result:** <value> normalization.`;
      expect(parseResult(content)).toBe("success");
    });
  });
});
