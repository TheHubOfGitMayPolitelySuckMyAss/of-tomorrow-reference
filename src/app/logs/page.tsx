import { fetchTaskEntities, getSupabaseConfig } from "./actions";
import { LogsClient } from "./logs-client";

export default async function LogsPage() {
  let tasks;
  let totalCount;
  let supabaseConfig;

  try {
    [{ tasks, totalCount }, supabaseConfig] = await Promise.all([
      fetchTaskEntities({ limit: 50, offset: 0 }),
      getSupabaseConfig(),
    ]);
  } catch {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Logs</h1>
          <p className="mt-1 text-muted-foreground">
            Task attempt history and build output logs.
          </p>
        </div>
        <p className="text-sm text-destructive">
          Unable to load task logs. Check your Supabase configuration in Settings.
        </p>
      </div>
    );
  }

  return (
    <LogsClient
      initialTasks={tasks}
      initialTotalCount={totalCount}
      supabaseUrl={supabaseConfig.url}
      supabaseKey={supabaseConfig.publishableKey}
      companyId={supabaseConfig.companyId}
    />
  );
}
