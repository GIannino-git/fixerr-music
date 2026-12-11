"use server";

import { createHash } from "node:crypto";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/security/request";
import { roleLabels, type Role } from "@/lib/rbac";
import type { ActionResult } from "@/lib/action-result";

/** Accept a staff invitation. The database checks email match, expiry, AAL2 and that it is unused. */
export async function acceptInvitation(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  if (!(await rateLimit("invite-accept", 10, 3600)).ok) return { ok: false, message: "Too many attempts. Please try again later." };
  const token = z.string().regex(/^[A-Za-z0-9_-]{43}$/).safeParse(formData.get("token"));
  if (!token.success) return { ok: false, message: "This invitation link is not valid." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Accounts are not available yet." };
  const { data, error } = await supabase.rpc("accept_staff_invitation", { p_token_hash: createHash("sha256").update(token.data).digest("hex") });
  if (error) {
    if (/mfa_required/.test(error.message)) return { ok: false, message: "Confirm with your authenticator code first, then accept." };
    // One message for every other case (expired, used, revoked, wrong account): no oracle.
    return { ok: false, message: "This invitation cannot be accepted. It may have expired or been used, or you are signed in with a different email address." };
  }
  return { ok: true, message: `Invitation accepted. Your role: ${roleLabels[data as Role] ?? data}. Open the admin portal to continue.` };
}
