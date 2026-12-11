import Link from "next/link";
import { notFound } from "next/navigation";
import { checkStaff } from "@/lib/auth";
import { getResource } from "@/lib/admin/resources";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AdminHeader, Notice } from "@/components/admin/ui";

const PAGE = 50;

function cell(v: unknown, col: string): string {
  if (v == null) return "—";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (col.endsWith("_cents") && typeof v === "number") return `$${(v / 100).toFixed(2)}`;
  if (/_at$|date/.test(col) && typeof v === "string") return v.slice(0, 16).replace("T", " ");
  return String(v).slice(0, 80);
}

export default async function ResourceList({ params, searchParams }: { params: Promise<{ resource: string }>; searchParams: Promise<{ q?: string; p?: string; deleted?: string }> }) {
  const { resource } = await params;
  const def = getResource(resource);
  if (!def) notFound();
  const check = await checkStaff(def.permission);
  if (!check.ok) return <Notice tone="warn">You do not have permission to view {def.label}.</Notice>;
  const { q, p, deleted } = await searchParams;
  const page = Math.max(0, Number(p ?? 0) || 0);
  const supabase = (await createSupabaseServerClient())!;
  let query = supabase.from(def.table).select(["id", ...def.listColumns].join(","), { count: "exact" }).order(def.orderBy.column, { ascending: def.orderBy.ascending }).range(page * PAGE, page * PAGE + PAGE - 1);
  if (q && def.searchColumn) query = query.ilike(def.searchColumn, `%${q.replace(/[%_]/g, "")}%`);
  const { data, count, error } = await query;
  const rows = (data ?? []) as unknown as Record<string, unknown>[];
  const exportable = ["newsletter_subscribers", "contact_messages", "customers"].includes(def.key);
  return (
    <>
      <AdminHeader
        title={def.label}
        intro={`${count ?? 0} records`}
        actions={<>
          {exportable && <a href={`/admin/export/${def.key}`} className="border border-steel px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] hover:border-bone">Export CSV</a>}
          {!def.readOnly && def.key !== "contact_messages" && def.key !== "newsletter_subscribers" && <Link href={`/admin/${def.key}/new`} className="bg-red px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-white">New</Link>}
        </>}
      />
      {deleted && <Notice tone="ok">Record deleted.</Notice>}
      {error && <Notice tone="warn">The records could not be loaded.</Notice>}
      {def.searchColumn && (
        <form className="mb-5 flex max-w-md gap-2" role="search"><label htmlFor="q" className="sr-only">Search</label><input id="q" name="q" defaultValue={q} placeholder={`Search ${def.searchColumn.replace("_", " ")}`} className="field" /><button className="border border-steel px-4 text-xs uppercase">Search</button></form>
      )}
      <div className="overflow-x-auto border border-steel">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-coal text-xs uppercase tracking-[0.1em] text-smoke"><tr>{def.listColumns.map((c) => <th key={c} scope="col" className="px-4 py-3 font-semibold">{c.replace(/_/g, " ")}</th>)}<th className="px-4 py-3"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={String(r.id)} className="border-t border-steel/70 hover:bg-coal/60">
                {def.listColumns.map((c) => <td key={c} className="px-4 py-3">{cell(r[c], c)}</td>)}
                <td className="px-4 py-3 text-right">{!def.readOnly && <Link href={`/admin/${def.key}/${r.id}`} className="text-red underline">Edit</Link>}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={def.listColumns.length + 1} className="px-4 py-10 text-center text-smoke">No records yet.</td></tr>}
          </tbody>
        </table>
      </div>
      {(count ?? 0) > PAGE && (
        <nav className="mt-4 flex gap-3 text-sm" aria-label="Pagination">
          {page > 0 && <Link href={`?p=${page - 1}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className="underline">← Previous</Link>}
          {(page + 1) * PAGE < (count ?? 0) && <Link href={`?p=${page + 1}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className="underline">Next →</Link>}
        </nav>
      )}
    </>
  );
}
