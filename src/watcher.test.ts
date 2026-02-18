import { describe, it, expect, afterAll, beforeEach, afterEach } from "vitest";
import { getWorktreeStatus, parseLogResult, parseConflictedFiles, isAutoResolveEnabled, hasConflictMarkers } from "./watcher";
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

      return wtPath;
    }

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
      expect(status.result).toBe("in_progress");
    });

    it("sets correct branch name", () => {
      const wtPath = createTempWorktree("T095", "**Result:** Success");
      const status = getWorktreeStatus(wtPath, "t095");
      expect(status.branch).toBe("task/t095");
    });
  });

  describe("parseConflictedFiles", () => {
    it("parses UU (both modified) conflicts", () => {
      const status = "UU src/watcher.ts\nM  src/loop.ts\n";
      expect(parseConflictedFiles(status)).toEqual(["src/watcher.ts"]);
    });

    it("parses AA (both added) conflicts", () => {
      const status = "AA src/new-file.ts\n";
      expect(parseConflictedFiles(status)).toEqual(["src/new-file.ts"]);
    });

    it("parses DD (both deleted) conflicts", () => {
      const status = "DD src/removed.ts\n";
      expect(parseConflictedFiles(status)).toEqual(["src/removed.ts"]);
    });

    it("parses DU and UD conflicts", () => {
      const status = "DU src/a.ts\nUD src/b.ts\n";
      expect(parseConflictedFiles(status)).toEqual(["src/a.ts", "src/b.ts"]);
    });

    it("parses multiple conflicted files", () => {
      const status = [
        "UU src/watcher.ts",
        "UU src/loop.ts",
        "AA .logs/T048-test.md",
        "M  src/lib/paths.ts",
        " M src/unrelated.ts",
      ].join("\n");
      expect(parseConflictedFiles(status)).toEqual([
        "src/watcher.ts",
        "src/loop.ts",
        ".logs/T048-test.md",
      ]);
    });

    it("returns empty for clean status", () => {
      expect(parseConflictedFiles("")).toEqual([]);
      expect(parseConflictedFiles("M  src/foo.ts\n")).toEqual([]);
    });

    it("handles files with spaces in path", () => {
      const status = "UU src/my file.ts\n";
      expect(parseConflictedFiles(status)).toEqual(["src/my file.ts"]);
    });
  });

  describe("isAutoResolveEnabled", () => {
    const originalEnv = process.env.WATCHER_AUTO_RESOLVE;

    afterEach(() => {
      if (originalEnv === undefined) {
        delete process.env.WATCHER_AUTO_RESOLVE;
      } else {
        process.env.WATCHER_AUTO_RESOLVE = originalEnv;
      }
    });

    it("defaults to true when env var is not set", () => {
      delete process.env.WATCHER_AUTO_RESOLVE;
      expect(isAutoResolveEnabled()).toBe(true);
    });

    it("defaults to true when env var is empty", () => {
      process.env.WATCHER_AUTO_RESOLVE = "";
      expect(isAutoResolveEnabled()).toBe(true);
    });

    it("returns false when set to 'false'", () => {
      process.env.WATCHER_AUTO_RESOLVE = "false";
      expect(isAutoResolveEnabled()).toBe(false);
    });

    it("returns false when set to 'FALSE'", () => {
      process.env.WATCHER_AUTO_RESOLVE = "FALSE";
      expect(isAutoResolveEnabled()).toBe(false);
    });

    it("returns false when set to '0'", () => {
      process.env.WATCHER_AUTO_RESOLVE = "0";
      expect(isAutoResolveEnabled()).toBe(false);
    });

    it("returns true when set to 'true'", () => {
      process.env.WATCHER_AUTO_RESOLVE = "true";
      expect(isAutoResolveEnabled()).toBe(true);
    });

    it("returns true when set to '1'", () => {
      process.env.WATCHER_AUTO_RESOLVE = "1";
      expect(isAutoResolveEnabled()).toBe(true);
    });
  });

  describe("hasConflictMarkers", () => {
    const tmpBase = resolve(tmpdir(), "conflict-markers-test-" + Date.now());

    beforeEach(() => {
      mkdirSync(tmpBase, { recursive: true });
    });

    afterAll(() => {
      if (existsSync(tmpBase)) {
        rmSync(tmpBase, { recursive: true, force: true });
      }
    });

    it("returns true when file contains conflict markers", () => {
      writeFileSync(
        resolve(tmpBase, "conflict.ts"),
        "line1\n<<<<<<< HEAD\nours\n=======\ntheirs\n>>>>>>> branch\nline2\n"
      );
      expect(hasConflictMarkers(tmpBase, ["conflict.ts"])).toBe(true);
    });

    it("returns false when file has no conflict markers", () => {
      writeFileSync(resolve(tmpBase, "clean.ts"), "const x = 1;\n");
      expect(hasConflictMarkers(tmpBase, ["clean.ts"])).toBe(false);
    });

    it("returns false for empty file list", () => {
      expect(hasConflictMarkers(tmpBase, [])).toBe(false);
    });

    it("skips files that do not exist", () => {
      expect(hasConflictMarkers(tmpBase, ["nonexistent.ts"])).toBe(false);
    });

    it("returns true if any file has markers", () => {
      writeFileSync(resolve(tmpBase, "ok.ts"), "clean file\n");
      writeFileSync(
        resolve(tmpBase, "bad.ts"),
        "<<<<<<< HEAD\nconflict\n=======\n>>>>>>> branch\n"
      );
      expect(hasConflictMarkers(tmpBase, ["ok.ts", "bad.ts"])).toBe(true);
    });
  });
});
