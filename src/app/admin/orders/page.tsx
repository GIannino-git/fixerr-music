import { checkStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AdminHeader, Notice } from "@/components/admin/ui";
import { ActionForm } from "@/components/admin/ResourceForm";
import { changeOrderStatus } from "@/app/admin/actions";
import { formatMoney } from "@/lib/pricing";

const statuses = ["awaiting_payment", "paid", "processing", "ready_for_pickup", "shipped", "completed", "cancelled", "refunded"];

export default async function OrdersAdmin({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const check = await checkStaff("orders.view");
  if (!check.ok) return <Notice tone="warn">Permission required: orders.</Notice>;
  const { status } = await searchParams;
  const supabase = (await createSupabaseServerClient())!;
  let q = supabase.from("orders").select("id, number, created_at, status, customer_name, email, fulfillment, shipping_address, currency, total_cents, tracking, payment_provider, order_items(name, variant_name, quantity)").order("created_at", { ascending: false }).limit(100);
  if (status && statuses.includes(status)) q = q.eq("status", status);
  const { data } = await q;
  return (
    <>
      <AdminHeader title="Orders" intro="Mark manual (bank transfer / pickup) payments as paid only after funds are verified. Cancelling releases reserved stock." />
      <ul className="space-y-4">
        {(data ?? []).map((o) => (
          <li key={o.id} className="grid gap-6 border border-steel p-5 lg:grid-cols-[1fr_320px]">
            <div>
              <p className="font-semibold">{o.number} <span className="ml-2 text-xs uppercase text-smoke">{o.status.replace(/_/g, " ")}</span></p>
              <p className="text-sm text-smoke">{String(o.created_at).slice(0, 16)} · {o.customer_name} · {o.email} · {o.fulfillment.replace("_", " ")} · {o.payment_provider}</p>
              {o.shipping_address && <p className="mt-1 text-sm">{o.shipping_address}</p>}
              <ul className="mt-3 text-sm">{(o.order_items as { name: string; variant_name: string | null; quantity: number }[]).map((i, k) => <li key={k}>{i.quantity} × {i.name}{i.variant_name ? ` (${i.variant_name})` : ""}</li>)}</ul>
              <p className="mt-2 font-semibold">{formatMoney(o.total_cents, o.currency)}</p>
            </div>
            <ActionForm action={changeOrderStatus.bind(null, o.number)} submitLabel="Update" confirm="Update this order?">
              <label className="block text-sm">Status<select name="status" defaultValue={o.status} className="field mt-1">{statuses.map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}</select></label>
              <label className="block text-sm">Tracking / pickup note<input name="tracking" defaultValue={o.tracking ?? ""} className="field mt-1" /></label>
            </ActionForm>
          </li>
        ))}
        {!data?.length && <li className="border border-dashed border-steel p-10 text-center text-smoke">No orders yet.</li>}
      </ul>
    </>
  );
}
