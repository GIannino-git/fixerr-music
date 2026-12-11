"use server";

import { bookingSchema, contactSchema, giveawayEntrySchema, newsletterSchema, partnershipSchema, quoteSchema } from "@/lib/validation/schemas";
import { zodFieldErrors, type ActionResult } from "@/lib/action-result";
import { rateLimit, clientIp, hashIp } from "@/lib/security/request";
import { insertRow, StorageUnavailableError } from "@/lib/store/submissions";
import { sendEmail, staffInbox } from "@/lib/email";
import { cleanText } from "@/lib/security/sanitize";
import { getGiveaways } from "@/lib/content/repo";
import { giveawayState, normalizeEntryEmail } from "@/lib/giveaway";
import { getSiteSettings } from "@/lib/settings";
import { getCurrentUser } from "@/lib/auth";
import { absoluteUrl } from "@/lib/seo";

const TOO_MANY: ActionResult = { ok: false, message: "Too many attempts. Please wait a few minutes and try again." };
const UNAVAILABLE: ActionResult = { ok: false, message: "Submissions are temporarily unavailable. Please email us directly." };
const SPAM_OK: ActionResult = { ok: true, message: "Thank you." };

async function persist(table: string, row: Record<string, unknown>): Promise<ActionResult | null> {
  try {
    await insertRow(table, row);
    return null;
  } catch (e) {
    if (e instanceof StorageUnavailableError) return UNAVAILABLE;
    if ((e as { code?: string }).code === "duplicate") return { ok: false, message: "duplicate" };
    return { ok: false, message: "Something went wrong. Please try again later." };
  }
}

export async function submitBooking(input: unknown): Promise<ActionResult> {
  const settings = await getSiteSettings();
  if (!settings.features.booking) return { ok: false, message: "Booking requests are currently closed." };
  if (!(await rateLimit("booking", 5, 600)).ok) return TOO_MANY;
  const parsed = bookingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Please correct the highlighted fields.", fieldErrors: zodFieldErrors(parsed.error) };
  const v = parsed.data;
  if (v.website) return SPAM_OK;
  const ip = hashIp(await clientIp());
  // F5: link the request to the signed-in account so the customer can see it under Account.
  const account = await getCurrentUser().catch(() => null);
  const failed = await persist("bookings", {
    status: "new",
    user_id: account?.id ?? null,
    customer_name: cleanText(v.name, 120),
    organization: cleanText(v.organization ?? "", 160) || null,
    email: v.email,
    whatsapp: v.whatsapp || null,
    event_type: v.eventType,
    event_date: v.eventDate,
    event_location: cleanText(v.eventLocation, 200),
    venue: cleanText(v.venue ?? "", 200) || null,
    estimated_audience: v.audience ?? null,
    budget: cleanText(v.budget ?? "", 80) || null,
    requested_service: v.service,
    details: cleanText(v.details ?? "", 4000) || null,
    source_ip_hash: ip,
  });
  if (failed) return failed;
  const staff = staffInbox("booking");
  await Promise.all([
    // SEC-11: the acknowledgement goes to an unverified address, so it repeats none of the visitor's text.
    sendEmail({ to: v.email, subject: "We received your booking request — FIXERR MUSIC", text: `Hello,\n\nThank you for your booking request. Our team will review it and get back to you. Please note: this is a request only and is not a confirmed booking until you receive a written confirmation and the deposit has been received.\n\n— FIXERR MUSIC management` }),
    staff ? sendEmail({ to: staff, replyTo: v.email, subject: `New booking request: ${v.eventType} on ${v.eventDate}`, text: `Name: ${v.name}\nOrganisation: ${v.organization || "-"}\nEmail: ${v.email}\nWhatsApp: ${v.whatsapp || "-"}\nEvent: ${v.eventType} on ${v.eventDate}\nLocation: ${v.eventLocation} / ${v.venue || "-"}\nAudience: ${v.audience ?? "-"}\nBudget: ${v.budget || "-"}\nService: ${v.service}\n\n${v.details || ""}\n\nManage in Admin → Bookings.` }) : null,
  ]);
  return { ok: true, message: "Thank you — your booking request has been received. A request is not a confirmed booking; our team will contact you to review availability and terms." };
}

export async function submitContact(input: unknown): Promise<ActionResult> {
  if (!(await rateLimit("contact", 5, 600)).ok) return TOO_MANY;
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Please correct the highlighted fields.", fieldErrors: zodFieldErrors(parsed.error) };
  const v = parsed.data;
  if (v.website) return SPAM_OK;
  const failed = await persist("contact_messages", { kind: "general", name: cleanText(v.name, 120), email: v.email, subject: cleanText(v.subject, 160), message: cleanText(v.message, 5000), source_ip_hash: hashIp(await clientIp()) });
  if (failed) return failed;
  const staff = staffInbox("general");
  if (staff) await sendEmail({ to: staff, replyTo: v.email, subject: `Contact: ${v.subject}`, text: `From: ${v.name} <${v.email}>\n\n${v.message}` });
  return { ok: true, message: "Thanks for reaching out. We'll get back to you as soon as possible." };
}

export async function submitPartnership(input: unknown): Promise<ActionResult> {
  if (!(await rateLimit("partnership", 5, 600)).ok) return TOO_MANY;
  const parsed = partnershipSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Please correct the highlighted fields.", fieldErrors: zodFieldErrors(parsed.error) };
  const v = parsed.data;
  if (v.website) return SPAM_OK;
  const failed = await persist("contact_messages", { kind: `partnership:${v.kind}`, name: cleanText(v.name, 120), email: v.email, subject: `Partnership inquiry — ${cleanText(v.organization, 160)}`, message: cleanText(v.message, 5000), source_ip_hash: hashIp(await clientIp()) });
  if (failed) return failed;
  const staff = staffInbox("general");
  if (staff) await sendEmail({ to: staff, replyTo: v.email, subject: `Partnership inquiry (${v.kind}): ${v.organization}`, text: `From: ${v.name} <${v.email}>\nOrganisation: ${v.organization}\n\n${v.message}` });
  return { ok: true, message: "Thank you. Management will review your inquiry and respond if there is a fit." };
}

export async function submitQuote(input: unknown): Promise<ActionResult> {
  const settings = await getSiteSettings();
  if (!settings.features.studio) return { ok: false, message: "Studio services are currently unavailable." };
  if (!(await rateLimit("quote", 5, 600)).ok) return TOO_MANY;
  const parsed = quoteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Please correct the highlighted fields.", fieldErrors: zodFieldErrors(parsed.error) };
  const v = parsed.data;
  if (v.website) return SPAM_OK;
  const failed = await persist("contact_messages", { kind: `quote:${cleanText(v.service, 80)}`, name: cleanText(v.name, 120), email: v.email, subject: `Studio quotation request — ${cleanText(v.service, 80)}`, message: cleanText(`${v.details}\n\nPreferred date: ${v.preferredDate || "-"}\nBudget: ${v.budget || "-"}\nWhatsApp: ${v.whatsapp || "-"}`, 5000), source_ip_hash: hashIp(await clientIp()) });
  if (failed) return failed;
  const staff = staffInbox("booking");
  if (staff) await sendEmail({ to: staff, replyTo: v.email, subject: `Studio quote request: ${v.service}`, text: `From: ${v.name} <${v.email}>\n\n${v.details}` });
  return { ok: true, message: "Quotation request received. We'll reply with availability and pricing." };
}

export async function subscribeNewsletter(input: unknown): Promise<ActionResult> {
  if (!(await rateLimit("newsletter", 8, 600)).ok) return TOO_MANY;
  const parsed = newsletterSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Enter a valid email address.", fieldErrors: zodFieldErrors(parsed.error) };
  const v = parsed.data;
  if (v.website) return SPAM_OK;
  // Double opt-in: stored as "pending" until the confirmation link is clicked.
  const token = crypto.randomUUID();
  const failed = await persist("newsletter_subscribers", { email: v.email, locale: v.locale, status: "pending", confirm_token: token, __unique: v.email });
  if (failed && failed.message !== "duplicate") return failed;
  if (!failed) {
    const link = absoluteUrl(`/api/newsletter/confirm?token=${token}`);
    const mail = await sendEmail({ to: v.email, subject: "Confirm your subscription — FIXERR MUSIC", text: `Confirm your subscription to FIXERR MUSIC updates:\n${link}\n\nIf you didn't request this, ignore this email.` });
    // Don't tell a new subscriber to check their inbox when no email went out.
    if (!mail.sent) return { ok: false, message: "We couldn't send the confirmation email right now. Please try again later." };
  }
  // Same response for new and existing addresses (no account enumeration).
  return { ok: true, message: "Check your inbox to confirm your subscription." };
}

export async function enterGiveaway(input: unknown): Promise<ActionResult> {
  const settings = await getSiteSettings();
  if (!settings.features.giveaways) return { ok: false, message: "Giveaways are not available." };
  if (!(await rateLimit("giveaway", 5, 600)).ok) return TOO_MANY;
  const parsed = giveawayEntrySchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Please correct the highlighted fields.", fieldErrors: zodFieldErrors(parsed.error) };
  const v = parsed.data;
  if (v.website) return SPAM_OK;
  const g = (await getGiveaways()).find((x) => x.slug === v.giveawaySlug);
  if (!g || giveawayState(g) !== "open") return { ok: false, message: "This giveaway is not open for entries." };
  const user = await getCurrentUser();
  if (g.membersOnly && !user) return { ok: false, message: "This giveaway is for fan club members. Please log in." };
  const normalized = normalizeEntryEmail(v.email);
  const failed = await persist("giveaway_entries", {
    giveaway_id: g.id,
    user_id: user?.id ?? null,
    name: cleanText(v.name, 120),
    email: v.email,
    email_normalized: normalized,
    country: cleanText(v.country, 80),
    source_ip_hash: hashIp(await clientIp()),
    __unique: `${g.id}:${normalized}`,
  });
  if (failed?.message === "duplicate") return { ok: false, message: "You have already entered this giveaway. Only one entry per person is allowed." };
  if (failed) return failed;
  return { ok: true, message: "You're in! Winners are selected at random after the closing date and contacted by email." };
}
