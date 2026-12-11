import "server-only";
import { createHash } from "node:crypto";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { log, maskEmails } from "@/lib/log";

/**
 * Persistent application error log (`public.app_errors`, WP1; kept 90 days).
 *
 * TODO(WP1): `app_errors` is created by the database-architect's migration. Until it
 * exists, `recordAppError()` is NOT called anywhere; wire it into
 * src/instrumentation.ts `onRequestError` (and `withRoute`) once the table is live
 * and the generated types include it.
 *
 * Contract: never throws, never blocks the caller for long, and stores no raw
 * personal data (the user ID is hashed, the message is email-masked and cut short).
 */
export type AppErrorRecord = {
  level: "error" | "warn";
  scope: string;
  code: string;
  message?: string;
  requestId?: string;
  path?: string;
  userId?: string;
  digest?: string;
};

/** Salted SHA-256 of a user ID, so errors can be grouped per user without storing the ID. */
export function hashUserId(userId: string): string {
  const salt = process.env.IP_HASH_SALT || "dev-only-salt";
  return createHash("sha256").update(`${salt}:user:${userId}`).digest("hex").slice(0, 32);
}

const cut = (s: string | undefined, n: number) => (s ? s.slice(0, n) : null);

/** Insert one row into app_errors. Returns true when written; false (and no throw) otherwise. */
export async function recordAppError(rec: AppErrorRecord): Promise<boolean> {
  try {
    const svc = createSupabaseServiceClient();
    if (!svc) return false;
    const { error } = await svc.from("app_errors").insert({
      level: rec.level,
      scope: rec.scope.slice(0, 80),
      code: rec.code.slice(0, 80),
      message: rec.message ? cut(maskEmails(rec.message), 500) : null,
      request_id: cut(rec.requestId, 128),
      path: cut(rec.path?.split("?")[0], 300),
      user_id_hash: rec.userId ? hashUserId(rec.userId) : null,
      digest: cut(rec.digest, 64),
    });
    if (error) {
      log.debug("app_errors", "write_failed", { code: error.code });
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
