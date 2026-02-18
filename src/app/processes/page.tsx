import { fetchProcesses, fetchProcessTemplates, getSupabaseConfig } from "./actions";
import { ProcessesClient } from "./processes-client";

export default async function ProcessesPage() {
  let templates;
  let processes;
  let totalCount;
  let supabaseConfig;

  try {
    [templates, { processes, totalCount }, supabaseConfig] = await Promise.all([
      fetchProcessTemplates(),
      fetchProcesses({ limit: 50, offset: 0 }),
      getSupabaseConfig(),
    ]);
  } catch {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Processes</h1>
          <p className="mt-1 text-muted-foreground">
            View and manage active workflows and process instances.
          </p>
        </div>
        <p className="text-sm text-destructive">
          Unable to load processes. Check your Supabase configuration in Settings.
        </p>
      </div>
    );
  }

  return (
    <ProcessesClient
      initialProcesses={processes}
      initialTotalCount={totalCount}
      templates={templates}
      supabaseUrl={supabaseConfig.url}
      supabaseKey={supabaseConfig.publishableKey}
      companyId={supabaseConfig.companyId}
    />
  );
}
