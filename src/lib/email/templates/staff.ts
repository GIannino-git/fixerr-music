import { renderEmail, type EmailBlock, type EmailLocale, type RenderedEmail } from "./layout";

/** Staff-facing emails. These may contain visitor text: it is escaped by the layout. */

export type StaffInvitationData = { roleLabel: string; email: string; acceptUrl: string; expiresInHours: number };
/** Text unchanged from the original inline invitation in createStaffInvitation. */
export function staffInvitation(d: StaffInvitationData, locale: EmailLocale = "en"): RenderedEmail {
  return renderEmail({
    subject: "Your FIXERR MUSIC staff invitation",
    blocks: [
      { type: "p", text: `You have been invited to the FIXERR MUSIC admin portal as ${d.roleLabel}.` },
      {
        type: "button",
        label: "Accept invitation",
        url: d.acceptUrl,
        textLead: `1. Create an account (or sign in) with this email address: ${d.email}\n2. Set up two-factor authentication under Account → Security\n3. Open this link within ${d.expiresInHours} hours to accept:`,
      },
      { type: "p", text: "If you did not expect this, ignore this email." },
    ],
  }, locale);
}

/**
 * Notification to a staff inbox (new booking, contact message, partnership or quote
 * request, system alerts). `subject` may include visitor text; it is flattened to one line.
 */
export type AdminAlertData = {
  subject: string;
  intro?: string | null;
  fields?: Array<[label: string, value: string]>;
  /** Free text, e.g. the visitor's message. Rendered pre-formatted and escaped. */
  body?: string | null;
  /** Closing hint, e.g. "Manage in Admin → Bookings." */
  footer?: string | null;
};
export function adminAlert(d: AdminAlertData, locale: EmailLocale = "en"): RenderedEmail {
  const blocks: EmailBlock[] = [];
  if (d.intro) blocks.push({ type: "p", text: d.intro });
  if (d.fields?.length) blocks.push({ type: "fields", rows: d.fields });
  if (d.body) blocks.push({ type: "pre", text: d.body });
  if (d.footer) blocks.push({ type: "p", text: d.footer });
  return renderEmail({ subject: d.subject, blocks }, locale);
}
