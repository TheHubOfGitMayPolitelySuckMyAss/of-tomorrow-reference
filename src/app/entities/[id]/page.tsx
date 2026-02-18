import { notFound } from "next/navigation";
import { fetchEntityDetail } from "./actions";
import { EntityDetailClient } from "./entity-detail-client";

export default async function EntityDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await fetchEntityDetail(id);

  if (!data) {
    notFound();
  }

  return (
    <EntityDetailClient
      entity={data.entity}
      template={data.template}
      edges={data.edges}
      edgeTemplates={data.edgeTemplates}
      connectedEntities={data.connectedEntities}
      history={data.history}
      supabaseUrl={data.supabaseUrl}
      supabaseKey={data.supabaseKey}
      companyId={data.companyId}
    />
  );
}
