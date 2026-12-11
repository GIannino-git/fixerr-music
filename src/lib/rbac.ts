/**
 * Role and permission matrix. Source of truth: docs/ROLE_PERMISSION_MATRIX.md.
 * The database seeds the same matrix (supabase/migrations) and enforces it through
 * public.has_permission() in RLS. tests/integration/role-matrix.test.ts keeps the two in sync
 * (it compares my_permissions() over HTTP with this file for every role).
 */

export const staffRoles = ["super_admin", "admin", "content_manager", "booking_manager", "store_manager", "finance_manager"] as const;
export const memberRoles = ["registered_user", "vip_member"] as const;
export const roles = [...staffRoles, ...memberRoles] as const;

export type StaffRole = (typeof staffRoles)[number];
export type MemberRole = (typeof memberRoles)[number];
export type Role = (typeof roles)[number];

/** Display names chosen by the owner (IMPLEMENTATION_PLAN §3 #12). Role keys are unchanged. */
export const roleLabels: Record<Role, string> = {
  super_admin: "Super Admin",
  admin: "Administrator",
  booking_manager: "Manager (Bookings)",
  store_manager: "Manager (Store)",
  finance_manager: "Manager (Finance)",
  content_manager: "Editor",
  vip_member: "Member (VIP)",
  registered_user: "Member",
};

export const permissions = [
  "dashboard.view",
  "analytics.view",
  "users.view",
  "users.manage",
  "admins.manage",
  "roles.manage",
  "security.view",
  "security.manage",
  "settings.manage",
  "modules.manage",
  "branding.manage",
  "content.manage",
  "media.manage",
  "music.manage",
  "videos.manage",
  "events.manage",
  "bookings.manage",
  "quotations.manage",
  "messages.manage",
  "store.manage",
  "orders.view",
  "orders.manage",
  "memberships.manage",
  "giveaways.manage",
  "newsletter.manage",
  "seo.manage",
  "translations.manage",
  "finance.view",
  "finance.refund",
] as const;
export type Permission = (typeof permissions)[number];

const ALL = permissions;

export const rolePermissions: Record<StaffRole, readonly Permission[]> = {
  super_admin: ALL,
  admin: ALL.filter((p) => !["roles.manage", "security.manage", "settings.manage", "finance.refund"].includes(p)),
  content_manager: [
    "dashboard.view", "analytics.view", "content.manage", "media.manage", "music.manage", "videos.manage",
    "memberships.manage", "giveaways.manage", "newsletter.manage", "seo.manage", "translations.manage",
  ],
  booking_manager: ["dashboard.view", "users.view", "bookings.manage", "quotations.manage", "messages.manage"],
  store_manager: ["dashboard.view", "analytics.view", "users.view", "store.manage", "orders.view", "orders.manage"],
  finance_manager: ["dashboard.view", "analytics.view", "users.view", "orders.view", "finance.view", "finance.refund"],
};

/** Roles each staff role may grant or revoke (matrix footnote 1). Nobody may change their own roles. */
export const grantableRoles: Record<StaffRole, readonly StaffRole[]> = {
  super_admin: staffRoles,
  admin: ["content_manager", "booking_manager", "store_manager"],
  content_manager: [],
  booking_manager: [],
  store_manager: [],
  finance_manager: [],
};

export function isStaffRole(r: string): r is StaffRole {
  return (staffRoles as readonly string[]).includes(r);
}

export function isStaff(userRoles: readonly string[] | null | undefined): boolean {
  return Boolean(userRoles?.some(isStaffRole));
}

export function permissionsFor(userRoles: readonly string[] | null | undefined): Set<Permission> {
  const out = new Set<Permission>();
  for (const r of userRoles ?? []) if (isStaffRole(r)) rolePermissions[r].forEach((p) => out.add(p));
  return out;
}

export function hasPermission(userRoles: readonly string[] | null | undefined, permission: Permission): boolean {
  return permissionsFor(userRoles).has(permission);
}

/** Whether an actor holding `actorRoles` may grant/revoke `target` on another account. */
export function canGrant(actorRoles: readonly string[], target: StaffRole): boolean {
  return actorRoles.some((r) => isStaffRole(r) && grantableRoles[r].includes(target));
}

/** Highest-ranked staff role, for display. */
export function primaryRole(userRoles: readonly string[]): Role {
  for (const r of roles) if (userRoles.includes(r)) return r;
  return "registered_user";
}
