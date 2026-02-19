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

import { execFile } from "child_process";
import { GET } from "./route";

const mockedExecFile = vi.mocked(execFile);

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
    });

    mockedExecFile.mockImplementation((_cmd, _args, _opts, callback) => {
      (callback as Function)(null, jsonOutput, "");
      return {} as ReturnType<typeof execFile>;
    });

    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.total).toBe(45);
    expect(body.passed).toBe(45);
    expect(body.failed).toBe(0);
    expect(body.duration).toBeGreaterThanOrEqual(0);
    expect(body.timestamp).toBeGreaterThan(0);
  });

  it("returns cached result on subsequent call within TTL", async () => {
    // Advance time by 1 minute — still within 5-minute TTL
    vi.setSystemTime(baseTime + 60_000);

    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    // Should have the same cached data from the first test
    expect(body.total).toBe(45);
    expect(body.passed).toBe(45);
    // execFile should NOT have been called since cache is still valid
    expect(mockedExecFile).not.toHaveBeenCalled();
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

    const res = await GET();
    const body = await res.json();
    expect(body.passed).toBe(3);
    expect(body.failed).toBe(1);
    expect(body.total).toBe(4);
  });

  it("returns zero counts when no parseable output", async () => {
    // Advance time well beyond cache TTL again
    vi.setSystemTime(baseTime + 12 * 60 * 1000);

    mockedExecFile.mockImplementation((_cmd, _args, _opts, callback) => {
      (callback as Function)(new Error("crash"), "", "something went wrong");
      return {} as ReturnType<typeof execFile>;
    });

    const res = await GET();
    const body = await res.json();
    expect(body.total).toBe(0);
    expect(body.passed).toBe(0);
    expect(body.failed).toBe(0);
  });
});
