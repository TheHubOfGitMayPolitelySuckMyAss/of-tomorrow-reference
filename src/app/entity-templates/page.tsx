import { fetchEntityTemplatesList, getSupabaseConfig } from "./actions";
import { EntityTemplatesClient } from "./entity-templates-client";

export default async function EntityTemplatesPage() {
  let templates;
  let supabaseConfig;

  try {
    [templates, supabaseConfig] = await Promise.all([
      fetchEntityTemplatesList(),
      getSupabaseConfig(),
    ]);
  } catch {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Entity Templates</h1>
          <p className="mt-1 text-muted-foreground">
            Define entity types and their schemas.
          </p>
        </div>
        <p className="text-sm text-destructive">
          Unable to load entity templates. Check your Supabase configuration in
          Settings.
        </p>
      </div>
    );
  }

  return (
    <EntityTemplatesClient
      initialTemplates={templates}
      supabaseUrl={supabaseConfig.url}
      supabaseKey={supabaseConfig.publishableKey}
      companyId={supabaseConfig.companyId}
    />
  );
}
