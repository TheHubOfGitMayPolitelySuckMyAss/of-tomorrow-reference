import { fetchTaskDetail, getSupabaseConfig } from "./actions";
import { TaskDetailClient } from "./task-detail-client";

export default async function TaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let taskDetail;
  let supabaseConfig;

  try {
    [taskDetail, supabaseConfig] = await Promise.all([
      fetchTaskDetail(id),
      getSupabaseConfig(),
    ]);
  } catch {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Task Detail</h1>
        <p className="text-sm text-destructive">
          Unable to load task. Check your Supabase configuration in Settings.
        </p>
      </div>
    );
  }

  if (!taskDetail) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Task Not Found</h1>
        <p className="text-sm text-muted-foreground">
          The task with ID &quot;{id}&quot; could not be found.
        </p>
      </div>
    );
  }

  return (
    <TaskDetailClient
      taskDetail={taskDetail}
      supabaseUrl={supabaseConfig.url}
      supabaseKey={supabaseConfig.publishableKey}
      companyId={supabaseConfig.companyId}
    />
  );
}
