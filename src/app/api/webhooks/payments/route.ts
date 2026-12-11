import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { verifyHmacSignature } from "@/lib/security/webhook";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";

/**
 * Generic payment webhook. Each provider adapter must map its own signature
 * scheme and payload to this format; until a provider is contracted, the
 * endpoint accepts only events signed with PAYMENT_WEBHOOK_SECRET
 * (header `x-fixerr-signature: t=<unix>,v1=<hmac-sha256>`).
 * - signature verified over the RAW body, constant-time, 5-minute tolerance
 * - idempotent via unique payments.provider_event_id (inside set_order_payment_status)
 * - amount/currency must match the order before it is marked paid
 */
const eventSchema = z.object({
  id: z.string().min(6).max(200),
  type: z.enum(["payment.succeeded", "payment.failed", "payment.refunded"]),
  orderNumber: z.string().regex(/^FX-[0-9]{4}-[0-9A-F]{8}$/),
  amountCents: z.number().int().nonnegative(),
  currency: z.enum(["USD", "XCG"]),
});

export async function POST(req: NextRequest) {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const raw = await req.text();
  if (raw.length > 64_000) return NextResponse.json({ error: "too_large" }, { status: 413 });
  if (!verifyHmacSignature({ rawBody: raw, header: req.headers.get("x-fixerr-signature"), secret })) {
    return NextResponse.json({ error: "invalid_signature" }, { status: 401 });
  }
  let event;
  try { event = eventSchema.parse(JSON.parse(raw)); } catch { return NextResponse.json({ error: "invalid_payload" }, { status: 400 }); }

  const svc = createSupabaseServiceClient();
  if (!svc) return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
  // SEC-04: the event record and the order status change happen in ONE database transaction.
  // The function is idempotent on provider_event_id and enforces the transition table and amount checks.
  const status = { "payment.succeeded": "paid", "payment.failed": "payment_failed", "payment.refunded": "refunded" }[event.type];
  const { data, error } = await svc.rpc("set_order_payment_status", {
    p_number: event.orderNumber,
    p_status: status,
    p_provider: process.env.PAYMENT_PROVIDER ?? "manual",
    p_provider_event_id: event.id,
    p_amount_cents: event.amountCents,
    p_currency: event.currency,
    p_raw: JSON.parse(raw),
  });
  if (error) {
    log.error("webhook", "set_order_payment_status_failed", { code: error.code });
    return NextResponse.json({ error: "processing_failed" }, { status: 500 }); // nothing was committed; the provider retries
  }
  return NextResponse.json(data, { status: 200 });
}
