import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let browserClient: SupabaseClient | null = null;
let browserClientKey = '';

/** Reuse one browser Auth client so Strict Mode and route updates do not create duplicates. */
export function getBrowserSupabaseClient(url: string, anonKey: string): SupabaseClient {
  const options = {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  };
  if (typeof window === 'undefined') {
    return createClient(url, anonKey, options);
  }

  const cacheKey = `${url}\n${anonKey}`;
  if (!browserClient || browserClientKey !== cacheKey) {
    browserClient = createClient(url, anonKey, options);
    browserClientKey = cacheKey;
  }
  return browserClient;
}
