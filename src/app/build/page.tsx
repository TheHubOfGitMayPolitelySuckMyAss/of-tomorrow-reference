import { fetchBuildHistory } from "./actions";
import { BuildClient } from "./build-client";

export default async function BuildPage() {
  let logs;

  try {
    logs = await fetchBuildHistory();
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
          Unable to load build history. Check your configuration in Settings.
        </p>
      </div>
    );
  }

  return <BuildClient initialLogs={logs} />;
}
