"use server";

import { randomBytes } from "node:crypto";
import { checkoutSchema } from "@/lib/validation/schemas";
import { zodFieldErrors, type ActionResult } from "@/lib/action-result";
import { rateLimit } from "@/lib/security/request";
import { getBeatLicenses, getBeats, getProducts, ContentUnavailableError } from "@/lib/content/repo";
import { getSiteSettings } from "@/lib/settings";
import { priceCart } from "@/lib/cart-pricing";
import { convertCents, type DiscountCode } from "@/lib/pricing";
import { activeProvider } from "@/lib/payments";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { insertRow, StorageUnavailableError } from "@/lib/store/submissions";
import { getCurrentUser } from "@/lib/auth";
import { deliver } from "@/lib/email";
import { log } from "@/lib/log";
import { contentSource } from "@/lib/env";
import { cleanText } from "@/lib/security/sanitize";

export type OrderResult = { orderNumber: string; totalLabel: string; emailSent: boolean; payment: { type: "instructions"; instructions: string } | { type: "redirect"; url: string } };

function orderNumber() {
  const d = new Date();
  return `FX-${d.getUTCFullYear().toString().slice(2)}${String(d.getUTCMonth() + 1).padStart(2, "0")}-${randomBytes(4).toString("hex").toUpperCase()}`;
}

async function findDiscount(code: string | undefined): Promise<DiscountCode | null> {
  if (!code) return null;
  if (contentSource() === "demo") {
    // Demo-only code for testing the discount flow. Never present with a real database.
    return code === "PREVIEW10" ? { code, type: "percent", value: 10, active: true } : null;
  }
  const svc = createSupabaseServiceClient();
  if (!svc) return null;
  const { data } = await svc.from("discount_codes").select("*").eq("code", code).maybeSingle();
  if (!data) return null;
  return { code: data.code, type: data.type, value: data.value, active: data.active, startsAt: data.starts_at, endsAt: data.ends_at, minSubtotalCents: data.min_subtotal_cents, maxRedemptions: data.max_redemptions, redemptions: data.redemptions };
}

export async function placeOrder(input: unknown): Promise<ActionResult<OrderResult>> {
  const settings = await getSiteSettings();
  if (!settings.features.shop && !settings.features.beats) return { ok: false, message: "The store is currently closed." };
  if (!(await rateLimit("checkout", 6, 600)).ok) return { ok: false, message: "Too many attempts. Please wait a few minutes." };
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Please correct the highlighted fields.", fieldErrors: zodFieldErrors(parsed.error) };
  const v = parsed.data;
  if (v.website) return { ok: false, message: "Unable to process order." };

  let catalogue;
  try {
    catalogue = await Promise.all([getProducts(), getBeats(), getBeatLicenses(), getCurrentUser(), findDiscount(v.discountCode)]);
  } catch (e) {
    if (e instanceof ContentUnavailableError) return { ok: false, message: "Checkout is temporarily unavailable. Please try again later." };
    throw e;
  }
  const [products, beats, licenses, user, discount] = catalogue;
  const lines = v.lines.filter((l) => (l.kind === "product" ? settings.features.shop : settings.features.beats));
  const priced = priceCart({ lines, products, beats, licenses, fulfillment: v.fulfillment, settings, discount });
  if (v.discountCode && !discount) priced.errors.push("Discount code not recognised");
  if (priced.items.length === 0 || priced.errors.length) {
    return { ok: false, message: priced.errors.join(". ") || "Your cart is empty." };
  }
  // Digital products require an account so downloads can be bound to the buyer.
  if (priced.items.some((i) => i.digital) && !user) {
    return { ok: false, message: "Please log in or create an account to purchase digital downloads and beat licences — they are delivered to your account." };
  }

  const number = orderNumber();
  const totalCents = convertCents(priced.totalUsdCents, v.currency, settings.currency.xcgPerUsd);
  const payload = {
    number,
    user_id: user?.id ?? null,
    email: v.email,
    customer_name: cleanText(v.name, 120),
    phone: v.phone || null,
    fulfillment: v.fulfillment,
    shipping_address: v.fulfillment === "pickup" ? null : cleanText(v.address ?? "", 500),
    currency: v.currency,
    exchange_rate: v.currency === "XCG" ? settings.currency.xcgPerUsd : 1,
    subtotal_usd_cents: priced.subtotalUsdCents,
    discount_usd_cents: priced.discountUsdCents,
    shipping_usd_cents: priced.shippingUsdCents,
    total_usd_cents: priced.totalUsdCents,
    total_cents: totalCents,
    discount_code: discount?.code ?? null,
    payment_provider: activeProvider(settings.features.livePayments).key,
    items: priced.items.map((i) => ({ kind: i.kind, ref_id: i.refId, license_id: i.licenseId ?? null, name: i.name, variant_name: i.variantName ?? null, unit_usd_cents: i.unitUsdCents, quantity: i.quantity, digital: i.digital })),
  };

  // Atomic: stock decrement, exclusive-beat reservation, order + items in ONE transaction (SQL function).
  const svc = createSupabaseServiceClient();
  if (svc) {
    const { error } = await svc.rpc("create_order", { p_order: payload });
    if (error) {
      // Stable error prefixes from create_order (supabase/migrations/…000800_order_functions.sql).
      const m = error.message;
      const msg = /^(out_of_stock|beat_unavailable)/.test(m) ? "Some items just sold out. Please review your cart."
        : /^price_mismatch/.test(m) ? "Prices or delivery costs have changed. Please refresh the page and check your order again."
        : /^discount_(invalid|exhausted)/.test(m) ? "That discount code is no longer valid."
        : "We couldn't place your order. Please try again.";
      log.error("checkout", "create_order_failed", { code: error.code, reason: m.split(":")[0] });
      return { ok: false, message: msg };
    }
  } else {
    try {
      await insertRow("orders", { ...payload, status: "awaiting_payment" });
    } catch (e) {
      if (e instanceof StorageUnavailableError) return { ok: false, message: "Checkout is not available yet." };
      return { ok: false, message: "We couldn't place your order." };
    }
  }

  const provider = activeProvider(settings.features.livePayments);
  const payment = await provider.createPayment({ id: number, number, totalCents, currency: v.currency, email: v.email });
  const totalLabel = v.currency === "XCG" ? `XCG ${(totalCents / 100).toFixed(2)}` : `USD ${(totalCents / 100).toFixed(2)}`;
  const email = await deliver("orderReceived", v.email, {
    orderNumber: number,
    items: priced.items.map((i) => ({ quantity: i.quantity, name: i.name, variantName: i.variantName ?? null })),
    totalLabel,
    paymentInstructions: payment.type === "instructions" ? payment.instructions : null,
  }, { idempotencyKey: `order-received-${number}` });
  return {
    ok: true,
    message: "Order placed.",
    data: { orderNumber: number, totalLabel, emailSent: email.sent, payment: payment.type === "instructions" ? { type: "instructions", instructions: payment.instructions } : { type: "redirect", url: payment.url } },
  };
}
