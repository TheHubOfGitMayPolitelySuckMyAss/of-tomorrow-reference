import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  resolveProjectRoot,
  projectPath,
  configPath,
  logsDir,
  logPath,
  tasksPath,
  decisionsPath,
  worktreesDir,
} from "./paths";

describe("paths", () => {
  const originalRoot = process.env.PROJECT_ROOT;

  beforeEach(() => {
    process.env.PROJECT_ROOT = "/test/root";
  });

  afterEach(() => {
    if (originalRoot) {
      process.env.PROJECT_ROOT = originalRoot;
    } else {
      delete process.env.PROJECT_ROOT;
    }
  });

  it("resolves project root from env", () => {
    expect(resolveProjectRoot()).toBe("/test/root");
  });

  it("falls back to cwd when env not set", () => {
    delete process.env.PROJECT_ROOT;
    expect(resolveProjectRoot()).toBe(process.cwd());
  });

  it("resolves project-relative paths", () => {
    expect(projectPath("src", "lib")).toBe("/test/root/src/lib");
  });

  it("resolves config path", () => {
    expect(configPath()).toBe("/test/root/.oftomorrow/config.json");
  });

  it("resolves tasks and decisions paths", () => {
    expect(tasksPath()).toBe("/test/root/tasks.md");
    expect(decisionsPath()).toBe("/test/root/decisions.md");
  });

  it("resolves logs directory and log file paths", () => {
    expect(logsDir()).toBe("/test/root/.logs");
    expect(logPath("T001", "configure-supabase")).toBe(
      "/test/root/.logs/T001-configure-supabase.md"
    );
  });

  it("resolves worktrees directory", () => {
    expect(worktreesDir()).toBe("/test/root/worktrees");
  });
});
