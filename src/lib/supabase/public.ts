import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv, isSupabaseConfigured } from "@/lib/env";

/**
 * Anonymous Supabase client with no user session and no cookies (RLS applies as `anon`).
 * For public reads that do not depend on the visitor: health checks and, later,
 * cached public content (`unstable_cache`). Returns null when Supabase is not configured.
 */
export function createSupabasePublicClient() {
  if (!isSupabaseConfigured()) return null;
  return createClient(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
