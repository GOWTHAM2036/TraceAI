import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getServerEnv, isSupabaseConfigured } from "@/lib/env";

/**
 * Creates a server-side Supabase client.
 * Prefers SUPABASE_SERVICE_ROLE_KEY when available; falls back to anon key.
 * Returns null when Supabase is not configured.
 */
export function createSupabaseServerClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const { supabaseUrl, supabaseAnonKey, supabaseServiceRoleKey } = getServerEnv();
  const key =
    supabaseServiceRoleKey && !supabaseServiceRoleKey.includes("your-supabase")
      ? supabaseServiceRoleKey
      : supabaseAnonKey;

  return createClient(supabaseUrl, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
