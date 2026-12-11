import { beforeEach, describe, expect, it } from "vitest";
import { processPaymentEvent, type PaymentEvent, type PaymentEventStore } from "@/lib/payments/events";

type Order = { number: string; totalCents: number; currency: string; status: string };

class MemoryStore implements PaymentEventStore {
  events = new Set<string>();
  orders = new Map<string, Order>();
  statusWrites: [string, string][] = [];
  async recordEvent(e: PaymentEvent) {
    if (this.events.has(e.id)) return false;
    this.events.add(e.id);
    return true;
  }
  async getOrder(n: string) {
    const o = this.orders.get(n);
    return o ? { ...o } : null;
  }
  async setOrderStatus(n: string, status: "paid" | "payment_failed" | "refunded") {
    this.statusWrites.push([n, status]);
    const o = this.orders.get(n);
    if (o) o.status = status;
  }
}

const ev = (over: Partial<PaymentEvent> = {}): PaymentEvent => ({ id: "evt_1", type: "payment.succeeded", orderNumber: "FX-1001", amountCents: 5000, currency: "USD", ...over });

let store: MemoryStore;
beforeEach(() => {
  store = new MemoryStore();
  store.orders.set("FX-1001", { number: "FX-1001", totalCents: 5000, currency: "USD", status: "pending" });
});

describe("processPaymentEvent", () => {
  it("marks a matching order paid", async () => {
    expect(await processPaymentEvent(store, ev())).toEqual({ status: "processed" });
    expect(store.orders.get("FX-1001")!.status).toBe("paid");
    expect(store.statusWrites).toEqual([["FX-1001", "paid"]]);
  });
  it("ignores a duplicate event delivery without touching the order", async () => {
    await processPaymentEvent(store, ev());
    store.statusWrites = [];
    expect(await processPaymentEvent(store, ev())).toEqual({ status: "duplicate" });
    expect(store.statusWrites).toEqual([]);
  });
  it("ignores an unknown order", async () => {
    expect(await processPaymentEvent(store, ev({ orderNumber: "FX-404" }))).toEqual({ status: "ignored", reason: "unknown_order" });
    expect(store.statusWrites).toEqual([]);
  });
  it("ignores a second success for an already-paid order (different event id)", async () => {
    await processPaymentEvent(store, ev());
    store.statusWrites = [];
    expect(await processPaymentEvent(store, ev({ id: "evt_2" }))).toEqual({ status: "ignored", reason: "already_paid" });
    expect(store.statusWrites).toEqual([]);
  });
  it("ignores an amount mismatch", async () => {
    expect(await processPaymentEvent(store, ev({ amountCents: 4999 }))).toEqual({ status: "ignored", reason: "amount_mismatch" });
    expect(store.orders.get("FX-1001")!.status).toBe("pending");
  });
  it("ignores a currency mismatch", async () => {
    expect(await processPaymentEvent(store, ev({ currency: "XCG" }))).toEqual({ status: "ignored", reason: "amount_mismatch" });
  });
  it("payment.failed marks an unpaid order payment_failed", async () => {
    expect(await processPaymentEvent(store, ev({ type: "payment.failed" }))).toEqual({ status: "processed" });
    expect(store.orders.get("FX-1001")!.status).toBe("payment_failed");
  });
  it("payment.failed never downgrades a paid order", async () => {
    await processPaymentEvent(store, ev());
    await processPaymentEvent(store, ev({ id: "evt_late_fail", type: "payment.failed" }));
    expect(store.orders.get("FX-1001")!.status).toBe("paid");
  });
  it("payment.refunded marks a paid order refunded", async () => {
    await processPaymentEvent(store, ev());
    expect(await processPaymentEvent(store, ev({ id: "evt_r", type: "payment.refunded" }))).toEqual({ status: "processed" });
    expect(store.orders.get("FX-1001")!.status).toBe("refunded");
  });
  // BUG (Medium): a refund event is applied to an order that was never paid
  // (no status or amount check). src/lib/payments/events.ts:32-33.
  it("FIXED: payment.refunded is ignored for an order that was never paid", async () => {
    const r = await processPaymentEvent(store, ev({ id: "evt_r", type: "payment.refunded" }));
    expect(r.status).toBe("ignored");
    expect(store.orders.get("FX-1001")!.status).toBe("pending");
  });
  it("records the event id even when the event is ignored (later retries are duplicates)", async () => {
    await processPaymentEvent(store, ev({ amountCents: 1 }));
    expect(await processPaymentEvent(store, ev())).toEqual({ status: "duplicate" });
    expect(store.orders.get("FX-1001")!.status).toBe("pending");
  });
});
