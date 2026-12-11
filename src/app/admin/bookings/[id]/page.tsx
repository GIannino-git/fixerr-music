import Link from "next/link";
import { notFound } from "next/navigation";
import { checkStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AdminHeader, Notice } from "@/components/admin/ui";
import { ActionForm } from "@/components/admin/ResourceForm";
import { addBookingNote, changeBookingStatus } from "@/app/admin/actions";
import { allowedTransitions, bookingStatusLabels, type BookingStatus } from "@/lib/booking";

export default async function BookingDetail({ params }: { params: Promise<{ id: string }> }) {
  const check = await checkStaff("bookings.manage");
  if (!check.ok) return <Notice tone="warn">Permission required: bookings.</Notice>;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = (await createSupabaseServerClient())!;
  const [{ data: b }, { data: history }, { data: notes }] = await Promise.all([
    supabase.from("bookings").select("*").eq("id", id).maybeSingle(),
    supabase.from("booking_status_history").select("*").eq("booking_id", id).order("created_at", { ascending: false }),
    supabase.from("booking_notes").select("*").eq("booking_id", id).order("created_at", { ascending: false }),
  ]);
  if (!b) notFound();
  const { data: sameDay } = await supabase.from("bookings").select("id, status").eq("event_date", b.event_date).neq("id", id).in("status", ["confirmed", "awaiting_deposit"]);
  const { data: sameDayEvents } = await supabase.from("events").select("title").gte("starts_at", `${b.event_date}T00:00:00-04:00`).lte("starts_at", `${b.event_date}T23:59:59-04:00`);
  const next = allowedTransitions(b.status as BookingStatus);
  const rows: [string, unknown][] = [["Client", b.customer_name], ["Organisation", b.organization], ["Email", b.email], ["WhatsApp", b.whatsapp], ["Event type", b.event_type], ["Date", b.event_date], ["Location", b.event_location], ["Venue", b.venue], ["Audience", b.estimated_audience], ["Budget", b.budget], ["Service", b.requested_service], ["Quoted (USD)", b.quoted_amount_usd_cents != null ? (b.quoted_amount_usd_cents / 100).toFixed(2) : null]];
  return (
    <>
      <AdminHeader title={`Booking — ${b.customer_name}`} intro={`Status: ${bookingStatusLabels[b.status as BookingStatus]}`} actions={<Link href="/admin/bookings" className="border border-steel px-4 py-2 text-xs uppercase">Back</Link>} />
      {(sameDay?.length || sameDayEvents?.length) ? <Notice tone="warn">Availability: {sameDay?.length ? `${sameDay.length} other confirmed/deposit-pending booking(s)` : ""}{sameDay?.length && sameDayEvents?.length ? " and " : ""}{sameDayEvents?.length ? `event(s): ${sameDayEvents.map((e) => e.title).join(", ")}` : ""} on this date.</Notice> : <Notice tone="ok">No conflicting bookings or events on {b.event_date}.</Notice>}
      <div className="grid gap-10 xl:grid-cols-[1fr_420px]">
        <div>
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">{rows.map(([k, v]) => <div key={k}><dt className="eyebrow text-[0.6rem]">{k}</dt><dd className="mt-0.5 text-sm">{v == null || v === "" ? "—" : String(v)}</dd></div>)}</dl>
          {b.details && <div className="mt-6"><p className="eyebrow text-[0.6rem]">Details</p><p className="mt-1 whitespace-pre-wrap text-sm text-bone/80">{b.details}</p></div>}
          <section className="mt-10"><h2 className="font-semibold">Internal notes</h2>
            <div className="mt-4"><ActionForm action={addBookingNote.bind(null, id)} submitLabel="Add note"><label htmlFor="note" className="sr-only">Note</label><textarea id="note" name="note" rows={3} className="field" /></ActionForm></div>
            <ul className="mt-6 space-y-3">{(notes ?? []).map((n) => <li key={n.id} className="border-l-2 border-steel pl-3 text-sm"><span className="text-xs text-smoke">{String(n.created_at).slice(0, 16)}</span><p className="whitespace-pre-wrap">{n.note}</p></li>)}</ul>
          </section>
        </div>
        <aside className="space-y-8">
          <section className="border border-steel p-5">
            <h2 className="font-semibold">Change status</h2>
            {next.length === 0 ? <p className="mt-2 text-sm text-smoke">This booking is closed.</p> : (
              <div className="mt-4"><ActionForm action={changeBookingStatus.bind(null, id)} submitLabel="Update status">
                <label className="block text-sm">New status<select name="status" className="field mt-1" required>{next.map((s) => <option key={s} value={s}>{bookingStatusLabels[s]}</option>)}</select></label>
                <label className="block text-sm">Quoted amount (USD, optional)<input name="quoted_amount_usd" type="number" step="0.01" min="0" className="field mt-1" /></label>
                <label className="block text-sm">Note (optional)<textarea name="note" rows={2} className="field mt-1" /></label>
              </ActionForm></div>
            )}
          </section>
          <section><h2 className="font-semibold">Status history</h2>
            <ol className="mt-3 space-y-2 text-sm">{(history ?? []).map((h) => <li key={h.id} className="border-l-2 border-red/60 pl-3"><span className="text-xs text-smoke">{String(h.created_at).slice(0, 16)}</span> — {h.from_status ? `${h.from_status} → ` : ""}{h.to_status}</li>)}</ol>
          </section>
        </aside>
      </div>
    </>
  );
}
