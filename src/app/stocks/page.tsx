import { fetchStocksPageData } from "./actions";
import { StocksClient } from "./stocks-client";

export default async function StocksPage() {
  let pageData;

  try {
    pageData = await fetchStocksPageData();
  } catch {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Stocks & Flows</h1>
          <p className="mt-1 text-muted-foreground">
            Monitor stock levels, flow breakdowns, and trends across entities.
          </p>
        </div>
        <p className="text-sm text-destructive">
          Unable to load stocks data. Check your Supabase configuration in Settings.
        </p>
      </div>
    );
  }

  return <StocksClient initialData={pageData} />;
}
