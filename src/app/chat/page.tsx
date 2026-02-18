import { listSessions, getProjectContext, getSupabaseConfig } from "./actions";
import { ChatClient } from "./chat-client";

export default async function ChatPage() {
  let sessions;
  let context;
  let supabaseConfig;

  try {
    [sessions, context, supabaseConfig] = await Promise.all([
      listSessions(),
      getProjectContext(),
      getSupabaseConfig(),
    ]);
  } catch {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Chat</h1>
          <p className="mt-1 text-muted-foreground">
            Development chat interface with project context.
          </p>
        </div>
        <p className="text-sm text-destructive">
          Unable to load chat data. Check your Supabase configuration in Settings.
        </p>
      </div>
    );
  }

  return (
    <ChatClient
      initialSessions={sessions}
      initialContext={context}
      supabaseUrl={supabaseConfig.url}
      supabaseKey={supabaseConfig.publishableKey}
      companyId={supabaseConfig.companyId}
    />
  );
}
