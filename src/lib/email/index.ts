import "server-only";
import { escapeHtml } from "@/lib/security/sanitize";
import { log } from "@/lib/log";
import { recordDelivery } from "./log";
import { renderTemplate, type EmailLocale, type EmailTemplateData, type EmailTemplateName } from "./templates";

/**
 * Transactional email abstraction. Provider: Resend (REST API) when
 * RESEND_API_KEY and EMAIL_FROM are set; otherwise nothing is sent, a log line is
 * written and the result says `sent: false` (callers must not report success).
 * Swap providers by adding an adapter in `postEmail()`.
 */
export type EmailMessage = { to: string | string[]; subject: string; text: string; replyTo?: string };
export type SendResult = { sent: boolean; id?: string; error?: string };

type Outgoing = { to: string[]; subject: string; text: string; html: string; replyTo?: string; idempotencyKey?: string };

const IDEMPOTENCY_KEY_RE = /^[A-Za-z0-9._:-]{1,256}$/;

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

async function postEmail(msg: Outgoing): Promise<SendResult> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) return { sent: false, error: "email_not_configured" };
  const headers: Record<string, string> = { Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
  if (msg.idempotencyKey) {
    if (!IDEMPOTENCY_KEY_RE.test(msg.idempotencyKey)) return { sent: false, error: "invalid_idempotency_key" };
    headers["Idempotency-Key"] = msg.idempotencyKey;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers,
      body: JSON.stringify({ from, to: msg.to, subject: msg.subject, text: msg.text, html: msg.html, reply_to: msg.replyTo }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return { sent: false, error: `provider_${res.status}` };
    const json = (await res.json()) as { id?: string };
    return { sent: true, id: json.id };
  } catch (e) {
    const timeout = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
    log.warn("email", "provider_request_failed", { error: e });
    return { sent: false, error: timeout ? "provider_timeout" : "send_failed" };
  }
}

/**
 * Plain-text send (kept for existing callers). The HTML part is the escaped text in a <pre>.
 * Prefer `deliver()` with a template for new code.
 */
export async function sendEmail(msg: EmailMessage): Promise<SendResult> {
  const to = Array.isArray(msg.to) ? msg.to : [msg.to];
  const result = await postEmail({
    to,
    subject: msg.subject,
    text: msg.text,
    html: `<pre style="font-family:system-ui,sans-serif;white-space:pre-wrap">${escapeHtml(msg.text)}</pre>`,
    replyTo: msg.replyTo,
  });
  if (result.error === "email_not_configured") log.info("email", "not_configured", { subject: msg.subject, to });
  return result;
}

export type DeliverOptions = {
  replyTo?: string;
  /** Sent as the Resend `Idempotency-Key` header: repeats with the same key are not re-sent. */
  idempotencyKey?: string;
  locale?: EmailLocale;
};

/**
 * Render a template and send it. Returns the same `{ sent, id?, error? }` as `sendEmail`;
 * `sent: false` whenever nothing was accepted by the provider. Every attempt is passed
 * to `recordDelivery()` (log line now; `email_deliveries` row once WP1 lands).
 */
export async function deliver<N extends EmailTemplateName>(
  template: N,
  to: string | string[],
  data: EmailTemplateData<N>,
  opts: DeliverOptions = {},
): Promise<SendResult> {
  const recipients = Array.isArray(to) ? to : [to];
  let rendered;
  try {
    rendered = renderTemplate(template, data, opts.locale ?? "en");
  } catch (e) {
    log.error("email", "template_render_failed", { template, error: e });
    await recordDelivery({ template, to: recipients, status: "failed", errorCode: "render_failed" });
    return { sent: false, error: "render_failed" };
  }
  const result = await postEmail({ to: recipients, ...rendered, replyTo: opts.replyTo, idempotencyKey: opts.idempotencyKey });
  await recordDelivery({
    template,
    to: recipients,
    status: result.sent ? "sent" : result.error === "email_not_configured" ? "not_configured" : "failed",
    providerId: result.id,
    errorCode: result.error,
    idempotencyKey: opts.idempotencyKey,
  });
  return result;
}

export function staffInbox(kind: "booking" | "general"): string | null {
  return (kind === "booking" ? process.env.BOOKING_NOTIFICATION_EMAIL : process.env.CONTACT_NOTIFICATION_EMAIL) || process.env.CONTACT_NOTIFICATION_EMAIL || null;
}
