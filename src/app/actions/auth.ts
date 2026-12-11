"use server";

import { redirect } from "next/navigation";
import { safeNext } from "@/lib/security/redirect";
import { hasRecentAuth } from "@/lib/security/session";
import { getCurrentUser } from "@/lib/auth";
import { isStaff } from "@/lib/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loginSchema, newPasswordSchema, registerSchema, resetRequestSchema } from "@/lib/validation/schemas";
import { zodFieldErrors, type ActionResult } from "@/lib/action-result";
import { rateLimit } from "@/lib/security/request";
import { audit } from "@/lib/audit";
import { siteUrl } from "@/config/site";
import { z } from "zod";
import { log } from "@/lib/log";

const NOT_CONFIGURED = { message: "Accounts are not available yet (authentication is not configured).", ok: false as const };

/** Only allow same-site relative redirects (open-redirect protection). */

export async function loginAction(input: unknown): Promise<ActionResult<{ next: string; mfa: boolean }>> {
  const parsed = loginSchema.extend({ next: z.string().optional() }).safeParse(input);
  if (!parsed.success) return { ok: false, message: "Please correct the highlighted fields.", fieldErrors: zodFieldErrors(parsed.error) };
  if (!(await rateLimit("login", 10, 600, parsed.data.email)).ok) return { ok: false, message: "Too many login attempts. Please wait 10 minutes." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NOT_CONFIGURED;
  const { data, error } = await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
  if (error || !data.user) {
    await audit({ actorId: null, action: "auth.login_failed", entity: "auth", details: { email_domain: parsed.data.email.split("@")[1] } });
    return { ok: false, message: "Incorrect email or password." }; // generic: no account enumeration
  }
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const mfa = aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2";
  await audit({ actorId: data.user.id, action: "auth.login", entity: "auth", details: { mfa_pending: mfa } });
  return { ok: true, message: "Signed in.", data: { next: safeNext(parsed.data.next), mfa } };
}

export async function registerAction(input: unknown): Promise<ActionResult> {
  if (!(await rateLimit("register", 5, 3600)).ok) return { ok: false, message: "Too many attempts. Please try again later." };
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Please correct the highlighted fields.", fieldErrors: zodFieldErrors(parsed.error) };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NOT_CONFIGURED;
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { data: { display_name: parsed.data.displayName }, emailRedirectTo: `${siteUrl}/auth/callback?next=/account` },
  });
  if (error && !/registered/i.test(error.message)) {
    // Fixed messages only: provider error text is never shown (it can change or leak details).
    if (error.code === "weak_password" || /password/i.test(error.message)) {
      const msg = "This password is not accepted. Choose a longer password that is not commonly used.";
      return { ok: false, message: msg, fieldErrors: { password: msg } };
    }
    if (error.code === "over_email_send_rate_limit" || error.status === 429) {
      return { ok: false, message: "Too many attempts. Please try again later." };
    }
    if (error.code === "signup_disabled") return { ok: false, message: "New registrations are currently closed." };
    log.warn("auth", "sign_up_failed", { code: error.code, status: error.status });
    return { ok: false, message: "Registration failed. Please try again." };
  }
  // Same response whether or not the email already exists.
  return { ok: true, message: "Check your email to confirm your account." };
}

export async function requestPasswordReset(input: unknown): Promise<ActionResult> {
  const parsed = resetRequestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Enter a valid email address.", fieldErrors: zodFieldErrors(parsed.error) };
  if (!(await rateLimit("reset", 5, 3600, parsed.data.email)).ok) return { ok: false, message: "Too many attempts. Please try again later." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NOT_CONFIGURED;
  await supabase.auth.resetPasswordForEmail(parsed.data.email, { redirectTo: `${siteUrl}/auth/callback?next=/account/reset-password` });
  return { ok: true, message: "If an account exists for that email, a reset link is on its way." };
}

/**
 * Set a new password (SEC-06 / AUTH-08). Allowed only when the user proved who they are
 * in the last 15 minutes: a recovery/invite link, a fresh sign-in or an authenticator code.
 * Staff accounts must be at AAL2. Other sessions are signed out afterwards.
 */
export async function updatePassword(input: unknown): Promise<ActionResult> {
  if (!(await rateLimit("password-update", 5, 900)).ok) return { ok: false, message: "Too many attempts. Please try again later." };
  const parsed = newPasswordSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Please correct the highlighted fields.", fieldErrors: zodFieldErrors(parsed.error) };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NOT_CONFIGURED;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: "Your reset link has expired. Please request a new one." };
  const recent = await hasRecentAuth(["recovery", "invite", "otp", "magiclink", "password", "totp", "mfa/totp"], 15 * 60);
  if (!recent) return { ok: false, message: "For your security, sign in again (or use a new reset link) before changing your password." };
  const current = await getCurrentUser();
  if (current && isStaff(current.roles) && current.aal !== "aal2") {
    return { ok: false, message: "Staff accounts must confirm with their authenticator code before changing the password." };
  }
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    log.error("auth", "password_update_failed", { code: error.code });
    return { ok: false, message: "The password could not be changed. Check that it meets the requirements and try again." };
  }
  await supabase.auth.signOut({ scope: "others" });
  await audit({ actorId: user.id, action: "auth.password_changed", entity: "auth" });
  return { ok: true, message: "Password updated. Other devices have been signed out." };
}

export async function logoutAction() {
  const supabase = await createSupabaseServerClient();
  if (supabase) await supabase.auth.signOut();
  redirect("/");
}
