import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { getConfig, getTestDirs, resetConfigCache } from "./config";
import { writeFileSync, mkdirSync, rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

describe("config", () => {
  const testDir = join(tmpdir(), "config-test-" + Date.now());
  const configDir = join(testDir, ".oftomorrow");
  const configPath = join(configDir, "config.json");

  const testConfig = {
    company_id: "test-company",
    company_name: "Test Co",
    project_id: "test-project",
    project_name: "Test Project",
    supabase: {
      url: "https://test.supabase.co",
      publishable_key: "sb_pub_test",
      secret_key: "sb_secret_test",
    },
  };

  beforeEach(() => {
    resetConfigCache();
    mkdirSync(configDir, { recursive: true });
    writeFileSync(configPath, JSON.stringify(testConfig));
    process.env.PROJECT_ROOT = testDir;
  });

  afterEach(() => {
    delete process.env.PROJECT_ROOT;
    rmSync(testDir, { recursive: true, force: true });
  });

  it("reads config from .oftomorrow/config.json", () => {
    const config = getConfig();
    expect(config.company_id).toBe("test-company");
    expect(config.supabase.url).toBe("https://test.supabase.co");
  });

  it("caches config on subsequent calls", () => {
    const config1 = getConfig();
    const config2 = getConfig();
    expect(config1).toBe(config2);
  });

  it("throws on missing config", () => {
    resetConfigCache();
    process.env.PROJECT_ROOT = "/nonexistent";
    expect(() => getConfig()).toThrow("Failed to read config");
  });

  describe("getTestDirs", () => {
    it("returns empty array when test_dirs is not set", () => {
      const dirs = getTestDirs();
      expect(dirs).toEqual([]);
    });

    it("returns empty array when test_dirs is empty", () => {
      resetConfigCache();
      writeFileSync(configPath, JSON.stringify({ ...testConfig, test_dirs: [] }));
      const dirs = getTestDirs();
      expect(dirs).toEqual([]);
    });

    it("resolves test_dirs relative to project root", () => {
      resetConfigCache();
      writeFileSync(configPath, JSON.stringify({ ...testConfig, test_dirs: ["src", "tests"] }));
      const dirs = getTestDirs();
      expect(dirs).toEqual([
        join(testDir, "src"),
        join(testDir, "tests"),
      ]);
    });
  });
});
