"use server";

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

export async function fetchTestResults(
  forceRefresh = false
): Promise<TestHealthResult> {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const url = new URL("/api/test-health", baseUrl);
  if (forceRefresh) {
    url.searchParams.set("refresh", "true");
  }

  const response = await fetch(url.toString(), { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Failed to fetch test results: ${response.status}`);
  }

  return response.json();
}
