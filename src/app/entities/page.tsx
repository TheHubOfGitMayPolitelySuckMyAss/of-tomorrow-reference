import { fetchEntities, fetchTemplates, getSupabaseConfig } from "./actions";
import { EntitiesClient } from "./entities-client";

export default async function EntitiesPage() {
  let templates;
  let entities;
  let totalCount;
  let supabaseConfig;

  try {
    [templates, { entities, totalCount }, supabaseConfig] = await Promise.all([
      fetchTemplates(),
      fetchEntities({ limit: 50, offset: 0 }),
      getSupabaseConfig(),
    ]);
  } catch {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Entities</h1>
          <p className="mt-1 text-muted-foreground">
            Browse and manage all entities across template types.
          </p>
        </div>
        <p className="text-sm text-destructive">
          Unable to load entities. Check your Supabase configuration in Settings.
        </p>
      </div>
    );
  }

  return (
    <EntitiesClient
      initialEntities={entities}
      initialTotalCount={totalCount}
      templates={templates}
      supabaseUrl={supabaseConfig.url}
      supabaseKey={supabaseConfig.publishableKey}
      companyId={supabaseConfig.companyId}
    />
  );
}
