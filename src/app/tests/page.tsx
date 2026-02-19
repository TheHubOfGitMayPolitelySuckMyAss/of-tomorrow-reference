import { fetchTestResults } from "./actions";
import { TestsClient } from "./tests-client";

export default async function TestsPage() {
  let results;

  try {
    results = await fetchTestResults();
  } catch {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Tests</h1>
          <p className="mt-1 text-muted-foreground">
            View and run project test results.
          </p>
        </div>
        <p className="text-sm text-destructive">
          Unable to load test results. Make sure the dev server is running and
          vitest is installed.
        </p>
      </div>
    );
  }

  return <TestsClient initialResults={results} />;
}
