import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mkdirSync, rmSync, writeFileSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";
import { resolveVitestBinary } from "./test-runner";

describe("resolveVitestBinary", () => {
  const testDir = join(tmpdir(), "test-runner-test-" + Date.now());

  beforeEach(() => {
    mkdirSync(testDir, { recursive: true });
  });

  afterEach(() => {
    rmSync(testDir, { recursive: true, force: true });
  });

  it("finds vitest in the start directory", () => {
    const binDir = join(testDir, "myproject", "node_modules", ".bin");
    mkdirSync(binDir, { recursive: true });
    writeFileSync(join(binDir, "vitest"), "#!/bin/sh\n", { mode: 0o755 });

    const result = resolveVitestBinary(
      join(testDir, "myproject"),
      join(testDir, "root")
    );
    expect(result).toBe(join(binDir, "vitest"));
  });

  it("walks up to parent directory (monorepo hoisting)", () => {
    // vitest is in testDir/node_modules, but we start from testDir/packages/app
    const binDir = join(testDir, "node_modules", ".bin");
    mkdirSync(binDir, { recursive: true });
    writeFileSync(join(binDir, "vitest"), "#!/bin/sh\n", { mode: 0o755 });

    const startDir = join(testDir, "packages", "app");
    mkdirSync(startDir, { recursive: true });

    const result = resolveVitestBinary(startDir, "/nonexistent");
    expect(result).toBe(join(binDir, "vitest"));
  });

  it("falls back to project root", () => {
    const projectRoot = join(testDir, "project-root");
    const binDir = join(projectRoot, "node_modules", ".bin");
    mkdirSync(binDir, { recursive: true });
    writeFileSync(join(binDir, "vitest"), "#!/bin/sh\n", { mode: 0o755 });

    const startDir = join(testDir, "somewhere", "else");
    mkdirSync(startDir, { recursive: true });

    const result = resolveVitestBinary(startDir, projectRoot);
    expect(result).toBe(join(binDir, "vitest"));
  });

  it("returns null when vitest is not found anywhere", () => {
    const startDir = join(testDir, "empty");
    mkdirSync(startDir, { recursive: true });

    const result = resolveVitestBinary(startDir, join(testDir, "also-empty"));
    expect(result).toBeNull();
  });
});

describe("test-runner executeTests integration", () => {
  const testDir = join(tmpdir(), "test-runner-exec-" + Date.now());
  const configDir = join(testDir, ".oftomorrow");

  const baseConfig = {
    company_id: "test",
    company_name: "Test",
    project_id: "test",
    project_name: "Test",
    supabase: {
      url: "https://test.supabase.co",
      publishable_key: "sb_pub",
      secret_key: "sb_secret",
    },
  };

  beforeEach(() => {
    mkdirSync(configDir, { recursive: true });
    process.env.PROJECT_ROOT = testDir;
  });

  afterEach(() => {
    delete process.env.PROJECT_ROOT;
    rmSync(testDir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it("returns zero results when vitest binary is not found and test_dirs is empty", async () => {
    writeFileSync(
      join(configDir, "config.json"),
      JSON.stringify(baseConfig)
    );

    // Reset config cache before importing
    const { resetConfigCache } = await import("./config");
    resetConfigCache();

    // We need to re-import to get fresh module state
    // Use dynamic import with cache busting
    const { runTests } = await import("./test-runner");
    const result = await runTests(true);

    expect(result.total).toBe(0);
    expect(result.passed).toBe(0);
    expect(result.failed).toBe(0);
    expect(result.testFiles).toEqual([]);
  });

  it("returns zero results when test_dirs points to dir without vitest", async () => {
    const subDir = join(testDir, "plugin");
    mkdirSync(subDir, { recursive: true });

    writeFileSync(
      join(configDir, "config.json"),
      JSON.stringify({ ...baseConfig, test_dirs: ["plugin"] })
    );

    const { resetConfigCache } = await import("./config");
    resetConfigCache();

    const { runTests } = await import("./test-runner");
    const result = await runTests(true);

    expect(result.total).toBe(0);
    expect(result.passed).toBe(0);
    expect(result.failed).toBe(0);
  });
});
