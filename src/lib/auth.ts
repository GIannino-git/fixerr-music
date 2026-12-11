import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasPermission, isStaff, permissionsFor, primaryRole, type Permission, type Role } from "@/lib/rbac";
import type { TierKey } from "@/lib/membership";

export type AccountStatus = "active" | "suspended" | "deleted";

export type CurrentUser = {
  id: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  /** All roles held (staff roles from user_roles, plus registered_user / vip_member). */
  roles: Role[];
  /** Highest role, for display only. Never use it for authorization. */
  role: Role;
  status: AccountStatus;
  tier: TierKey;
  aal: "aal1" | "aal2" | null;
  mfaEnrolled: boolean;
};

/**
 * Data access layer: the single place that reads the session. Always validated by the
 * auth server (getUser), never from the cookie alone. Suspended or deleted accounts are
 * treated as signed out everywhere.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const [{ data: profile }, { data: roleRows }, { data: aalData }, { data: sub }] = await Promise.all([
    supabase.from("profiles").select("display_name, status").eq("id", user.id).maybeSingle(),
    supabase.from("user_roles").select("role_key").eq("user_id", user.id),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    supabase.from("subscriptions").select("tier, status, current_period_end").eq("user_id", user.id).in("status", ["active", "trialing"]).order("current_period_end", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const status = ((profile?.status as AccountStatus | undefined) ?? "active");
  if (status !== "active") return null;
  const tier: TierKey = sub && (!sub.current_period_end || new Date(sub.current_period_end) > new Date()) ? (sub.tier as TierKey) : "free";
  const roles = new Set<Role>(["registered_user"]);
  for (const r of roleRows ?? []) roles.add(r.role_key as Role);
  if (tier === "vip" || tier === "all_access") roles.add("vip_member");
  const list = [...roles];
  return {
    id: user.id,
    email: user.email ?? "",
    emailVerified: Boolean(user.email_confirmed_at),
    displayName: (profile?.display_name as string) || user.email?.split("@")[0] || "Member",
    roles: list,
    role: primaryRole(list),
    status,
    tier,
    aal: (aalData?.currentLevel as "aal1" | "aal2" | null) ?? null,
    mfaEnrolled: aalData?.nextLevel === "aal2",
  };
});

export async function requireUser(next = "/account"): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

/** MFA is always required for staff in production; the switch only works in development and test. */
export function mfaRequiredForStaff(): boolean {
  if (process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production") return true;
  return process.env.ADMIN_REQUIRE_MFA !== "false";
}

export function userHas(user: Pick<CurrentUser, "roles"> | null, permission: Permission): boolean {
  return Boolean(user && hasPermission(user.roles, permission));
}

export function userPermissions(user: Pick<CurrentUser, "roles"> | null): Set<Permission> {
  return permissionsFor(user?.roles);
}

export type StaffCheck =
  | { ok: true; user: CurrentUser }
  | { ok: false; reason: "not_configured" | "unauthenticated" | "forbidden" | "mfa_required" };

export async function checkStaff(permission: Permission = "dashboard.view"): Promise<StaffCheck> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, reason: "not_configured" };
  const user = await getCurrentUser();
  if (!user) return { ok: false, reason: "unauthenticated" };
  if (!isStaff(user.roles) || !hasPermission(user.roles, permission)) return { ok: false, reason: "forbidden" };
  if (mfaRequiredForStaff() && user.aal !== "aal2") return { ok: false, reason: "mfa_required" };
  return { ok: true, user };
}

export class ForbiddenError extends Error {
  constructor(public reason: Exclude<StaffCheck, { ok: true }>["reason"]) {
    super(`forbidden:${reason}`);
    this.name = "ForbiddenError";
  }
}

/** For server actions and route handlers: throws instead of redirecting. */
export async function assertPermission(permission: Permission): Promise<CurrentUser> {
  const res = await checkStaff(permission);
  if (!res.ok) throw new ForbiddenError(res.reason);
  return res.user;
}

/** Throws unless the user holds at least one of the permissions. */
export async function assertAnyPermission(...perms: Permission[]): Promise<CurrentUser> {
  let last: StaffCheck | null = null;
  for (const p of perms) {
    last = await checkStaff(p);
    if (last.ok) return last.user;
  }
  throw new ForbiddenError(last && !last.ok ? last.reason : "forbidden");
}
