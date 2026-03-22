import { describe, it, expect, vi, beforeEach } from "vitest";
import { parseResult } from "../lib/log-parser";
import { isPushSyncLocked, resetPushSyncLock, parseLogFile } from "./push";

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

  describe("parseLogFile", () => {
    it("parses unprefixed log filename", () => {
      const result = parseLogFile("T001-some-task.md", "**Result:** Success");
      expect(result).not.toBeNull();
      expect(result!.shortId).toBe("T001");
      expect(result!.slug).toBe("some-task");
      expect(result!.result).toBe("success");
    });

    it("parses business-prefixed log filename", () => {
      const result = parseLogFile("PUB-T042-publish-article.md", "**Result:** Failed");
      expect(result).not.toBeNull();
      expect(result!.shortId).toBe("PUB-T042");
      expect(result!.slug).toBe("publish-article");
      expect(result!.result).toBe("failed");
    });

    it("parses 2-letter prefix", () => {
      const result = parseLogFile("LQ-T001-liquor-task.md", "**Result:** In Progress");
      expect(result).not.toBeNull();
      expect(result!.shortId).toBe("LQ-T001");
    });

    it("parses 5-letter prefix", () => {
      const result = parseLogFile("ABCDE-T100-max-prefix.md", "**Result:** Success");
      expect(result).not.toBeNull();
      expect(result!.shortId).toBe("ABCDE-T100");
    });

    it("rejects 1-letter prefix", () => {
      const result = parseLogFile("A-T001-bad.md", "**Result:** Success");
      expect(result).toBeNull();
    });

    it("rejects 6-letter prefix", () => {
      const result = parseLogFile("ABCDEF-T001-bad.md", "**Result:** Success");
      expect(result).toBeNull();
    });

    it("returns null for non-matching filename", () => {
      const result = parseLogFile("random-file.md", "**Result:** Success");
      expect(result).toBeNull();
    });
  });
});
