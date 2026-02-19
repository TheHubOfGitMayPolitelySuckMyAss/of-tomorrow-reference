import { execFile } from "child_process";
import { resolve } from "path";
import { resolveProjectRoot } from "@/lib/paths";

export interface TestHealthResult {
  total: number;
  passed: number;
  failed: number;
  duration: number;
  timestamp: number;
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

          resolvePromise({ total, passed, failed, duration, timestamp: Date.now() });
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
          });
        }
      }
    );
  });
}

export async function GET() {
  const now = Date.now();

  if (cachedResult && now - cacheTimestamp < CACHE_TTL_MS) {
    return Response.json(cachedResult);
  }

  const result = await runTests();
  cachedResult = result;
  cacheTimestamp = now;

  return Response.json(result);
}
