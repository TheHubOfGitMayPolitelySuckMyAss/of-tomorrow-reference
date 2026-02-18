import { fetchEntityTemplateDetail } from "./actions";
import { EntityTemplateEditorClient } from "./entity-template-editor-client";

export default async function EntityTemplateEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let data;
  try {
    data = await fetchEntityTemplateDetail(id);
  } catch {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Entity Template</h1>
        <p className="text-sm text-destructive">
          Unable to load entity template. Check your Supabase configuration in
          Settings.
        </p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Entity Template</h1>
        <p className="text-sm text-muted-foreground">Template not found.</p>
      </div>
    );
  }

  return (
    <EntityTemplateEditorClient
      template={data.template}
      supabaseUrl={data.supabaseUrl}
      supabaseKey={data.supabaseKey}
      companyId={data.companyId}
    />
  );
}
