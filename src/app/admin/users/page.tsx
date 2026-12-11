import Link from "next/link";
import { z } from "zod";
import { checkStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AdminHeader, Notice } from "@/components/admin/ui";
import { roleLabels, type Role } from "@/lib/rbac";
import { cn } from "@/lib/utils";

const PAGE = 50;
const query = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  status: z.enum(["active", "suspended", "deleted"]).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(1000).optional().catch(1),
});

export default async function UsersAdmin({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const check = await checkStaff("users.view");
  if (!check.ok) return <Notice tone="warn">Permission required: view users.</Notice>;
  const { q, status, page = 1 } = query.parse(await searchParams);
  const supabase = (await createSupabaseServerClient())!;
  let req = supabase
    .from("profiles")
    .select("id, email, display_name, status, created_at, user_roles(role_key)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (status) req = req.eq("status", status);
  // Strip PostgREST pattern characters so a search is always a literal substring.
  const term = q?.replace(/[%_*\\,()]/g, "");
  if (term) req = req.ilike("email", `%${term}%`);
  const { data, count, error } = await req;
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const qs = (p: number) => `?${new URLSearchParams({ ...(q ? { q } : {}), ...(status ? { status } : {}), page: String(p) })}`;
  return (
    <>
      <AdminHeader title="Users" intro="Customer and staff accounts. Roles and suspensions are changed on each user's page and are recorded in the security log." />
      {error && <Notice tone="warn">The user list could not be loaded.</Notice>}
      <form className="mb-6 flex flex-wrap items-end gap-3" role="search">
        <label className="text-sm">Email contains<input name="q" defaultValue={q} className="mt-1 block w-64 border border-steel bg-coal px-3 py-2" /></label>
        <label className="text-sm">Status
          <select name="status" defaultValue={status ?? ""} className="mt-1 block border border-steel bg-coal px-3 py-2">
            <option value="">Any</option><option value="active">Active</option><option value="suspended">Suspended</option><option value="deleted">Deleted</option>
          </select>
        </label>
        <button className="border border-steel px-4 py-2 text-sm">Filter</button>
      </form>
      <div className="overflow-x-auto border border-steel">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-coal text-xs uppercase text-smoke"><tr><th className="px-4 py-3">Email</th><th className="px-4 py-3">Name</th><th className="px-4 py-3">Roles</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Joined</th><th className="px-4 py-3"><span className="sr-only">Open</span></th></tr></thead>
          <tbody>
            {(data ?? []).map((u) => {
              const roles = ((u.user_roles as { role_key: string }[] | null) ?? []).map((r) => roleLabels[r.role_key as Role] ?? r.role_key);
              return (
                <tr key={u.id} className="border-t border-steel/70">
                  <td className="px-4 py-3">{u.email ?? "—"}</td>
                  <td className="px-4 py-3">{u.display_name ?? "—"}</td>
                  <td className="px-4 py-3">{roles.length ? roles.join(", ") : <span className="text-smoke">Registered user</span>}</td>
                  <td className={cn("px-4 py-3", u.status !== "active" && "text-amber-200")}>{u.status}</td>
                  <td className="px-4 py-3 text-smoke">{String(u.created_at).slice(0, 10)}</td>
                  <td className="px-4 py-3 text-right"><Link className="text-red underline" href={`/admin/users/${u.id}`}>Open</Link></td>
                </tr>
              );
            })}
            {!data?.length && <tr><td colSpan={6} className="px-4 py-10 text-center text-smoke">No users match.</td></tr>}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav className="mt-4 flex gap-4 text-sm" aria-label="Pages">
          {page > 1 && <Link className="underline" href={qs(page - 1)}>Previous</Link>}
          <span className="text-smoke">Page {page} of {pages}</span>
          {page < pages && <Link className="underline" href={qs(page + 1)}>Next</Link>}
        </nav>
      )}
    </>
  );
}
