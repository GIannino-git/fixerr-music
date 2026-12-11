import { checkStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AdminHeader, Notice } from "@/components/admin/ui";
import { ActionForm, StepUpNotice } from "@/components/admin/ActionForm";
import { canGrant, roleLabels, staffRoles, type Role } from "@/lib/rbac";
import { createStaffInvitation, revokeStaffInvitation } from "../staff-actions";

function state(i: { accepted_at: string | null; revoked_at: string | null; expires_at: string }) {
  if (i.accepted_at) return "Accepted";
  if (i.revoked_at) return "Revoked";
  return new Date(i.expires_at).getTime() <= Date.now() ? "Expired" : "Open";
}

export default async function InvitationsAdmin() {
  const check = await checkStaff("admins.manage");
  if (!check.ok) return <Notice tone="warn">Permission required: manage staff.</Notice>;
  const supabase = (await createSupabaseServerClient())!;
  const { data, error } = await supabase.from("staff_invitations").select("id, email, role_key, expires_at, accepted_at, revoked_at, created_at").order("created_at", { ascending: false }).limit(100);
  const invitable = staffRoles.filter((r) => canGrant(check.user.roles, r));
  return (
    <>
      <AdminHeader title="Staff invitations" intro="Invite staff by email. The person must sign in with that exact email and have two-factor authentication on before the invitation can be accepted. Links expire after 72 hours." />
      {error && <Notice tone="warn">Invitations could not be loaded.</Notice>}
      <section className="mb-10 max-w-md border border-steel p-5">
        <h2 className="mb-3 font-semibold">New invitation</h2>
        <StepUpNotice next="/admin/invitations" />
        <div className="mt-3">
          <ActionForm action={createStaffInvitation} submitLabel="Send invitation">
            <label className="block text-sm">Email<input name="email" type="email" required maxLength={254} autoComplete="off" className="mt-1 block w-full border border-steel bg-coal px-3 py-2" /></label>
            <label className="block text-sm">Role<select name="role" className="mt-1 block w-full border border-steel bg-coal px-3 py-2">{invitable.map((r) => <option key={r} value={r}>{roleLabels[r]}</option>)}</select></label>
          </ActionForm>
        </div>
      </section>
      <div className="overflow-x-auto border border-steel">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-coal text-xs uppercase text-smoke"><tr><th className="px-4 py-3">Email</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">State</th><th className="px-4 py-3">Expires</th><th className="px-4 py-3"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {(data ?? []).map((i) => (
              <tr key={i.id} className="border-t border-steel/70 align-top">
                <td className="px-4 py-3">{i.email}</td>
                <td className="px-4 py-3">{roleLabels[i.role_key as Role] ?? i.role_key}</td>
                <td className="px-4 py-3">{state(i)}</td>
                <td className="px-4 py-3 text-smoke">{String(i.expires_at).slice(0, 16).replace("T", " ")} UTC</td>
                <td className="px-4 py-3">{!i.accepted_at && !i.revoked_at && <ActionForm action={revokeStaffInvitation.bind(null, i.id)} submitLabel="Revoke" tone="danger" confirm="Revoke this invitation?" />}</td>
              </tr>
            ))}
            {!data?.length && <tr><td colSpan={5} className="px-4 py-10 text-center text-smoke">No invitations yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
