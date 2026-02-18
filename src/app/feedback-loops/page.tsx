import { fetchFeedbackLoopsPageData } from "./actions";
import { FeedbackLoopsClient } from "./feedback-loops-client";

export default async function FeedbackLoopsPage() {
  let pageData;

  try {
    pageData = await fetchFeedbackLoopsPageData();
  } catch {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Feedback Loops</h1>
          <p className="mt-1 text-muted-foreground">
            Monitor active feedback loops, evaluations, and confidence trends.
          </p>
        </div>
        <p className="text-sm text-destructive">
          Unable to load feedback loop data. Check your Supabase configuration
          in Settings.
        </p>
      </div>
    );
  }

  return <FeedbackLoopsClient initialData={pageData} />;
}
