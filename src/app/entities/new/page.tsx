import { fetchTemplatesForCreate } from "./actions";
import { EntityCreateClient } from "./entity-create-client";

export default async function NewEntityPage() {
  let templates;

  try {
    templates = await fetchTemplatesForCreate();
  } catch {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Create Entity</h1>
        <p className="text-sm text-destructive">
          Unable to load templates. Check your Supabase configuration in
          Settings.
        </p>
      </div>
    );
  }

  return <EntityCreateClient templates={templates} />;
}
