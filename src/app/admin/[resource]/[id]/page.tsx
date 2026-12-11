import Link from "next/link";
import { notFound } from "next/navigation";
import { checkStaff } from "@/lib/auth";
import { getResource } from "@/lib/admin/resources";
import { toInputValue } from "@/lib/admin/coerce";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AdminHeader, Notice } from "@/components/admin/ui";
import { ActionForm, DeleteButton, ResourceForm } from "@/components/admin/ResourceForm";
import { announceWinner, approveGiveawayRules, deleteResource, drawGiveawayWinner, saveResource } from "@/app/admin/actions";
import { hasPermission } from "@/lib/rbac";

export default async function ResourceEdit({ params, searchParams }: { params: Promise<{ resource: string; id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const { resource, id } = await params;
  const def = getResource(resource);
  if (!def || def.readOnly) notFound();
  const check = await checkStaff(def.permission);
  if (!check.ok) return <Notice tone="warn">You do not have permission to edit {def.label}.</Notice>;
  const isNew = id === "new";
  if (!isNew && !/^[0-9a-z_-]{2,64}$/i.test(id)) notFound();
  const supabase = (await createSupabaseServerClient())!;
  let record: Record<string, unknown> = {};
  if (!isNew) {
    const { data } = await supabase.from(def.table).select("*").eq("id", id).maybeSingle();
    if (!data) notFound();
    record = data;
  }
  const values = Object.fromEntries(def.fields.map((f) => [f.name, f.type === "boolean" ? Boolean(record[f.name]) : toInputValue(f, record[f.name])]));
  const save = saveResource.bind(null, def.key, isNew ? null : id);
  const { saved } = await searchParams;

  let giveawayExtras = null;
  if (def.key === "giveaways" && !isNew) {
    const [{ count }, { data: log }] = await Promise.all([
      supabase.from("giveaway_entries").select("id", { count: "exact", head: true }).eq("giveaway_id", id),
      supabase.from("giveaway_audit").select("created_at, action, details").eq("giveaway_id", id).order("created_at", { ascending: false }).limit(20),
    ]);
    const isAdmin = hasPermission(check.user.roles, "settings.manage");
    giveawayExtras = (
      <section className="mt-12 grid gap-8 border-t border-steel pt-8 lg:grid-cols-2">
        <div className="space-y-6">
          <h2 className="text-xl font-semibold">Rules approval &amp; winner</h2>
          <p className="text-sm text-smoke">Entries: {count ?? 0}. Rules approved: {record.rules_approved_at ? String(record.rules_approved_at).slice(0, 16) : "not yet"}</p>
          {!record.rules_approved_at && (isAdmin ? <form action={approveGiveawayRules.bind(null, id)}><button className="border border-emerald-500 px-4 py-2 text-xs uppercase text-emerald-300">Approve rules (administrator)</button></form> : <Notice tone="warn">An administrator must approve the rules before publishing.</Notice>)}
          <ActionForm action={drawGiveawayWinner.bind(null, id)} submitLabel="Draw winner(s)" confirm="Draw winners now? This is recorded in the audit log.">
            <label className="text-sm">Number of winners <input name="count" type="number" min={1} max={10} defaultValue={1} className="field mt-1 w-28" /></label>
          </ActionForm>
          <ActionForm action={announceWinner.bind(null, id)} submitLabel="Announce winner publicly">
            <label className="block text-sm">Public display name (e.g. &ldquo;Maria S.&rdquo;)<input name="display" className="field mt-1" /></label>
          </ActionForm>
        </div>
        <div>
          <h2 className="text-xl font-semibold">Audit history</h2>
          <ul className="mt-4 space-y-2 text-sm">{(log ?? []).map((l, i) => <li key={i} className="border-l-2 border-steel pl-3"><span className="text-smoke">{String(l.created_at).slice(0, 16)}</span> — {l.action}</li>)}{!log?.length && <li className="text-smoke">No actions yet.</li>}</ul>
        </div>
      </section>
    );
  }

  return (
    <>
      <AdminHeader title={isNew ? `New — ${def.label}` : `Edit — ${def.label}`} intro={isNew ? undefined : `ID: ${id}`} actions={<Link href={`/admin/${def.key}`} className="border border-steel px-4 py-2 text-xs uppercase">Back</Link>} />
      {saved && <Notice tone="ok">Created.</Notice>}
      <ResourceForm fields={def.fields} values={values} action={save} />
      {!isNew && def.allowDelete && <div className="mt-12 border-t border-steel pt-6"><DeleteButton action={deleteResource.bind(null, def.key, id)} /></div>}
      {giveawayExtras}
    </>
  );
}
