import { notFound } from "next/navigation";
import { fetchProcessDetail } from "./actions";
import { ProcessDetailClient } from "./process-detail-client";

export default async function ProcessDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await fetchProcessDetail(id);

  if (!data) {
    notFound();
  }

  return (
    <ProcessDetailClient
      process={data.process}
      template={data.template}
      parentEntity={data.parentEntity}
      supabaseUrl={data.supabaseUrl}
      supabaseKey={data.supabaseKey}
      companyId={data.companyId}
    />
  );
}
