import { execFile } from "child_process";
import { resolve, relative } from "path";
import { resolveProjectRoot } from "@/lib/paths";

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

function runTests(): Promise<TestHealthResult> {
  return new Promise((resolvePromise) => {
    const projectRoot = resolveProjectRoot();
    const vitestPath = resolve(projectRoot, "node_modules", ".bin", "vitest");
    const startTime = Date.now();

    execFile(
      vitestPath,
      ["run", "--reporter=json"],
      {
        cwd: projectRoot,
        timeout: 120_000,
        maxBuffer: 10 * 1024 * 1024, // 10MB for detailed JSON output
        env: { ...process.env, NODE_ENV: "test" },
      },
      (_error, stdout, stderr) => {
        const duration = Date.now() - startTime;

        // vitest --reporter=json outputs JSON to stdout even on test failures
        // Exit code 1 means test failures, not a crash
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
                    status: assertion.status === "passed" ? "passed" : "failed",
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
              const fileDuration = tests.reduce((sum, t) => sum + t.duration, 0);

              testFiles.push({
                file: filePath,
                status: fileStatus,
                tests,
                duration: fileDuration,
              });
            }
          }

          // Sort: failed files first, then by file path
          testFiles.sort((a, b) => {
            if (a.status !== b.status) return a.status === "failed" ? -1 : 1;
            return a.file.localeCompare(b.file);
          });

          resolvePromise({ total, passed, failed, duration, timestamp: Date.now(), testFiles });
        } catch {
          // If JSON parsing fails, try to parse text output from stderr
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

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const forceRefresh = searchParams.get("refresh") === "true";
  const now = Date.now();

  if (!forceRefresh && cachedResult && now - cacheTimestamp < CACHE_TTL_MS) {
    return Response.json(cachedResult);
  }

  const result = await runTests();
  cachedResult = result;
  cacheTimestamp = now;

  return Response.json(result);
}
