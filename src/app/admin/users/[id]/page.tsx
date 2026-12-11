import { notFound } from "next/navigation";
import { z } from "zod";
import { checkStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AdminHeader, Notice } from "@/components/admin/ui";
import { ActionForm, StepUpNotice } from "@/components/admin/ActionForm";
import { canGrant, hasPermission, roleLabels, staffRoles, type Role, type StaffRole } from "@/lib/rbac";
import { grantStaffRole, revokeStaffRole } from "../../actions";
import { setAccountStatus } from "../../staff-actions";

export default async function UserDetail({ params }: { params: Promise<{ id: string }> }) {
  const check = await checkStaff("users.view");
  if (!check.ok) return <Notice tone="warn">Permission required: view users.</Notice>;
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = (await createSupabaseServerClient())!;
  const [{ data: profile }, { data: history }] = await Promise.all([
    supabase.from("profiles").select("id, email, display_name, status, status_reason, created_at, user_roles(role_key, granted_at)").eq("id", id).maybeSingle(),
    supabase.from("account_status_history").select("from_status, to_status, reason, created_at").eq("user_id", id).order("created_at", { ascending: false }).limit(20),
  ]);
  if (!profile) notFound();
  const actor = check.user;
  const isSelf = actor.id === profile.id;
  const held = ((profile.user_roles as { role_key: string }[] | null) ?? []).map((r) => r.role_key as Role);
  const canManageUsers = hasPermission(actor.roles, "users.manage") && !isSelf;
  const canManageRoles = hasPermission(actor.roles, "admins.manage") && !isSelf;
  const isStaffRoleKey = (r: Role): r is StaffRole => (staffRoles as readonly string[]).includes(r);
  const grantable = staffRoles.filter((r) => canGrant(actor.roles, r) && !held.includes(r));
  const revocable = held.filter(isStaffRoleKey).filter((r) => canGrant(actor.roles, r));
  const here = `/admin/users/${profile.id}`;
  return (
    <>
      <AdminHeader title={profile.display_name ?? profile.email ?? "User"} intro={`${profile.email ?? ""} · joined ${String(profile.created_at).slice(0, 10)}`} />
      {isSelf && <Notice>This is your own account. Nobody can change their own roles or status.</Notice>}
      <section className="mb-8 grid gap-4 md:grid-cols-2">
        <div className="border border-steel p-5">
          <h2 className="font-semibold">Roles</h2>
          <p className="mt-2 text-sm">{held.length ? held.map((r) => roleLabels[r] ?? r).join(", ") : "Registered user (no staff role)"}</p>
          {canManageRoles && (grantable.length > 0 || revocable.length > 0) && (
            <div className="mt-4 space-y-4">
              <StepUpNotice next={here} />
              {grantable.length > 0 && (
                <ActionForm action={grantStaffRole.bind(null, profile.id)} submitLabel="Grant role" confirm="Grant this staff role?">
                  <label className="block text-sm">Role<select name="role" className="mt-1 block border border-steel bg-coal px-3 py-2">{grantable.map((r) => <option key={r} value={r}>{roleLabels[r]}</option>)}</select></label>
                </ActionForm>
              )}
              {revocable.length > 0 && (
                <ActionForm action={revokeStaffRole.bind(null, profile.id)} submitLabel="Revoke role" tone="danger" confirm="Revoke this staff role?">
                  <label className="block text-sm">Role<select name="role" className="mt-1 block border border-steel bg-coal px-3 py-2">{revocable.map((r) => <option key={r} value={r}>{roleLabels[r]}</option>)}</select></label>
                </ActionForm>
              )}
            </div>
          )}
        </div>
        <div className="border border-steel p-5">
          <h2 className="font-semibold">Account status</h2>
          <p className="mt-2 text-sm">{profile.status}{profile.status_reason ? <span className="text-smoke"> · {profile.status_reason}</span> : null}</p>
          {canManageUsers && profile.status !== "deleted" && (
            <div className="mt-4 space-y-3">
              <StepUpNotice next={here} />
              <ActionForm action={setAccountStatus.bind(null, profile.id)} submitLabel={profile.status === "active" ? "Suspend account" : "Reactivate account"} tone={profile.status === "active" ? "danger" : "default"} confirm={profile.status === "active" ? "Suspend this account and sign it out everywhere?" : "Reactivate this account?"}>
                <input type="hidden" name="status" value={profile.status === "active" ? "suspended" : "active"} />
                <label className="block text-sm">Reason (recorded)<input name="reason" required minLength={3} maxLength={500} className="mt-1 block w-full border border-steel bg-coal px-3 py-2" /></label>
              </ActionForm>
            </div>
          )}
        </div>
      </section>
      <section>
        <h2 className="mb-3 font-semibold">Status history</h2>
        <ul className="space-y-1 text-sm text-smoke">
          {(history ?? []).map((h, i) => <li key={i}>{String(h.created_at).slice(0, 16).replace("T", " ")} · {h.from_status ?? "new"} → {h.to_status}{h.reason ? ` · ${h.reason}` : ""}</li>)}
          {!history?.length && <li>No changes recorded.</li>}
        </ul>
      </section>
    </>
  );
}
