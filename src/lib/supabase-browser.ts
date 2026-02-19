/**
 * Browser-side Supabase client singleton.
 *
 * Uses the publishable key (not the secret key) and caches the client
 * instance to prevent multiple GoTrueClient warnings and WebSocket
 * connection churn from React strict-mode double effects.
 *
 * Import this from client components instead of calling createClient directly.
 */
import { createClient, SupabaseClient } from "@supabase/supabase-js";

let cachedBrowserClient: SupabaseClient | null = null;
let cachedUrl: string | null = null;
let cachedKey: string | null = null;

/**
 * Get or create a browser-side Supabase client.
 * Returns the same instance if called with the same url/key.
 */
export function getBrowserClient(
  supabaseUrl: string,
  supabaseKey: string
): SupabaseClient {
  if (
    cachedBrowserClient &&
    cachedUrl === supabaseUrl &&
    cachedKey === supabaseKey
  ) {
    return cachedBrowserClient;
  }

  cachedBrowserClient = createClient(supabaseUrl, supabaseKey);
  cachedUrl = supabaseUrl;
  cachedKey = supabaseKey;
  return cachedBrowserClient;
}
