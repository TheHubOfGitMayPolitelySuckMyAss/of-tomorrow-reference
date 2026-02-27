import { runTests } from "@/lib/test-runner";

export type { TestResult, TestFileResult, TestHealthResult } from "@/lib/test-runner";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const forceRefresh = searchParams.get("refresh") === "true";

  const result = await runTests(forceRefresh);
  return Response.json(result);
}
