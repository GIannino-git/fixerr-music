import { bookingStatusLabels, type BookingStatus } from "@/lib/booking";
import { renderEmail, type EmailLocale, type RenderedEmail } from "./layout";

/**
 * Customer-facing transactional emails. Copy rules: plain and factual, no
 * marketing language, no claims about the artist, no exclamation marks.
 * Templates that go to an address the visitor typed in (unverified) never repeat
 * the visitor's own text (SEC-11).
 */

const SIGN_OFF = "— FIXERR MUSIC management";

// ------------------------------------------------------------------ account

export type WelcomeData = { displayName?: string | null; accountUrl: string };
export function welcome(d: WelcomeData, locale: EmailLocale = "en"): RenderedEmail {
  return renderEmail({
    subject: "Your FIXERR MUSIC account",
    preheader: "Your account has been created.",
    blocks: [
      { type: "p", text: d.displayName ? `Hello ${d.displayName},` : "Hello," },
      { type: "p", text: "Your FIXERR MUSIC account has been created. You can manage your profile, orders and email preferences from your account page." },
      { type: "button", label: "Open your account", url: d.accountUrl, textLead: "Your account:" },
      { type: "p", text: "If you did not create this account, reply to this email." },
      { type: "p", text: SIGN_OFF },
    ],
  }, locale);
}

export type PasswordChangedData = { changedAt: string; resetUrl: string };
export function passwordChanged(d: PasswordChangedData, locale: EmailLocale = "en"): RenderedEmail {
  return renderEmail({
    subject: "Your FIXERR MUSIC password was changed",
    blocks: [
      { type: "p", text: "Hello," },
      { type: "p", text: `The password for your FIXERR MUSIC account was changed on ${d.changedAt}. Other devices were signed out.` },
      { type: "p", text: "If you made this change, no action is needed." },
      { type: "button", label: "Reset your password", url: d.resetUrl, textLead: "If you did not make this change, reset your password now and contact us:" },
      { type: "p", text: SIGN_OFF },
    ],
  }, locale);
}

/** Sent to the CURRENT address. `newEmailMasked` must already be masked (e.g. j***@example.com). */
export type EmailChangeRequestedData = { newEmailMasked: string; resetUrl: string };
export function emailChangeRequested(d: EmailChangeRequestedData, locale: EmailLocale = "en"): RenderedEmail {
  return renderEmail({
    subject: "Email change requested for your FIXERR MUSIC account",
    blocks: [
      { type: "p", text: "Hello," },
      { type: "p", text: `A request was made to change the email address of your FIXERR MUSIC account to ${d.newEmailMasked}. The change takes effect only after the link sent to the new address is confirmed.` },
      { type: "button", label: "Secure your account", url: d.resetUrl, textLead: "If you did not request this, reset your password now:" },
      { type: "p", text: SIGN_OFF },
    ],
  }, locale);
}

export type AccountDeletedData = Record<string, never>;
export function accountDeleted(d: AccountDeletedData = {}, locale: EmailLocale = "en"): RenderedEmail {
  void d; // no data: nothing from the visitor is repeated
  return renderEmail({
    subject: "Your FIXERR MUSIC account has been deleted",
    blocks: [
      { type: "p", text: "Hello," },
      { type: "p", text: "Your FIXERR MUSIC account has been deleted and your personal details have been removed. Order records are kept in anonymised form where accounting rules require it." },
      { type: "p", text: "If you did not request this, reply to this email." },
      { type: "p", text: SIGN_OFF },
    ],
  }, locale);
}

// ------------------------------------------------------------------ forms

export type ContactReceivedData = Record<string, never>;
/** Acknowledgement only. Must NOT echo anything the visitor wrote. */
export function contactReceived(d: ContactReceivedData = {}, locale: EmailLocale = "en"): RenderedEmail {
  void d; // no data: nothing from the visitor is repeated
  return renderEmail({
    subject: "We received your message — FIXERR MUSIC",
    blocks: [
      { type: "p", text: "Hello," },
      { type: "p", text: "Thank you for your message. It has been passed to our team, who will reply if a response is needed." },
      { type: "p", text: SIGN_OFF },
    ],
  }, locale);
}

export type BookingReceivedData = Record<string, never>;
/** Text unchanged from the original inline acknowledgement in submitBooking (SEC-11: no visitor text). */
export function bookingReceived(d: BookingReceivedData = {}, locale: EmailLocale = "en"): RenderedEmail {
  void d; // no data: nothing from the visitor is repeated
  return renderEmail({
    subject: "We received your booking request — FIXERR MUSIC",
    blocks: [
      { type: "p", text: "Hello," },
      { type: "p", text: "Thank you for your booking request. Our team will review it and get back to you. Please note: this is a request only and is not a confirmed booking until you receive a written confirmation and the deposit has been received." },
      { type: "p", text: SIGN_OFF },
    ],
  }, locale);
}

export type BookingStatusChangedData = { status: BookingStatus; eventDate?: string | null; accountUrl?: string | null };
const bookingStatusNotes: Partial<Record<BookingStatus, string>> = {
  under_review: "Our team is reviewing your request.",
  quotation_sent: "A quotation has been sent. Please review it and reply to confirm or ask questions.",
  awaiting_deposit: "The booking is reserved pending the deposit described in the quotation. It is not confirmed until the deposit has been received.",
  confirmed: "The booking is confirmed. The written confirmation sets out the agreed terms.",
  completed: "The booking is marked as completed.",
  cancelled: "The booking has been cancelled.",
  rejected: "We are unable to accept this booking request.",
};
export function bookingStatusChanged(d: BookingStatusChangedData, locale: EmailLocale = "en"): RenderedEmail {
  const label = bookingStatusLabels[d.status] ?? d.status;
  return renderEmail({
    subject: `Booking request update: ${label} — FIXERR MUSIC`,
    blocks: [
      { type: "p", text: "Hello," },
      { type: "p", text: `The status of your booking request${d.eventDate ? ` for ${d.eventDate}` : ""} is now: ${label}.` },
      ...(bookingStatusNotes[d.status] ? [{ type: "p" as const, text: bookingStatusNotes[d.status]! }] : []),
      ...(d.accountUrl ? [{ type: "button" as const, label: "View in your account", url: d.accountUrl, textLead: "View your requests:" }] : []),
      { type: "p", text: SIGN_OFF },
    ],
  }, locale);
}

export type NewsletterConfirmData = { confirmUrl: string };
/** Text unchanged from the original inline message in subscribeNewsletter. */
export function newsletterConfirm(d: NewsletterConfirmData, locale: EmailLocale = "en"): RenderedEmail {
  return renderEmail({
    subject: "Confirm your subscription — FIXERR MUSIC",
    blocks: [
      { type: "button", label: "Confirm subscription", url: d.confirmUrl, textLead: "Confirm your subscription to FIXERR MUSIC updates:" },
      { type: "p", text: "If you didn't request this, ignore this email." },
    ],
  }, locale);
}

// ------------------------------------------------------------------ orders

export type OrderReceivedData = {
  orderNumber: string;
  items: Array<{ quantity: number; name: string; variantName?: string | null }>;
  totalLabel: string;
  /** Manual-payment instructions, or null when the customer pays through a provider link. */
  paymentInstructions: string | null;
};
/** Text unchanged from the original inline confirmation in placeOrder. */
export function orderReceived(d: OrderReceivedData, locale: EmailLocale = "en"): RenderedEmail {
  return renderEmail({
    subject: `Order ${d.orderNumber} received — FIXERR MUSIC`,
    blocks: [
      { type: "p", text: `Thank you for your order ${d.orderNumber}.` },
      { type: "lines", items: d.items.map((i) => `${i.quantity} × ${i.name}${i.variantName ? ` (${i.variantName})` : ""}`) },
      { type: "p", text: `Total: ${d.totalLabel}` },
      { type: "p", text: d.paymentInstructions ?? "Complete your payment using the link provided at checkout." },
    ],
  }, locale);
}

export type OrderStatus = "awaiting_payment" | "paid" | "processing" | "ready_for_pickup" | "shipped" | "completed" | "cancelled" | "refunded" | "payment_failed";
const orderStatusLabels: Record<OrderStatus, string> = {
  awaiting_payment: "Awaiting payment",
  paid: "Payment received",
  processing: "Being prepared",
  ready_for_pickup: "Ready for pickup",
  shipped: "Shipped",
  completed: "Completed",
  cancelled: "Cancelled",
  refunded: "Refunded",
  payment_failed: "Payment failed",
};
export type OrderStatusChangedData = { orderNumber: string; status: OrderStatus; trackingNumber?: string | null; accountUrl?: string | null };
export function orderStatusChanged(d: OrderStatusChangedData, locale: EmailLocale = "en"): RenderedEmail {
  const label = orderStatusLabels[d.status] ?? d.status;
  return renderEmail({
    subject: `Order ${d.orderNumber}: ${label} — FIXERR MUSIC`,
    blocks: [
      { type: "p", text: "Hello," },
      { type: "p", text: `The status of order ${d.orderNumber} is now: ${label}.` },
      ...(d.trackingNumber ? [{ type: "fields" as const, rows: [["Tracking", d.trackingNumber]] as Array<[string, string]> }] : []),
      ...(d.status === "cancelled" ? [{ type: "p" as const, text: "Any reserved items have been released. If you already paid, reply to this email about a refund." }] : []),
      ...(d.accountUrl ? [{ type: "button" as const, label: "View your orders", url: d.accountUrl, textLead: "View your orders:" }] : []),
      { type: "p", text: SIGN_OFF },
    ],
  }, locale);
}

// ------------------------------------------------------------------ membership

export type MembershipRequestReceivedData = { tierName: string; paymentInstructions?: string | null };
export function membershipRequestReceived(d: MembershipRequestReceivedData, locale: EmailLocale = "en"): RenderedEmail {
  return renderEmail({
    subject: "Membership request received — FIXERR MUSIC",
    blocks: [
      { type: "p", text: "Hello," },
      { type: "p", text: `We received your request for the ${d.tierName} membership. It becomes active after the payment has been verified by our team.` },
      ...(d.paymentInstructions ? [{ type: "p" as const, text: d.paymentInstructions }] : []),
      { type: "p", text: SIGN_OFF },
    ],
  }, locale);
}

export type MembershipActivatedData = { tierName: string; periodEnd?: string | null; accountUrl: string };
export function membershipActivated(d: MembershipActivatedData, locale: EmailLocale = "en"): RenderedEmail {
  return renderEmail({
    subject: "Your membership is active — FIXERR MUSIC",
    blocks: [
      { type: "p", text: "Hello," },
      { type: "p", text: `Your ${d.tierName} membership is active${d.periodEnd ? ` until ${d.periodEnd}` : ""}.` },
      { type: "button", label: "Open your account", url: d.accountUrl, textLead: "Your account:" },
      { type: "p", text: SIGN_OFF },
    ],
  }, locale);
}

export type MembershipCancelledData = { tierName: string; accessUntil?: string | null };
export function membershipCancelled(d: MembershipCancelledData, locale: EmailLocale = "en"): RenderedEmail {
  return renderEmail({
    subject: "Your membership will not renew — FIXERR MUSIC",
    blocks: [
      { type: "p", text: "Hello," },
      { type: "p", text: `Your ${d.tierName} membership will not renew.${d.accessUntil ? ` Access continues until ${d.accessUntil}.` : ""}` },
      { type: "p", text: "If you did not request this, reply to this email." },
      { type: "p", text: SIGN_OFF },
    ],
  }, locale);
}
