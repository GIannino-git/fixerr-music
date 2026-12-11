import Link from "next/link";
import { checkStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AdminHeader, Notice } from "@/components/admin/ui";
import { bookingStatuses, bookingStatusLabels, type BookingStatus } from "@/lib/booking";
import { cn } from "@/lib/utils";

export default async function BookingsAdmin({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const check = await checkStaff("bookings.manage");
  if (!check.ok) return <Notice tone="warn">Permission required: bookings.</Notice>;
  const { status } = await searchParams;
  const supabase = (await createSupabaseServerClient())!;
  let q = supabase.from("bookings").select("id, created_at, status, customer_name, organization, event_type, event_date, event_location, requested_service").order("created_at", { ascending: false }).limit(200);
  if (status && bookingStatuses.includes(status as BookingStatus)) q = q.eq("status", status);
  const [{ data }, { data: confirmed }] = await Promise.all([q, supabase.from("bookings").select("event_date").in("status", ["confirmed", "awaiting_deposit"])]);
  const blocked = new Set((confirmed ?? []).map((b) => String(b.event_date)));
  return (
    <>
      <AdminHeader title="Bookings" intro="Requests never confirm automatically. Move each one through the workflow explicitly." />
      <nav className="mb-6 flex flex-wrap gap-2" aria-label="Filter by status">
        <Link href="/admin/bookings" className={cn("border px-3 py-1.5 text-xs uppercase", !status ? "border-red bg-red text-white" : "border-steel")}>All</Link>
        {bookingStatuses.map((s) => <Link key={s} href={`?status=${s}`} className={cn("border px-3 py-1.5 text-xs uppercase", status === s ? "border-red bg-red text-white" : "border-steel")}>{bookingStatusLabels[s]}</Link>)}
      </nav>
      <div className="overflow-x-auto border border-steel">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-coal text-xs uppercase text-smoke"><tr><th className="px-4 py-3">Received</th><th className="px-4 py-3">Client</th><th className="px-4 py-3">Event</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Status</th><th className="px-4 py-3"><span className="sr-only">Open</span></th></tr></thead>
          <tbody>
            {(data ?? []).map((b) => (
              <tr key={b.id} className="border-t border-steel/70">
                <td className="px-4 py-3 text-smoke">{String(b.created_at).slice(0, 10)}</td>
                <td className="px-4 py-3">{b.customer_name}{b.organization ? <span className="text-smoke"> · {b.organization}</span> : null}</td>
                <td className="px-4 py-3">{b.event_type} · {b.event_location}</td>
                <td className="px-4 py-3">{b.event_date}{blocked.has(String(b.event_date)) && !["confirmed", "awaiting_deposit"].includes(b.status) && <span className="ml-2 bg-amber-500/20 px-1.5 text-[0.65rem] uppercase text-amber-200">Date conflict</span>}</td>
                <td className="px-4 py-3">{bookingStatusLabels[b.status as BookingStatus]}</td>
                <td className="px-4 py-3 text-right"><Link className="text-red underline" href={`/admin/bookings/${b.id}`}>Open</Link></td>
              </tr>
            ))}
            {!data?.length && <tr><td colSpan={6} className="px-4 py-10 text-center text-smoke">No bookings.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
