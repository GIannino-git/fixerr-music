/**
 * Environment helpers. Public values only here; server secrets are read in
 * server-only modules (see src/lib/supabase/admin.ts, src/lib/email, src/lib/payments).
 */
export const publicEnv = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
};

export function isSupabaseConfigured(): boolean {
  return Boolean(publicEnv.supabaseUrl && publicEnv.supabaseAnonKey);
}

/**
 * Demo content (clearly labelled placeholders) is shown when Supabase is not
 * configured, or when CONTENT_SOURCE=demo. Production deployments must set
 * CONTENT_SOURCE=supabase.
 */
export function contentSource(): "demo" | "supabase" {
  if (process.env.CONTENT_SOURCE === "demo") return "demo";
  return isSupabaseConfigured() ? "supabase" : "demo";
}

/**
 * In-memory storage for form submissions is ONLY for local development and
 * automated tests. It is refused on any Vercel production deployment.
 */
export function memoryStoreAllowed(): boolean {
  if (process.env.VERCEL_ENV === "production") return false;
  return process.env.ALLOW_MEMORY_STORE === "true" || process.env.NODE_ENV === "development";
}
