import "server-only";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { clientIp, hashIp } from "@/lib/security/request";
import { log } from "@/lib/log";

/** Append-only audit log (no update/delete policies exist on audit_logs). */
/** Returns true when the entry was written. */
export async function audit(entry: { actorId: string | null; action: string; entity: string; entityId?: string | null; details?: Record<string, unknown> }) {
  const svc = createSupabaseServiceClient();
  if (!svc) return false;
  const ip = await clientIp().catch(() => "unknown");
  // Direct inserts are refused by the database; the definer function validates and appends.
  const { error } = await svc.rpc("write_audit_log_as", {
    p_actor_id: entry.actorId,
    p_action: entry.action,
    p_entity: entry.entity,
    p_entity_id: entry.entityId ?? null,
    p_meta: entry.details ?? {},
    p_ip_hash: hashIp(ip),
  });
  if (error) {
    log.error("audit", "write_failed", { code: error.code, action: entry.action });
    return false;
  }
  return true;
}
