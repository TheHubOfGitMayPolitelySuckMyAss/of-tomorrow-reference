import { execFile } from "child_process";
import { existsSync } from "fs";
import { resolve, relative, dirname } from "path";
import { resolveProjectRoot } from "@/lib/paths";
import { getTestDirs } from "@/lib/config";

export interface TestResult {
  name: string;
  status: "passed" | "failed";
  duration: number;
  failureMessage?: string;
}

export interface TestFileResult {
  file: string;
  status: "passed" | "failed";
  tests: TestResult[];
  duration: number;
}

export interface TestHealthResult {
  total: number;
  passed: number;
  failed: number;
  duration: number;
  timestamp: number;
  testFiles: TestFileResult[];
}

let cachedResult: TestHealthResult | null = null;
let cacheTimestamp = 0;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Resolve vitest binary by walking up from startDir.
 * Checks: startDir/node_modules/.bin/vitest, then parent, then projectRoot fallback.
 * Returns null if not found anywhere.
 */
export function resolveVitestBinary(
  startDir: string,
  projectRoot: string
): string | null {
  // Walk up from startDir looking for node_modules/.bin/vitest
  let dir = startDir;
  const root = resolve("/");
  while (dir !== root) {
    const candidate = resolve(dir, "node_modules", ".bin", "vitest");
    if (existsSync(candidate)) return candidate;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }

  // Fallback to project root
  const projectCandidate = resolve(
    projectRoot,
    "node_modules",
    ".bin",
    "vitest"
  );
  if (existsSync(projectCandidate)) return projectCandidate;

  return null;
}

/**
 * Run vitest in a single directory and return parsed results.
 */
function runVitestInDir(
  vitestPath: string,
  cwd: string,
  projectRoot: string
): Promise<TestHealthResult> {
  return new Promise((resolvePromise) => {
    const startTime = Date.now();

    execFile(
      vitestPath,
      ["run", "--reporter=json"],
      {
        cwd,
        timeout: 120_000,
        maxBuffer: 10 * 1024 * 1024,
        env: { ...process.env, NODE_ENV: "test" },
      },
      (error, stdout, stderr) => {
        const duration = Date.now() - startTime;

        // Check for binary-not-found errors (not test failures)
        if (error && (error as NodeJS.ErrnoException).code === "ENOENT") {
          console.warn(
            `[test-runner] vitest binary not found at ${vitestPath}`
          );
          resolvePromise({
            total: 0,
            passed: 0,
            failed: 0,
            duration,
            timestamp: Date.now(),
            testFiles: [],
          });
          return;
        }

        // Exit code 1 with stdout is normal (test failures) — parse the JSON
        try {
          const output = stdout.toString();
          const json = JSON.parse(output);
          const total = json.numTotalTests ?? 0;
          const passed = json.numPassedTests ?? 0;
          const failed = json.numFailedTests ?? 0;

          const testFiles: TestFileResult[] = [];

          if (Array.isArray(json.testResults)) {
            for (const fileResult of json.testResults) {
              const filePath = relative(projectRoot, fileResult.name ?? "");
              const tests: TestResult[] = [];

              if (Array.isArray(fileResult.assertionResults)) {
                for (const assertion of fileResult.assertionResults) {
                  tests.push({
                    name: assertion.fullName ?? assertion.title ?? "unknown",
                    status:
                      assertion.status === "passed" ? "passed" : "failed",
                    duration: assertion.duration ?? 0,
                    failureMessage: assertion.failureMessages?.length
                      ? assertion.failureMessages.join("\n")
                      : undefined,
                  });
                }
              }

              const fileStatus = tests.some((t) => t.status === "failed")
                ? "failed"
                : "passed";
              const fileDuration = tests.reduce(
                (sum, t) => sum + t.duration,
                0
              );

              testFiles.push({
                file: filePath,
                status: fileStatus,
                tests,
                duration: fileDuration,
              });
            }
          }

          resolvePromise({
            total,
            passed,
            failed,
            duration,
            timestamp: Date.now(),
            testFiles,
          });
        } catch {
          // JSON parse failed — try text fallback
          if (error && (error as NodeJS.ErrnoException).code !== undefined) {
            // Non-test-failure error (e.g. config error, spawn failure)
            console.warn(
              `[test-runner] vitest error in ${cwd}: ${error.message}`
            );
          }

          const text = stderr.toString() + stdout.toString();
          const passMatch = text.match(/(\d+)\s+pass/);
          const failMatch = text.match(/(\d+)\s+fail/);
          const totalPassed = passMatch ? parseInt(passMatch[1], 10) : 0;
          const totalFailed = failMatch ? parseInt(failMatch[1], 10) : 0;

          resolvePromise({
            total: totalPassed + totalFailed,
            passed: totalPassed,
            failed: totalFailed,
            duration,
            timestamp: Date.now(),
            testFiles: [],
          });
        }
      }
    );
  });
}

/**
 * Aggregate multiple TestHealthResult objects into one.
 */
function aggregateResults(results: TestHealthResult[]): TestHealthResult {
  let total = 0;
  let passed = 0;
  let failed = 0;
  let duration = 0;
  const testFiles: TestFileResult[] = [];

  for (const r of results) {
    total = total + r.total;
    passed = passed + r.passed;
    failed = failed + r.failed;
    duration = duration + r.duration;
    testFiles.push(...r.testFiles);
  }

  // Sort: failed files first, then by file path
  testFiles.sort((a, b) => {
    if (a.status !== b.status) return a.status === "failed" ? -1 : 1;
    return a.file.localeCompare(b.file);
  });

  return { total, passed, failed, duration, timestamp: Date.now(), testFiles };
}

async function executeTests(): Promise<TestHealthResult> {
  const projectRoot = resolveProjectRoot();
  const testDirs = getTestDirs();

  if (testDirs.length === 0) {
    // No test_dirs configured — run from projectRoot (existing behavior)
    const vitestPath = resolveVitestBinary(projectRoot, projectRoot);
    if (!vitestPath) {
      console.warn(
        `[test-runner] vitest not found in ${projectRoot}/node_modules`
      );
      return {
        total: 0,
        passed: 0,
        failed: 0,
        duration: 0,
        timestamp: Date.now(),
        testFiles: [],
      };
    }
    const result = await runVitestInDir(vitestPath, projectRoot, projectRoot);
    // Sort for the single-directory case too
    result.testFiles.sort((a, b) => {
      if (a.status !== b.status) return a.status === "failed" ? -1 : 1;
      return a.file.localeCompare(b.file);
    });
    return result;
  }

  // Per-directory vitest execution
  const results: TestHealthResult[] = [];
  for (const testDir of testDirs) {
    const vitestPath = resolveVitestBinary(testDir, projectRoot);
    if (!vitestPath) {
      console.warn(
        `[test-runner] vitest not found for test directory: ${testDir} — skipping`
      );
      continue;
    }
    const result = await runVitestInDir(vitestPath, testDir, projectRoot);
    results.push(result);
  }

  if (results.length === 0) {
    return {
      total: 0,
      passed: 0,
      failed: 0,
      duration: 0,
      timestamp: Date.now(),
      testFiles: [],
    };
  }

  return aggregateResults(results);
}

export async function runTests(
  forceRefresh = false
): Promise<TestHealthResult> {
  const now = Date.now();

  if (!forceRefresh && cachedResult && now - cacheTimestamp < CACHE_TTL_MS) {
    return cachedResult;
  }

  const result = await executeTests();
  cachedResult = result;
  cacheTimestamp = now;

  return result;
}
