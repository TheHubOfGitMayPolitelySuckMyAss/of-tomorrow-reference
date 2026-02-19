import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { resolve } from "path";

// We need to mock fs before importing the module
vi.mock("fs", async () => {
  const actual = await vi.importActual<typeof import("fs")>("fs");
  return {
    ...actual,
    existsSync: vi.fn(),
    realpathSync: vi.fn(),
  };
});

import { existsSync, realpathSync } from "fs";
import {
  resolveProjectRoot,
  devToolRoot,
  projectPath,
  configPath,
  configDir,
  buildHistoryDir,
  buildHistoryPath,
  tasksPath,
  decisionsPath,
  worktreesDir,
} from "./paths";

const mockExistsSync = vi.mocked(existsSync);
const mockRealpathSync = vi.mocked(realpathSync);

describe("paths", () => {
  const originalRoot = process.env.PROJECT_ROOT;
  const originalCwd = process.cwd;

  afterEach(() => {
    if (originalRoot) {
      process.env.PROJECT_ROOT = originalRoot;
    } else {
      delete process.env.PROJECT_ROOT;
    }
    process.cwd = originalCwd;
    vi.restoreAllMocks();
  });

  describe("resolveProjectRoot", () => {
    it("uses PROJECT_ROOT env var when set", () => {
      process.env.PROJECT_ROOT = "/test/root";
      expect(resolveProjectRoot()).toBe("/test/root");
    });

    it("resolves relative PROJECT_ROOT to absolute", () => {
      process.env.PROJECT_ROOT = "relative/path";
      const result = resolveProjectRoot();
      expect(result).toBe(resolve("relative/path"));
    });

    it("walks up directory tree to find outermost config", () => {
      delete process.env.PROJECT_ROOT;
      process.cwd = () => "/projects/parent/dev";
      mockRealpathSync.mockReturnValue("/projects/parent/dev");

      // Config exists at /projects/parent (the outermost)
      mockExistsSync.mockImplementation((p) => {
        const path = String(p);
        if (path === "/projects/parent/.oftomorrow/config.json") return true;
        if (path === "/projects/parent/dev/.oftomorrow/config.json")
          return true;
        return false;
      });

      // Should return outermost match: /projects/parent
      expect(resolveProjectRoot()).toBe("/projects/parent");
    });

    it("finds config in parent when cwd is submodule directory", () => {
      delete process.env.PROJECT_ROOT;
      process.cwd = () => "/projects/my-app/dev";
      mockRealpathSync.mockReturnValue("/projects/my-app/dev");

      // Config only in parent
      mockExistsSync.mockImplementation((p) => {
        return String(p) === "/projects/my-app/.oftomorrow/config.json";
      });

      expect(resolveProjectRoot()).toBe("/projects/my-app");
    });

    it("falls back to cwd when no config found", () => {
      delete process.env.PROJECT_ROOT;
      process.cwd = () => "/some/random/dir";
      mockRealpathSync.mockReturnValue("/some/random/dir");
      mockExistsSync.mockReturnValue(false);

      expect(resolveProjectRoot()).toBe("/some/random/dir");
    });

    it("handles macOS /var → /private/var symlink via realpathSync", () => {
      delete process.env.PROJECT_ROOT;
      // cwd reports /var/folders/... but real path is /private/var/folders/...
      process.cwd = () => "/var/folders/tmp/project/dev";
      mockRealpathSync.mockReturnValue(
        "/private/var/folders/tmp/project/dev"
      );

      mockExistsSync.mockImplementation((p) => {
        return (
          String(p) ===
          "/private/var/folders/tmp/project/.oftomorrow/config.json"
        );
      });

      expect(resolveProjectRoot()).toBe("/private/var/folders/tmp/project");
    });

    it("handles realpathSync failure gracefully", () => {
      delete process.env.PROJECT_ROOT;
      process.cwd = () => "/projects/parent/dev";
      mockRealpathSync.mockImplementation(() => {
        throw new Error("ENOENT");
      });

      // Falls back to cwd when realpathSync fails
      mockExistsSync.mockImplementation((p) => {
        return String(p) === "/projects/parent/.oftomorrow/config.json";
      });

      expect(resolveProjectRoot()).toBe("/projects/parent");
    });

    it("returns outermost when multiple ancestors have config", () => {
      delete process.env.PROJECT_ROOT;
      process.cwd = () => "/a/b/c/d";
      mockRealpathSync.mockReturnValue("/a/b/c/d");

      // Config at /a/b and /a/b/c — outermost is /a/b
      mockExistsSync.mockImplementation((p) => {
        const path = String(p);
        if (path === "/a/b/.oftomorrow/config.json") return true;
        if (path === "/a/b/c/.oftomorrow/config.json") return true;
        return false;
      });

      expect(resolveProjectRoot()).toBe("/a/b");
    });
  });

  describe("devToolRoot", () => {
    it("always returns cwd", () => {
      process.cwd = () => "/projects/parent/dev";
      expect(devToolRoot()).toBe("/projects/parent/dev");
    });

    it("is independent of PROJECT_ROOT", () => {
      process.env.PROJECT_ROOT = "/some/other/root";
      process.cwd = () => "/projects/parent/dev";
      expect(devToolRoot()).toBe("/projects/parent/dev");
    });
  });

  describe("path helpers", () => {
    beforeEach(() => {
      process.env.PROJECT_ROOT = "/test/root";
    });

    it("resolves project-relative paths", () => {
      expect(projectPath("src", "lib")).toBe("/test/root/src/lib");
    });

    it("resolves config directory", () => {
      expect(configDir()).toBe("/test/root/.oftomorrow");
    });

    it("resolves config path", () => {
      expect(configPath()).toBe("/test/root/.oftomorrow/config.json");
    });

    it("resolves tasks and decisions paths", () => {
      expect(tasksPath()).toBe("/test/root/tasks.md");
      expect(decisionsPath()).toBe("/test/root/decisions.md");
    });

    it("resolves build history directory and file paths", () => {
      expect(buildHistoryDir()).toBe("/test/root/.build-history");
      expect(buildHistoryPath("T001", "configure-supabase")).toBe(
        "/test/root/.build-history/T001-configure-supabase.md"
      );
    });

    it("resolves worktrees directory", () => {
      expect(worktreesDir()).toBe("/test/root/worktrees");
    });
  });
});
