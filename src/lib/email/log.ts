import "server-only";
import { createHash } from "node:crypto";
import { log, maskEmails } from "@/lib/log";

/**
 * Email delivery log (`public.email_deliveries`, WP1; masked recipient plus hash, kept 12 months).
 *
 * TODO(WP1): `email_deliveries` does not exist yet. Until the database-architect's
 * migration lands and the generated types include it, `recordDelivery()` only writes a
 * structured log line and performs NO database write. When the table exists, insert:
 *   template, recipient_masked, recipient_hash, status, provider_message_id, error_code,
 *   idempotency_key (column names per the WP1 brief), via the service client, and keep
 *   the no-throw contract below.
 */
export type DeliveryRecord = {
  template: string;
  to: string | string[];
  status: "sent" | "failed" | "not_configured";
  providerId?: string;
  errorCode?: string;
  idempotencyKey?: string;
};

/** `jane@example.com` → `j***@example.com`. */
export function maskRecipient(email: string): string {
  return maskEmails(email.trim());
}

/** Salted SHA-256 of the address, so the delivery log can be searched by exact address without storing it. */
export function hashRecipient(email: string): string {
  const salt = process.env.IP_HASH_SALT || "dev-only-salt";
  return createHash("sha256").update(`${salt}:email:${email.trim().toLowerCase()}`).digest("hex").slice(0, 32);
}

/** Never throws. Safe to call whether or not the table exists. */
export async function recordDelivery(rec: DeliveryRecord): Promise<void> {
  try {
    const recipients = (Array.isArray(rec.to) ? rec.to : [rec.to]).map(maskRecipient);
    const level = rec.status === "failed" ? "warn" : "info";
    log[level]("email", `delivery_${rec.status}`, {
      template: rec.template,
      recipients,
      providerId: rec.providerId,
      errorCode: rec.errorCode,
      idempotent: Boolean(rec.idempotencyKey),
    });
  } catch {
    // Logging must never break the caller.
  }
}
