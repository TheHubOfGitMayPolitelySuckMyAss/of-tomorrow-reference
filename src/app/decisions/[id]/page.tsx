import { fetchDecisionDetail, getSupabaseConfig } from "./actions";
import { DecisionDetailClient } from "./decision-detail-client";

export default async function DecisionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let decisionDetail;
  let supabaseConfig;

  try {
    [decisionDetail, supabaseConfig] = await Promise.all([
      fetchDecisionDetail(id),
      getSupabaseConfig(),
    ]);
  } catch {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Decision Detail</h1>
        <p className="text-sm text-destructive">
          Unable to load decision. Check your Supabase configuration in Settings.
        </p>
      </div>
    );
  }

  if (!decisionDetail) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Decision Not Found</h1>
        <p className="text-sm text-muted-foreground">
          The decision with ID &quot;{id}&quot; could not be found.
        </p>
      </div>
    );
  }

  return (
    <DecisionDetailClient
      decisionDetail={decisionDetail}
      supabaseUrl={supabaseConfig.url}
      supabaseKey={supabaseConfig.publishableKey}
      companyId={supabaseConfig.companyId}
    />
  );
}
