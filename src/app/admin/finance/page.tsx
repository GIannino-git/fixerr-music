import Link from "next/link";
import { z } from "zod";
import { checkStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AdminHeader, Notice, Stat } from "@/components/admin/ui";

const usd = (c: number) => `USD ${(c / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const PAID = ["paid", "processing", "ready_for_pickup", "shipped", "completed"];
const query = z.object({ month: z.string().regex(/^\d{4}-\d{2}$/).optional().catch(undefined) });

/** Read-only financial report (finance.view). Refunds are made from the order itself (finance.refund + step-up). */
export default async function FinanceAdmin({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const check = await checkStaff("finance.view");
  if (!check.ok) return <Notice tone="warn">Permission required: finance.</Notice>;
  const { month } = query.parse(await searchParams);
  const now = new Date();
  const m = month ?? `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const [y, mo] = m.split("-").map(Number);
  const from = new Date(Date.UTC(y, mo - 1, 1)).toISOString();
  const to = new Date(Date.UTC(y, mo, 1)).toISOString();
  const supabase = (await createSupabaseServerClient())!;
  const { data, error } = await supabase
    .from("orders")
    .select("number, created_at, paid_at, status, currency, total_cents, total_usd_cents, discount_usd_cents, shipping_usd_cents, payment_provider")
    .gte("created_at", from).lt("created_at", to)
    .order("created_at", { ascending: false })
    .limit(2000);
  const orders = data ?? [];
  const paid = orders.filter((o) => PAID.includes(o.status));
  const refunded = orders.filter((o) => o.status === "refunded");
  const sum = (rows: typeof orders, k: "total_usd_cents" | "discount_usd_cents" | "shipping_usd_cents") => rows.reduce((a, o) => a + Number(o[k] ?? 0), 0);
  const prev = new Date(Date.UTC(y, mo - 2, 1)); const next = new Date(Date.UTC(y, mo, 1));
  const ym = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  return (
    <>
      <AdminHeader title="Finance" intro={`Orders created in ${m} (UTC). Amounts in US dollars; XCG orders are shown at the rate fixed on the order. This is a management report, not accounting records.`} />
      {error && <Notice tone="warn">Orders could not be loaded.</Notice>}
      {orders.length >= 2000 && <Notice tone="warn">Showing the first 2,000 orders only.</Notice>}
      <nav className="mb-6 flex gap-4 text-sm" aria-label="Month"><Link className="underline" href={`?month=${ym(prev)}`}>← {ym(prev)}</Link><span className="text-smoke">{m}</span><Link className="underline" href={`?month=${ym(next)}`}>{ym(next)} →</Link></nav>
      <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Paid orders" value={paid.length} />
        <Stat label="Paid revenue" value={usd(sum(paid, "total_usd_cents"))} hint="Including delivery, after discounts" />
        <Stat label="Discounts given" value={usd(sum(paid, "discount_usd_cents"))} />
        <Stat label="Refunded" value={`${refunded.length} · ${usd(sum(refunded, "total_usd_cents"))}`} />
      </div>
      <div className="overflow-x-auto border border-steel">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-coal text-xs uppercase text-smoke"><tr><th className="px-4 py-3">Order</th><th className="px-4 py-3">Created</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Provider</th><th className="px-4 py-3 text-right">Total (order currency)</th><th className="px-4 py-3 text-right">Total USD</th></tr></thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.number} className="border-t border-steel/70">
                <td className="px-4 py-3 font-mono text-xs">{o.number}</td>
                <td className="px-4 py-3 text-smoke">{String(o.created_at).slice(0, 10)}</td>
                <td className="px-4 py-3">{o.status}</td>
                <td className="px-4 py-3">{o.payment_provider}</td>
                <td className="px-4 py-3 text-right tabular-nums">{o.currency} {(Number(o.total_cents) / 100).toFixed(2)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{usd(Number(o.total_usd_cents))}</td>
              </tr>
            ))}
            {!orders.length && <tr><td colSpan={6} className="px-4 py-10 text-center text-smoke">No orders this month.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
