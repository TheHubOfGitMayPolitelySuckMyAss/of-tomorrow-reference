import { fetchDecisions, getSupabaseConfig } from "./actions";
import { DecisionsClient } from "./decisions-client";

export default async function DecisionsPage() {
  let decisions;
  let totalCount;
  let supabaseConfig;

  try {
    [{ decisions, totalCount }, supabaseConfig] = await Promise.all([
      fetchDecisions({ limit: 50, offset: 0 }),
      getSupabaseConfig(),
    ]);
  } catch {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Decisions</h1>
          <p className="mt-1 text-muted-foreground">
            Architectural decisions and constraints for this project.
          </p>
        </div>
        <p className="text-sm text-destructive">
          Unable to load decisions. Check your Supabase configuration in Settings.
        </p>
      </div>
    );
  }

  return (
    <DecisionsClient
      initialDecisions={decisions}
      initialTotalCount={totalCount}
      supabaseUrl={supabaseConfig.url}
      supabaseKey={supabaseConfig.publishableKey}
      companyId={supabaseConfig.companyId}
    />
  );
}
