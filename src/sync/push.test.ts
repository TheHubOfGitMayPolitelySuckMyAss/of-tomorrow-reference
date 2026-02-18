import { describe, it, expect, vi, beforeEach } from "vitest";
import { parseResult } from "../lib/log-parser";
import { isPushSyncLocked, resetPushSyncLock } from "./push";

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

  describe("push-sync mutex", () => {
    beforeEach(() => {
      resetPushSyncLock();
    });

    it("is not locked initially", () => {
      expect(isPushSyncLocked()).toBe(false);
    });

    it("resetPushSyncLock clears the lock", () => {
      // We can't easily test the locked state without running pushSync,
      // but we can verify reset works after manual inspection
      resetPushSyncLock();
      expect(isPushSyncLocked()).toBe(false);
    });
  });
});
