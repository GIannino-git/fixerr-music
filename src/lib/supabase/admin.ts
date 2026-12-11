import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";

/**
 * Service-role client. BYPASSES ROW LEVEL SECURITY.
 * Only use in trusted server code after an explicit authorization check
 * (payment webhooks, signed download URLs, public form inserts that go
 * through server-side validation and rate limiting). Never import from a
 * Client Component — `server-only` enforces this at build time.
 */
export function createSupabaseServiceClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!publicEnv.supabaseUrl || !key) return null;
  return createClient(publicEnv.supabaseUrl, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
