import { fetchTasks, fetchPhases, getSupabaseConfig } from "./actions";
import { TasksClient } from "./tasks-client";

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const params = await searchParams;
  const statusFilter = params.status ?? undefined;

  let tasks;
  let totalCount;
  let phases;
  let supabaseConfig;

  try {
    [{ tasks, totalCount }, phases, supabaseConfig] = await Promise.all([
      fetchTasks({ status: statusFilter, limit: 50, offset: 0 }),
      fetchPhases(),
      getSupabaseConfig(),
    ]);
  } catch {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Tasks</h1>
          <p className="mt-1 text-muted-foreground">
            All tasks in this project with dependencies and status.
          </p>
        </div>
        <p className="text-sm text-destructive">
          Unable to load tasks. Check your Supabase configuration in Settings.
        </p>
      </div>
    );
  }

  return (
    <TasksClient
      initialTasks={tasks}
      initialTotalCount={totalCount}
      initialPhases={phases}
      initialStatusFilter={statusFilter}
      supabaseUrl={supabaseConfig.url}
      supabaseKey={supabaseConfig.publishableKey}
      companyId={supabaseConfig.companyId}
    />
  );
}
