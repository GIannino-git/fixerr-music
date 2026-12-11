import type { Metadata } from "next";
import Link from "next/link";
import { Download, LayoutDashboard, LogOut, ShieldCheck } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { isStaff } from "@/lib/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { logoutAction } from "@/app/actions/auth";
import { CancelSubscription } from "@/components/account/CancelSubscription";
import { AuthShell } from "@/components/auth/AuthShell";
import { formatDate } from "@/lib/utils";
import { formatMoney } from "@/lib/pricing";
import { buttonClass } from "@/components/ui/Button";

export const metadata: Metadata = { title: "Your account", description: "Your FIXERR MUSIC account: fan club membership, orders and downloads, and security settings such as two-factor authentication.", robots: { index: false } };

type OrderRow = { id: string; number: string; status: string; currency: "USD" | "XCG"; total_cents: number; created_at: string; order_items: { id: string; name: string; variant_name: string | null; quantity: number; digital: boolean }[] };

const statusLabel: Record<string, string> = { awaiting_payment: "Awaiting payment", paid: "Paid", processing: "Processing", ready_for_pickup: "Ready for pickup", shipped: "Shipped", completed: "Completed", cancelled: "Cancelled", refunded: "Refunded", payment_failed: "Payment failed" };

export default async function AccountPage() {
  if (!isSupabaseConfigured()) {
    return <AuthShell title="Account" intro="Customer accounts become available once authentication is configured."><Link href="/" className={buttonClass("outline")}>Back home</Link></AuthShell>;
  }
  const user = await requireUser("/account");
  const supabase = (await createSupabaseServerClient())!;
  const [{ data: orders }, { data: subs }] = await Promise.all([
    supabase.from("orders").select("id, number, status, currency, total_cents, created_at, order_items(id, name, variant_name, quantity, digital)").eq("user_id", user.id).order("created_at", { ascending: false }).limit(50),
    supabase.from("subscriptions").select("id, tier, status, current_period_end, cancel_at_period_end").eq("user_id", user.id).order("created_at", { ascending: false }),
  ]);
  const paidStatuses = ["paid", "processing", "ready_for_pickup", "shipped", "completed"];
  return (
    <div className="mx-auto max-w-[1100px] px-5 pb-24 pt-32 md:px-10 md:pt-40">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div><p className="eyebrow mb-3">Account</p><h1 className="display text-6xl md:text-7xl">Hi, {user.displayName}</h1><p className="mt-2 text-smoke">{user.email}</p></div>
        <div className="flex flex-wrap gap-3">
          {isStaff(user.roles) && <Link href="/admin" className={buttonClass("outline")}><LayoutDashboard className="h-4 w-4" /> Admin</Link>}
          <Link href="/account/security" className={buttonClass("outline")}><ShieldCheck className="h-4 w-4" /> Security</Link>
          <form action={logoutAction}><button className={buttonClass("ghost")}><LogOut className="h-4 w-4" /> Log out</button></form>
        </div>
      </div>

      <section className="mt-16" aria-labelledby="mem">
        <h2 id="mem" className="display mb-6 text-4xl">Membership</h2>
        <div className="border border-steel p-6">
          <p>Current tier: <strong className="uppercase">{user.tier.replace("_", " ")}</strong></p>
          {(subs ?? []).filter((s) => s.tier !== "free").map((s) => (
            <div key={s.id} className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-steel pt-4 text-sm">
              <span>{String(s.tier).replace("_", " ").toUpperCase()} · {s.status}{s.current_period_end ? ` · ${s.cancel_at_period_end ? "ends" : "renews"} ${formatDate(s.current_period_end)}` : ""}</span>
              {s.status === "active" && !s.cancel_at_period_end && <CancelSubscription id={s.id} />}
            </div>
          ))}
          <Link href="/membership" className="mt-4 inline-block text-sm text-red underline">View tiers</Link>
        </div>
      </section>

      <section className="mt-16" aria-labelledby="ord">
        <h2 id="ord" className="display mb-6 text-4xl">Orders &amp; downloads</h2>
        {!orders?.length ? <p className="text-smoke">No orders yet.</p> : (
          <ul className="space-y-4">
            {(orders as OrderRow[]).map((o) => (
              <li key={o.id} className="border border-steel p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-semibold">{o.number}</p>
                  <p className="text-sm text-smoke">{formatDate(o.created_at)} · {statusLabel[o.status] ?? o.status} · {formatMoney(o.total_cents, o.currency)}</p>
                </div>
                <ul className="mt-4 space-y-2 text-sm">
                  {o.order_items.map((it) => (
                    <li key={it.id} className="flex flex-wrap items-center justify-between gap-3">
                      <span>{it.quantity} × {it.name}{it.variant_name ? ` (${it.variant_name})` : ""}</span>
                      {it.digital && (paidStatuses.includes(o.status)
                        ? <a href={`/api/downloads/${it.id}`} className="inline-flex items-center gap-1 text-red underline"><Download className="h-4 w-4" /> Download</a>
                        : <span className="text-xs text-smoke">Download available after payment</span>)}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
