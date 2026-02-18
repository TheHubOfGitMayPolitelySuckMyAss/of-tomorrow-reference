import { describe, it, expect } from "vitest";
import { getWorktreeStatus, parseLogResult } from "./watcher";
import { mkdirSync, writeFileSync, rmSync, existsSync } from "fs";
import { resolve } from "path";
import { tmpdir } from "os";

describe("watcher", () => {
  describe("parseLogResult", () => {
    it("detects success", () => {
      const content = `# T032 — Test\n\n## Attempt 1\n**Approach:** Test\n**Result:** Success`;
      expect(parseLogResult(content)).toBe("success");
    });

    it("detects failure", () => {
      const content = `# T032 — Test\n\n## Attempt 1\n**Approach:** Test\n**Result:** Failed — something broke`;
      expect(parseLogResult(content)).toBe("failed");
    });

    it("detects in progress", () => {
      const content = `# T032 — Test\n\n## Attempt 1\n**Approach:** Test\n**Result:** In Progress`;
      expect(parseLogResult(content)).toBe("in_progress");
    });

    it("returns unknown for no result line", () => {
      const content = `# T032 — Test\n\nNo result here`;
      expect(parseLogResult(content)).toBe("unknown");
    });

    it("uses the last result in multi-attempt logs", () => {
      const content = [
        "# T032 — Test",
        "",
        "## Attempt 1",
        "**Approach:** First try",
        "**Result:** Failed — broke",
        "",
        "## Attempt 2",
        "**Approach:** Second try",
        "**Result:** Success",
      ].join("\n");
      expect(parseLogResult(content)).toBe("success");
    });

    it("handles case-insensitive matching", () => {
      const content = `**Result:** SUCCESS — all tests pass`;
      expect(parseLogResult(content)).toBe("success");
    });
  });

  describe("getWorktreeStatus", () => {
    const tmpBase = resolve(tmpdir(), "watcher-test-" + Date.now());

    function createTempWorktree(taskId: string, logContent?: string): string {
      const wtPath = resolve(tmpBase, taskId.toLowerCase());
      mkdirSync(wtPath, { recursive: true });

      if (logContent) {
        const logsPath = resolve(wtPath, ".logs");
        mkdirSync(logsPath, { recursive: true });
        writeFileSync(resolve(logsPath, `${taskId}-test.md`), logContent);
      }

      // Initialize as a git repo so git commands work
      return wtPath;
    }

    // Clean up after all tests
    afterAll(() => {
      if (existsSync(tmpBase)) {
        rmSync(tmpBase, { recursive: true, force: true });
      }
    });

    it("detects success from log file", () => {
      const wtPath = createTempWorktree("T099", "**Result:** Success");
      const status = getWorktreeStatus(wtPath, "t099");
      expect(status.taskId).toBe("T099");
      expect(status.result).toBe("success");
      expect(status.logFile).toBe("T099-test.md");
    });

    it("detects failed from log file", () => {
      const wtPath = createTempWorktree("T098", "**Result:** Failed — error");
      const status = getWorktreeStatus(wtPath, "t098");
      expect(status.result).toBe("failed");
    });

    it("returns in_progress when no log file exists", () => {
      const wtPath = createTempWorktree("T097");
      const status = getWorktreeStatus(wtPath, "t097");
      expect(status.result).toBe("in_progress");
      expect(status.logFile).toBeNull();
    });

    it("returns in_progress when log has no result yet", () => {
      const wtPath = createTempWorktree("T096", "# T096 — Test\n\nStarting...");
      const status = getWorktreeStatus(wtPath, "t096");
      // unknown from parse → mapped to in_progress
      expect(status.result).toBe("in_progress");
    });

    it("sets correct branch name", () => {
      const wtPath = createTempWorktree("T095", "**Result:** Success");
      const status = getWorktreeStatus(wtPath, "t095");
      expect(status.branch).toBe("task/t095");
    });
  });
});
