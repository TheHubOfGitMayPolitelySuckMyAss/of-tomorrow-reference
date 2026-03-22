import { describe, it, expect, afterAll, beforeEach, afterEach } from "vitest";
import {
  getWorktreeStatus,
  parseLogResult,
  parseConflictedFiles,
  isAutoResolveEnabled,
  hasConflictMarkers,
  parseWorktreeList,
  snapshotSourceMtimes,
  detectStaleSourceFiles,
  printStaleCodeWarning,
  WATCHED_SOURCE_FILES,
  WORKTREE_SYMLINK_EXCLUDES,
} from "./watcher";
import { mkdirSync, writeFileSync, rmSync, existsSync, readFileSync } from "fs";
import { resolve } from "path";
import { tmpdir } from "os";
import { execSync } from "child_process";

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
        const logsPath = resolve(wtPath, ".build-history");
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
      const status = getWorktreeStatus(wtPath, "T099", "task/t099");
      expect(status.taskId).toBe("T099");
      expect(status.result).toBe("success");
      expect(status.logFile).toBe("T099-test.md");
    });

    it("detects failed from log file", () => {
      const wtPath = createTempWorktree("T098", "**Result:** Failed — error");
      const status = getWorktreeStatus(wtPath, "T098", "task/t098");
      expect(status.result).toBe("failed");
    });

    it("returns in_progress when no log file exists", () => {
      const wtPath = createTempWorktree("T097");
      const status = getWorktreeStatus(wtPath, "T097", "task/t097");
      expect(status.result).toBe("in_progress");
      expect(status.logFile).toBeNull();
    });

    it("returns in_progress when log has no result yet", () => {
      const wtPath = createTempWorktree("T096", "# T096 — Test\n\nStarting...");
      const status = getWorktreeStatus(wtPath, "T096", "task/t096");
      expect(status.result).toBe("in_progress");
    });

    it("sets correct branch name from parameter", () => {
      const wtPath = createTempWorktree("T095", "**Result:** Success");
      const status = getWorktreeStatus(wtPath, "T095", "task/t095");
      expect(status.branch).toBe("task/t095");
    });

    it("detects success for prefixed task ID", () => {
      const wtPath = createTempWorktree("PUB-T001", "**Result:** Success");
      const status = getWorktreeStatus(wtPath, "pub-t001", "task/pub-t001");
      expect(status.taskId).toBe("PUB-T001");
      expect(status.result).toBe("success");
      expect(status.logFile).toBe("PUB-T001-test.md");
    });

    it("returns in_progress for prefixed task with no log", () => {
      const wtPath = createTempWorktree("LQ-D003");
      const status = getWorktreeStatus(wtPath, "lq-d003", "task/lq-d003");
      expect(status.taskId).toBe("LQ-D003");
      expect(status.result).toBe("in_progress");
      expect(status.branch).toBe("task/lq-d003");
    });
  });

  describe("parseWorktreeList", () => {
    it("parses task worktrees from porcelain output", () => {
      const output = [
        "worktree /Users/dev/project",
        "HEAD abc123",
        "branch refs/heads/main",
        "",
        "worktree /Users/dev/project/worktrees/t053",
        "HEAD def456",
        "branch refs/heads/task/t053",
        "",
        "worktree /Users/dev/project/worktrees/t054",
        "HEAD ghi789",
        "branch refs/heads/task/t054",
        "",
      ].join("\n");

      const result = parseWorktreeList(output);
      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        path: "/Users/dev/project/worktrees/t053",
        branch: "task/t053",
        shortId: "T053",
      });
      expect(result[1]).toEqual({
        path: "/Users/dev/project/worktrees/t054",
        branch: "task/t054",
        shortId: "T054",
      });
    });

    it("excludes main worktree", () => {
      const output = [
        "worktree /Users/dev/project",
        "HEAD abc123",
        "branch refs/heads/main",
        "",
      ].join("\n");

      const result = parseWorktreeList(output);
      expect(result).toHaveLength(0);
    });

    it("excludes worktrees with non-task branches", () => {
      const output = [
        "worktree /Users/dev/project/worktrees/feature",
        "HEAD abc123",
        "branch refs/heads/feature/something",
        "",
      ].join("\n");

      const result = parseWorktreeList(output);
      expect(result).toHaveLength(0);
    });

    it("handles empty output", () => {
      expect(parseWorktreeList("")).toHaveLength(0);
    });

    it("handles bare worktrees (no branch line)", () => {
      const output = [
        "worktree /Users/dev/project/worktrees/detached",
        "HEAD abc123",
        "detached",
        "",
      ].join("\n");

      const result = parseWorktreeList(output);
      expect(result).toHaveLength(0);
    });

    it("uppercases shortId from branch name", () => {
      const output = [
        "worktree /path/to/wt",
        "HEAD abc123",
        "branch refs/heads/task/t042",
        "",
      ].join("\n");

      const result = parseWorktreeList(output);
      expect(result[0].shortId).toBe("T042");
    });

    it("parses prefixed branch names like task/pub-t001", () => {
      const output = [
        "worktree /Users/dev/project/worktrees/pub-t001",
        "HEAD abc123",
        "branch refs/heads/task/pub-t001",
        "",
      ].join("\n");

      const result = parseWorktreeList(output);
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        path: "/Users/dev/project/worktrees/pub-t001",
        branch: "task/pub-t001",
        shortId: "PUB-T001",
      });
    });

    it("parses mixed prefixed and unprefixed worktrees", () => {
      const output = [
        "worktree /Users/dev/project",
        "HEAD abc123",
        "branch refs/heads/main",
        "",
        "worktree /Users/dev/project/worktrees/t053",
        "HEAD def456",
        "branch refs/heads/task/t053",
        "",
        "worktree /Users/dev/project/worktrees/pub-t001",
        "HEAD ghi789",
        "branch refs/heads/task/pub-t001",
        "",
        "worktree /Users/dev/project/worktrees/lq-d003",
        "HEAD jkl012",
        "branch refs/heads/task/lq-d003",
        "",
      ].join("\n");

      const result = parseWorktreeList(output);
      expect(result).toHaveLength(3);
      expect(result.map((r) => r.shortId)).toEqual(["T053", "PUB-T001", "LQ-D003"]);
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
        "AA .build-history/T048-test.md",
        "M  src/lib/paths.ts",
        " M src/unrelated.ts",
      ].join("\n");
      expect(parseConflictedFiles(status)).toEqual([
        "src/watcher.ts",
        "src/loop.ts",
        ".build-history/T048-test.md",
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

  describe("stale code detection", () => {
    const tmpBase = resolve(tmpdir(), "stale-code-test-" + Date.now());

    beforeEach(() => {
      mkdirSync(resolve(tmpBase, "src/sync"), { recursive: true });
      mkdirSync(resolve(tmpBase, "src/lib"), { recursive: true });
    });

    afterAll(() => {
      if (existsSync(tmpBase)) {
        rmSync(tmpBase, { recursive: true, force: true });
      }
    });

    it("snapshots mtimes for existing files", () => {
      writeFileSync(resolve(tmpBase, "src/watcher.ts"), "// watcher");
      writeFileSync(resolve(tmpBase, "src/sync/push.ts"), "// push");

      const snapshot = snapshotSourceMtimes(tmpBase);
      expect(snapshot["src/watcher.ts"]).toBeTypeOf("number");
      expect(snapshot["src/sync/push.ts"]).toBeTypeOf("number");
      // Non-existent files should not be in snapshot
      expect(snapshot["src/sync/pull.ts"]).toBeUndefined();
    });

    it("detects changed files", async () => {
      writeFileSync(resolve(tmpBase, "src/watcher.ts"), "// v1");
      const snapshot = snapshotSourceMtimes(tmpBase);

      // Wait a tiny bit to ensure mtime changes
      await new Promise((r) => setTimeout(r, 50));
      writeFileSync(resolve(tmpBase, "src/watcher.ts"), "// v2");

      const changed = detectStaleSourceFiles(tmpBase, snapshot);
      expect(changed).toContain("src/watcher.ts");
    });

    it("returns empty when no files changed", () => {
      writeFileSync(resolve(tmpBase, "src/watcher.ts"), "// same");
      const snapshot = snapshotSourceMtimes(tmpBase);

      const changed = detectStaleSourceFiles(tmpBase, snapshot);
      expect(changed).toHaveLength(0);
    });

    it("WATCHED_SOURCE_FILES contains expected files", () => {
      expect(WATCHED_SOURCE_FILES).toContain("src/watcher.ts");
      expect(WATCHED_SOURCE_FILES).toContain("src/sync/push.ts");
      expect(WATCHED_SOURCE_FILES).toContain("src/sync/pull.ts");
      expect(WATCHED_SOURCE_FILES).toContain("src/lib/supabase.ts");
    });

    it("printStaleCodeWarning does not throw", () => {
      expect(() => printStaleCodeWarning(["src/watcher.ts"])).not.toThrow();
    });
  });

  describe("WORKTREE_SYMLINK_EXCLUDES", () => {
    it("includes .oftomorrow and node_modules", () => {
      expect(WORKTREE_SYMLINK_EXCLUDES).toContain(".oftomorrow");
      expect(WORKTREE_SYMLINK_EXCLUDES).toContain("node_modules");
    });
  });

  describe("gitignore symlink protection", () => {
    it(".gitignore ignores .oftomorrow without trailing slash", () => {
      const gitignore = readFileSync(
        resolve(__dirname, "../.gitignore"),
        "utf-8"
      );
      const lines = gitignore.split("\n").map((l) => l.trim());
      expect(lines).toContain(".oftomorrow");
      expect(lines).not.toContain(".oftomorrow/");
    });

    it(".oftomorrow is not tracked by git", () => {
      const tracked = execSync("git ls-files .oftomorrow", { stdio: "pipe" })
        .toString()
        .trim();
      expect(tracked).toBe("");
    });
  });
});
