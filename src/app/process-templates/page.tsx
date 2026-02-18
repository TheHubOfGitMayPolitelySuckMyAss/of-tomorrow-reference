import {
  fetchProcessTemplatesList,
  getSupabaseConfig,
} from "./actions";
import { ProcessTemplatesClient } from "./process-templates-client";

export default async function ProcessTemplatesPage() {
  let templates;
  let supabaseConfig;

  try {
    [templates, supabaseConfig] = await Promise.all([
      fetchProcessTemplatesList(),
      getSupabaseConfig(),
    ]);
  } catch {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Process Templates</h1>
          <p className="mt-1 text-muted-foreground">
            Define and manage reusable workflow blueprints.
          </p>
        </div>
        <p className="text-sm text-destructive">
          Unable to load process templates. Check your Supabase configuration in
          Settings.
        </p>
      </div>
    );
  }

  return (
    <ProcessTemplatesClient
      initialTemplates={templates}
      supabaseUrl={supabaseConfig.url}
      supabaseKey={supabaseConfig.publishableKey}
      companyId={supabaseConfig.companyId}
    />
  );
}
