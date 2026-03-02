/**
 * @vitest-environment node
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("child_process", () => ({
  execFile: vi.fn(),
}));

vi.mock("fs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("fs")>();
  return {
    ...actual,
    existsSync: vi.fn(() => true),
  };
});

vi.mock("@/lib/paths", () => ({
  resolveProjectRoot: vi.fn(() => "/project"),
}));

vi.mock("@/lib/config", () => ({
  getTestDirs: vi.fn(() => []),
}));

import { execFile } from "child_process";
import { GET } from "./route";

const mockedExecFile = vi.mocked(execFile);

function makeRequest(url = "http://localhost:3000/api/test-health") {
  return new Request(url);
}

describe("GET /api/test-health", () => {
  const baseTime = new Date("2026-02-18T12:00:00Z").getTime();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(baseTime);
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns parsed test results from vitest JSON output", async () => {
    const jsonOutput = JSON.stringify({
      numTotalTests: 45,
      numPassedTests: 45,
      numFailedTests: 0,
      testResults: [
        {
          name: "/project/src/lib/utils.test.ts",
          assertionResults: [
            { fullName: "utils > adds numbers", title: "adds numbers", status: "passed", duration: 2 },
          ],
        },
      ],
    });

    mockedExecFile.mockImplementation((_cmd, _args, _opts, callback) => {
      (callback as Function)(null, jsonOutput, "");
      return {} as ReturnType<typeof execFile>;
    });

    const res = await GET(makeRequest());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.total).toBe(45);
    expect(body.passed).toBe(45);
    expect(body.failed).toBe(0);
    expect(body.duration).toBeGreaterThanOrEqual(0);
    expect(body.timestamp).toBeGreaterThan(0);
    expect(body.testFiles).toHaveLength(1);
    expect(body.testFiles[0].tests).toHaveLength(1);
    expect(body.testFiles[0].tests[0].name).toBe("utils > adds numbers");
  });

  it("returns cached result on subsequent call within TTL", async () => {
    // Advance time by 1 minute — still within 5-minute TTL
    vi.setSystemTime(baseTime + 60_000);

    const res = await GET(makeRequest());
    expect(res.status).toBe(200);
    const body = await res.json();
    // Should have the same cached data from the first test
    expect(body.total).toBe(45);
    expect(body.passed).toBe(45);
    // execFile should NOT have been called since cache is still valid
    expect(mockedExecFile).not.toHaveBeenCalled();
  });

  it("bypasses cache with refresh=true", async () => {
    // Still within cache TTL
    vi.setSystemTime(baseTime + 60_000);

    const jsonOutput = JSON.stringify({
      numTotalTests: 50,
      numPassedTests: 48,
      numFailedTests: 2,
      testResults: [],
    });

    mockedExecFile.mockImplementation((_cmd, _args, _opts, callback) => {
      (callback as Function)(null, jsonOutput, "");
      return {} as ReturnType<typeof execFile>;
    });

    const res = await GET(makeRequest("http://localhost:3000/api/test-health?refresh=true"));
    const body = await res.json();
    expect(body.total).toBe(50);
    expect(body.failed).toBe(2);
    expect(mockedExecFile).toHaveBeenCalledOnce();
  });

  it("parses text output when JSON parsing fails", async () => {
    // Advance time beyond 5-minute cache TTL
    vi.setSystemTime(baseTime + 6 * 60 * 1000);

    mockedExecFile.mockImplementation((_cmd, _args, _opts, callback) => {
      (callback as Function)(
        new Error("exit code 1"),
        "not valid json",
        " Tests  3 passed | 1 failed"
      );
      return {} as ReturnType<typeof execFile>;
    });

    const res = await GET(makeRequest());
    const body = await res.json();
    expect(body.passed).toBe(3);
    expect(body.failed).toBe(1);
    expect(body.total).toBe(4);
    expect(body.testFiles).toEqual([]);
  });

  it("returns zero counts when no parseable output", async () => {
    // Advance time well beyond cache TTL again
    vi.setSystemTime(baseTime + 12 * 60 * 1000);

    mockedExecFile.mockImplementation((_cmd, _args, _opts, callback) => {
      (callback as Function)(new Error("crash"), "", "something went wrong");
      return {} as ReturnType<typeof execFile>;
    });

    const res = await GET(makeRequest());
    const body = await res.json();
    expect(body.total).toBe(0);
    expect(body.passed).toBe(0);
    expect(body.failed).toBe(0);
    expect(body.testFiles).toEqual([]);
  });
});
