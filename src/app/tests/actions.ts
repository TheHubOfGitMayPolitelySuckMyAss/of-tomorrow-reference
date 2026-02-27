"use server";

export type { TestResult, TestFileResult, TestHealthResult } from "@/lib/test-runner";
import { runTests } from "@/lib/test-runner";

export async function fetchTestResults(
  forceRefresh = false
): Promise<import("@/lib/test-runner").TestHealthResult> {
  return runTests(forceRefresh);
}
