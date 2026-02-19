import { fetchDashboardData, getSupabaseConfig } from "./actions";
import { DashboardClient } from "./dashboard-client";

export default async function DashboardPage() {
  let dashboardData;
  let supabaseConfig;

  try {
    [dashboardData, supabaseConfig] = await Promise.all([
      fetchDashboardData(),
      getSupabaseConfig(),
    ]);
  } catch {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="mt-1 text-muted-foreground">
            Task progress and build activity overview.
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
      supabaseUrl={supabaseConfig.url}
      supabaseKey={supabaseConfig.publishableKey}
      companyId={supabaseConfig.companyId}
    />
  );
}
