import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type AmrEntry = { method: string; timestamp: number };

/** Authentication methods in the current access token, with the time each happened (seconds). */
export async function sessionAuthMethods(): Promise<AmrEntry[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];
  const { data } = await supabase.auth.getClaims();
  const amr = (data?.claims as { amr?: unknown } | undefined)?.amr;
  if (!Array.isArray(amr)) return [];
  return amr.filter((e): e is AmrEntry => typeof e === "object" && e !== null && "method" in e && "timestamp" in e);
}

/**
 * True when the user proved who they are recently, by any of `methods`, within `maxAgeSec`.
 * Used as step-up confirmation for sensitive actions (role changes, suspensions,
 * payment settings, refunds, password changes).
 */
export async function hasRecentAuth(methods: string[], maxAgeSec: number): Promise<boolean> {
  const now = Math.floor(Date.now() / 1000);
  const entries = await sessionAuthMethods();
  return entries.some((e) => methods.includes(e.method) && now - e.timestamp <= maxAgeSec);
}

/** Staff step-up: an authenticator code entered within the last 10 minutes. */
export function hasRecentMfa(maxAgeSec = 600) {
  return hasRecentAuth(["totp", "mfa/totp"], maxAgeSec);
}
