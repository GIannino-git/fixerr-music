import Link from "next/link";
import { checkStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AdminHeader, Notice, Stat } from "@/components/admin/ui";
import { hasPermission } from "@/lib/rbac";
import { bookingStatusLabels, type BookingStatus } from "@/lib/booking";

type Stats = {
  visitors_30d: number; page_views_30d: number; track_plays_30d: number; video_plays_30d: number;
  popular_tracks: { track_id: string; title: string | null; plays: number }[];
  bookings_by_status: Record<string, number>;
  booking_revenue_usd_cents: number; merch_revenue_usd_cents: number; beat_revenue_usd_cents: number; membership_revenue_usd_cents: number;
  newsletter_by_month: { month: string; subscribers: number }[];
  checkout_starts_30d: number; orders_30d: number; booking_submits_30d: number;
};

const usd = (c: number) => `$${(c / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })}`;

export default async function AdminHome() {
  const check = await checkStaff("dashboard.view");
  if (!check.ok) return null;
  const canAnalytics = hasPermission(check.user.roles, "analytics.view");
  // AUTH-12: revenue figures are financial data and need finance.view, not analytics.view.
  const canFinance = hasPermission(check.user.roles, "finance.view"); // the RPC also returns null revenue without it (F6)
  const supabase = (await createSupabaseServerClient())!;
  const { data, error } = canAnalytics ? await supabase.rpc("admin_dashboard_stats") : { data: null, error: null };
  const s = data as Stats | null;
  const conv = s && s.checkout_starts_30d > 0 ? `${((s.orders_30d / s.checkout_starts_30d) * 100).toFixed(1)}%` : "—";
  return (
    <>
      <AdminHeader title="Overview" intro="Figures are calculated from data actually recorded by this website. Analytics only include visitors who consented." />
      {!canAnalytics && <Notice>Analytics are not included in your role. Use the menu to manage your modules.</Notice>}
      {error && <Notice tone="warn">Analytics are unavailable right now.</Notice>}
      {s && (
        <>
          <h2 className="eyebrow mb-3">Last 30 days</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Unique visitors" value={s.visitors_30d} hint="Consenting visitors (hashed)" />
            <Stat label="Page views" value={s.page_views_30d} />
            <Stat label="Music preview plays" value={s.track_plays_30d} />
            <Stat label="Video plays" value={s.video_plays_30d} />
            <Stat label="Booking requests" value={s.booking_submits_30d} />
            <Stat label="Orders" value={s.orders_30d} />
            <Stat label="Checkout conversion" value={conv} hint="Orders ÷ checkout starts" />
          </div>
          {canFinance && (<>
          <h2 className="eyebrow mb-3 mt-10">Revenue (all time, paid / confirmed)</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Booking revenue" value={usd(s.booking_revenue_usd_cents)} hint="Quoted amounts of confirmed/completed bookings" />
            <Stat label="Merchandise" value={usd(s.merch_revenue_usd_cents)} />
            <Stat label="Beat sales" value={usd(s.beat_revenue_usd_cents)} />
            <Stat label="Memberships" value={usd(s.membership_revenue_usd_cents)} />
          </div>
          </>)}
          <div className="mt-10 grid gap-8 lg:grid-cols-3">
            <section className="border border-steel p-5"><h2 className="font-semibold">Popular tracks</h2>
              <ol className="mt-4 space-y-2 text-sm">{s.popular_tracks.length ? s.popular_tracks.map((t) => <li key={t.track_id} className="flex justify-between"><span>{t.title ?? t.track_id}</span><span className="tabular-nums text-smoke">{t.plays}</span></li>) : <li className="text-smoke">No plays recorded yet.</li>}</ol>
            </section>
            <section className="border border-steel p-5"><h2 className="font-semibold">Bookings by status</h2>
              <ul className="mt-4 space-y-2 text-sm">{Object.keys(s.bookings_by_status).length ? Object.entries(s.bookings_by_status).map(([k, v]) => <li key={k} className="flex justify-between"><span>{bookingStatusLabels[k as BookingStatus] ?? k}</span><span className="tabular-nums">{v}</span></li>) : <li className="text-smoke">No bookings yet.</li>}</ul>
              <Link href="/admin/bookings" className="mt-4 inline-block text-sm text-red underline">Manage bookings</Link>
            </section>
            <section className="border border-steel p-5"><h2 className="font-semibold">Newsletter growth</h2>
              <ul className="mt-4 space-y-2 text-sm">{s.newsletter_by_month.length ? s.newsletter_by_month.map((m) => <li key={m.month} className="flex justify-between"><span>{m.month}</span><span className="tabular-nums">+{m.subscribers}</span></li>) : <li className="text-smoke">No confirmed subscribers yet.</li>}</ul>
            </section>
          </div>
        </>
      )}
    </>
  );
}
