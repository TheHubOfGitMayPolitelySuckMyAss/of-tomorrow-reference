import { fetchDashboardData, getSupabaseConfig } from "./actions";
import { DashboardClient } from "./dashboard-client";
import { listEntityTemplates } from "@/lib/supabase";

export default async function DashboardPage() {
  let dashboardData;
  let templates;
  let supabaseConfig;

  try {
    [dashboardData, templates, supabaseConfig] = await Promise.all([
      fetchDashboardData(),
      listEntityTemplates(),
      getSupabaseConfig(),
    ]);
  } catch {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="mt-1 text-muted-foreground">
            Overview of entities, processes, and system health.
          </p>
        </div>
        <p className="text-sm text-destructive">
          Unable to load dashboard data. Check your Supabase configuration in Settings.
        </p>
      </div>
    );
  }

  return (
    <DashboardClient
      initialData={dashboardData}
      templates={templates}
      supabaseUrl={supabaseConfig.url}
      supabaseKey={supabaseConfig.publishableKey}
      companyId={supabaseConfig.companyId}
    />
  );
}
