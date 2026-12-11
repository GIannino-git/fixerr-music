import Link from "next/link";
import { z } from "zod";
import { checkStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AdminHeader, Notice } from "@/components/admin/ui";

const PAGE = 100;
const query = z.object({
  action: z.string().trim().regex(/^[a-z_.]{2,80}$/).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(1000).optional().catch(1),
});

export default async function SecurityLog({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const check = await checkStaff("security.view");
  if (!check.ok) return <Notice tone="warn">Permission required: security logs.</Notice>;
  const { action, page = 1 } = query.parse(await searchParams);
  const supabase = (await createSupabaseServerClient())!;
  let req = supabase.from("audit_logs").select("id, created_at, actor_id, action, entity, entity_id, details", { count: "exact" }).order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (action) req = req.eq("action", action);
  const { data, count, error } = await req;
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const qs = (p: number) => `?${new URLSearchParams({ ...(action ? { action } : {}), page: String(p) })}`;
  return (
    <>
      <AdminHeader title="Security log" intro="Append-only record of sign-in failures, role and status changes, settings changes, refunds and other sensitive actions. Entries cannot be edited or deleted." />
      {error && <Notice tone="warn">The log could not be loaded.</Notice>}
      <form className="mb-6 flex items-end gap-3" role="search">
        <label className="text-sm">Action (exact, e.g. role.assigned)<input name="action" defaultValue={action} className="mt-1 block w-64 border border-steel bg-coal px-3 py-2" /></label>
        <button className="border border-steel px-4 py-2 text-sm">Filter</button>
      </form>
      <div className="overflow-x-auto border border-steel">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="bg-coal text-xs uppercase text-smoke"><tr><th className="px-4 py-3">Time (UTC)</th><th className="px-4 py-3">Action</th><th className="px-4 py-3">Entity</th><th className="px-4 py-3">Actor</th><th className="px-4 py-3">Details</th></tr></thead>
          <tbody>
            {(data ?? []).map((e) => (
              <tr key={e.id} className="border-t border-steel/70 align-top">
                <td className="whitespace-nowrap px-4 py-3 text-smoke">{String(e.created_at).slice(0, 19).replace("T", " ")}</td>
                <td className="px-4 py-3 font-mono text-xs">{e.action}</td>
                <td className="px-4 py-3">{e.entity}{e.entity_id ? <span className="text-smoke"> · {String(e.entity_id).slice(0, 40)}</span> : null}</td>
                <td className="px-4 py-3">{e.actor_id ? <Link className="underline" href={`/admin/users/${e.actor_id}`}>{String(e.actor_id).slice(0, 8)}</Link> : <span className="text-smoke">system</span>}</td>
                <td className="max-w-md px-4 py-3"><code className="break-all text-xs text-smoke">{JSON.stringify(e.details).slice(0, 300)}</code></td>
              </tr>
            ))}
            {!data?.length && <tr><td colSpan={5} className="px-4 py-10 text-center text-smoke">No entries.</td></tr>}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav className="mt-4 flex gap-4 text-sm" aria-label="Pages">
          {page > 1 && <Link className="underline" href={qs(page - 1)}>Newer</Link>}
          <span className="text-smoke">Page {page} of {pages}</span>
          {page < pages && <Link className="underline" href={qs(page + 1)}>Older</Link>}
        </nav>
      )}
    </>
  );
}
