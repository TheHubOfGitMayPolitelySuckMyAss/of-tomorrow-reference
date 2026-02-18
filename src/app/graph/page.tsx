import { fetchGraphData } from "./actions";
import { GraphClient } from "./graph-client";

export default async function GraphPage() {
  let data;

  try {
    data = await fetchGraphData();
  } catch {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Graph</h1>
          <p className="mt-1 text-muted-foreground">
            Interactive visualization of entities and their connections.
          </p>
        </div>
        <p className="text-sm text-destructive">
          Unable to load graph data. Check your Supabase configuration in
          Settings.
        </p>
      </div>
    );
  }

  return (
    <GraphClient
      initialEntities={data.entities}
      initialEdges={data.edges}
      entityTemplates={data.entityTemplates}
      edgeTemplates={data.edgeTemplates}
      supabaseUrl={data.supabaseUrl}
      supabaseKey={data.supabaseKey}
      companyId={data.companyId}
    />
  );
}
