/**
 * Reference model of the payment-event rules, kept as a unit-tested specification.
 * The authoritative implementation is the database function `set_order_payment_status`
 * (supabase/migrations/20261210000800_order_functions.sql), which the webhook route calls;
 * it records the event and changes the order in one transaction. Keep the two in step.
 * Difference: the database also allows payment_failed → cancelled.
 */
export type PaymentEvent = {
  id: string; // provider event id (idempotency key)
  type: "payment.succeeded" | "payment.failed" | "payment.refunded";
  orderNumber: string;
  amountCents: number;
  currency: "USD" | "XCG";
};

export interface PaymentEventStore {
  /** Returns false if the event id was already recorded (duplicate delivery). */
  recordEvent(event: PaymentEvent): Promise<boolean>;
  getOrder(orderNumber: string): Promise<{ number: string; totalCents: number; currency: string; status: string } | null>;
  setOrderStatus(orderNumber: string, status: "paid" | "payment_failed" | "refunded"): Promise<void>;
}

/** Order states from which a payment outcome may still be applied. */
const UNPAID = new Set(["pending", "awaiting_payment", "payment_failed"]);

export async function processPaymentEvent(store: PaymentEventStore, event: PaymentEvent): Promise<{ status: "processed" | "duplicate" | "ignored"; reason?: string }> {
  const fresh = await store.recordEvent(event);
  if (!fresh) return { status: "duplicate" };
  const order = await store.getOrder(event.orderNumber);
  if (!order) return { status: "ignored", reason: "unknown_order" };
  if (event.type === "payment.succeeded") {
    if (order.status === "paid") return { status: "ignored", reason: "already_paid" };
    // SEC-04: a cancelled or refunded order (stock already released) never flips back to paid.
    if (!UNPAID.has(order.status)) return { status: "ignored", reason: "invalid_transition" };
    if (event.amountCents !== order.totalCents || event.currency !== order.currency) return { status: "ignored", reason: "amount_mismatch" };
    await store.setOrderStatus(order.number, "paid");
  } else if (event.type === "payment.failed") {
    if (!UNPAID.has(order.status)) return { status: "ignored", reason: "invalid_transition" };
    await store.setOrderStatus(order.number, "payment_failed");
  } else if (event.type === "payment.refunded") {
    // B3 / SEC-04: only a paid order can be refunded, and only for its own amount and currency.
    if (order.status !== "paid") return { status: "ignored", reason: "invalid_transition" };
    if (event.amountCents !== order.totalCents || event.currency !== order.currency) return { status: "ignored", reason: "amount_mismatch" };
    await store.setOrderStatus(order.number, "refunded");
  }
  return { status: "processed" };
}
