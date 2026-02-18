import { listBuildRuns } from "./actions";
import { BuildClient } from "./build-client";

export default async function BuildPage() {
  let runs;

  try {
    runs = await listBuildRuns();
  } catch {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Build Runner</h1>
          <p className="mt-1 text-muted-foreground">
            Execute tasks via the loop runner.
          </p>
        </div>
        <p className="text-sm text-destructive">
          Unable to load build data. Check your Supabase configuration in
          Settings.
        </p>
      </div>
    );
  }

  return <BuildClient initialRuns={runs} />;
}
