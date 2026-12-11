"use server";

import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertPermission } from "@/lib/auth";
import { canGrant, roleLabels, staffRoles } from "@/lib/rbac";
import { hasRecentMfa } from "@/lib/security/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email";
import { siteUrl } from "@/config/site";
import type { AdminState } from "./actions";

const STEP_UP = "Confirm with your authenticator code first (step-up required).";

/**
 * Suspend, reactivate or delete an account. The database function enforces users.manage,
 * admins.manage for staff targets, the role hierarchy, no self-change and the
 * last-Super-Administrator rule. Here: the same permission, step-up MFA, then the
 * account's sessions are ended through the Auth admin API so suspension takes
 * effect immediately (AUTH-10).
 */
export async function setAccountStatus(userId: string, _prev: AdminState, formData: FormData): Promise<AdminState> {
  const parsed = z.object({
    userId: z.uuid(),
    status: z.enum(["active", "suspended"]),
    reason: z.string().trim().min(3, "Give a short reason").max(500),
  }).safeParse({ userId, status: formData.get("status"), reason: formData.get("reason") });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid input" };
  const actor = await assertPermission("users.manage").catch(() => null);
  if (!actor) return { ok: false, message: "Permission denied" };
  if (parsed.data.userId === actor.id) return { ok: false, message: "You cannot change your own account status." };
  if (!(await hasRecentMfa(600))) return { ok: false, message: STEP_UP };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Database not configured" };
  const { error } = await supabase.rpc("set_account_status", { p_user_id: parsed.data.userId, p_status: parsed.data.status, p_reason: parsed.data.reason });
  if (error) {
    console.error("[admin] set_account_status failed", { code: error.code, message: error.message });
    if (/last_super_admin/i.test(error.message)) return { ok: false, message: "The last active Super Administrator cannot be suspended." };
    return { ok: false, message: "The account status could not be changed." };
  }
  // End existing sessions: a ban blocks token refresh; RLS already denies a suspended account's reads.
  const svc = createSupabaseServiceClient();
  if (svc) {
    const { error: banError } = await svc.auth.admin.updateUserById(parsed.data.userId, { ban_duration: parsed.data.status === "suspended" ? "876000h" : "none" });
    if (banError) {
      console.error("[admin] auth ban update failed", { status: banError.status });
      revalidatePath(`/admin/users/${parsed.data.userId}`);
      return { ok: false, message: "Status saved, but existing sign-ins could not be ended. The database still blocks the account. Ask an administrator to check the logs." };
    }
  }
  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${parsed.data.userId}`);
  return { ok: true, message: parsed.data.status === "suspended" ? "Account suspended and signed out everywhere." : "Account reactivated." };
}

const inviteSchema = z.object({
  email: z.email().max(254).transform((e) => e.trim().toLowerCase()),
  role: z.enum(staffRoles),
});

/**
 * Invite a staff member. A random token is emailed; only its SHA-256 hash is stored.
 * The invitee must sign in with the invited email, at AAL2, to accept (accept_staff_invitation).
 */
export async function createStaffInvitation(_prev: AdminState, formData: FormData): Promise<AdminState> {
  const parsed = inviteSchema.safeParse({ email: formData.get("email"), role: formData.get("role") });
  if (!parsed.success) return { ok: false, message: "Enter a valid email address and role." };
  const actor = await assertPermission("admins.manage").catch(() => null);
  if (!actor) return { ok: false, message: "Permission denied" };
  if (!canGrant(actor.roles, parsed.data.role)) return { ok: false, message: "Your role cannot invite this role." };
  if (parsed.data.email === actor.email?.toLowerCase()) return { ok: false, message: "You cannot invite yourself." };
  if (!(await hasRecentMfa(600))) return { ok: false, message: STEP_UP };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Database not configured" };
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + 72 * 3600_000).toISOString();
  const { error } = await supabase.rpc("create_staff_invitation", { p_email: parsed.data.email, p_role_key: parsed.data.role, p_token_hash: tokenHash, p_expires_at: expiresAt });
  if (error) {
    console.error("[admin] create_staff_invitation failed", { code: error.code, message: error.message });
    return { ok: false, message: error.code === "23505" ? "An unaccepted invitation for this email and role already exists (it may have expired). Revoke it first, then invite again." : "The invitation could not be created." };
  }
  const link = `${siteUrl}/invite?token=${token}`;
  const mail = await sendEmail({
    to: parsed.data.email,
    subject: "Your FIXERR MUSIC staff invitation",
    text: `You have been invited to the FIXERR MUSIC admin portal as ${roleLabels[parsed.data.role]}.\n\n1. Create an account (or sign in) with this email address: ${parsed.data.email}\n2. Set up two-factor authentication under Account → Security\n3. Open this link within 72 hours to accept:\n${link}\n\nIf you did not expect this, ignore this email.`,
  });
  revalidatePath("/admin/invitations");
  if (!mail.sent) {
    // Not a success: the invitation exists but nobody has been told. Show the link once, so it can be passed on securely.
    return { ok: false, message: `Invitation created, but the email could not be sent (${mail.error ?? "email not configured"}). Give this one-time link to the person over a secure channel, or revoke the invitation: ${link}` };
  }
  return { ok: true, message: `Invitation sent to ${parsed.data.email}. It expires in 72 hours.` };
}

export async function revokeStaffInvitation(invitationId: string, prev: AdminState): Promise<AdminState> {
  void prev; // signature required by useActionState
  if (!z.uuid().safeParse(invitationId).success) return { ok: false, message: "Invalid invitation" };
  const actor = await assertPermission("admins.manage").catch(() => null);
  if (!actor) return { ok: false, message: "Permission denied" };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Database not configured" };
  const { error } = await supabase.rpc("revoke_staff_invitation", { p_invitation_id: invitationId });
  if (error) {
    console.error("[admin] revoke_staff_invitation failed", { code: error.code });
    return { ok: false, message: "The invitation could not be revoked." };
  }
  revalidatePath("/admin/invitations");
  return { ok: true, message: "Invitation revoked." };
}
