import "server-only";
import { escapeHtml } from "@/lib/security/sanitize";

/**
 * Transactional email abstraction. Provider: Resend (REST API) when
 * RESEND_API_KEY is set; otherwise messages are logged (development) and
 * reported as not sent. Swap providers by adding an adapter here.
 */
export type EmailMessage = { to: string | string[]; subject: string; text: string; replyTo?: string };

export async function sendEmail(msg: EmailMessage): Promise<{ sent: boolean; id?: string; error?: string }> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) {
    if (process.env.NODE_ENV !== "production") console.info("[email:not-configured]", msg.subject, "→", msg.to);
    return { sent: false, error: "email_not_configured" };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: Array.isArray(msg.to) ? msg.to : [msg.to],
        subject: msg.subject,
        text: msg.text,
        html: `<pre style="font-family:system-ui,sans-serif;white-space:pre-wrap">${escapeHtml(msg.text)}</pre>`,
        reply_to: msg.replyTo,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return { sent: false, error: `provider_${res.status}` };
    const json = (await res.json()) as { id?: string };
    return { sent: true, id: json.id };
  } catch (e) {
    return { sent: false, error: e instanceof Error ? e.message : "send_failed" };
  }
}

export function staffInbox(kind: "booking" | "general"): string | null {
  return (kind === "booking" ? process.env.BOOKING_NOTIFICATION_EMAIL : process.env.CONTACT_NOTIFICATION_EMAIL) || process.env.CONTACT_NOTIFICATION_EMAIL || null;
}
