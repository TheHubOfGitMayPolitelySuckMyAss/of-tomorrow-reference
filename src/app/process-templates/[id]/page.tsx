import { fetchProcessTemplateDetail } from "./actions";
import { ProcessTemplateEditorClient } from "./process-template-editor-client";

export default async function ProcessTemplateEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let data;
  try {
    data = await fetchProcessTemplateDetail(id);
  } catch {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Process Template</h1>
        <p className="text-sm text-destructive">
          Unable to load process template. Check your Supabase configuration in
          Settings.
        </p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Process Template</h1>
        <p className="text-sm text-muted-foreground">
          Template not found.
        </p>
      </div>
    );
  }

  return (
    <ProcessTemplateEditorClient
      template={data.template}
      entityTemplates={data.entityTemplates}
      versions={data.versions}
      supabaseUrl={data.supabaseUrl}
      supabaseKey={data.supabaseKey}
      companyId={data.companyId}
    />
  );
}
