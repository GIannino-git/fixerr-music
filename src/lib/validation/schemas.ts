import { z } from "zod";

const name = z.string().trim().min(2, "Please enter your name").max(120);
const email = z.string().trim().toLowerCase().email("Enter a valid email address").max(254);
const optionalText = (max: number) => z.string().trim().max(max).optional().or(z.literal(""));
const phone = z
  .string()
  .trim()
  .max(32)
  .regex(/^\+?[0-9 ()-]{7,32}$/, "Enter a valid phone number including country code")
  .optional()
  .or(z.literal(""));

/** Honeypot: must be empty. Bots fill hidden fields. */
export const honeypot = z.string().max(0).optional().or(z.literal(""));

export const eventTypes = ["club", "festival", "private", "corporate", "wedding", "concert", "media", "other"] as const;
export const bookingServices = ["live_performance", "dj_set", "appearance", "feature", "production", "other"] as const;

export const bookingSchema = z.object({
  name,
  organization: optionalText(160),
  email,
  whatsapp: phone,
  eventType: z.enum(eventTypes, { message: "Choose an event type" }),
  eventDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date")
    .refine((d) => new Date(`${d}T23:59:59Z`) >= new Date(), "The event date must be in the future"),
  eventLocation: z.string().trim().min(2, "Where is the event?").max(200),
  venue: optionalText(200),
  audience: z.preprocess(
    (v) => (v === "" || v == null || (typeof v === "number" && Number.isNaN(v)) ? undefined : Number(v)),
    z.number({ message: "Enter a number" }).int().min(1, "Estimated audience must be at least 1").max(1_000_000).optional(),
  ),
  budget: optionalText(80),
  service: z.enum(bookingServices, { message: "Choose a service" }),
  details: optionalText(4000),
  consent: z.literal(true, { message: "Please accept the privacy policy" }),
  website: honeypot,
});
export type BookingInput = z.infer<typeof bookingSchema>;

export const contactSchema = z.object({
  name,
  email,
  subject: z.string().trim().min(2, "Add a subject").max(160),
  message: z.string().trim().min(10, "Your message is too short").max(5000),
  consent: z.literal(true, { message: "Please accept the privacy policy" }),
  website: honeypot,
});
export type ContactInput = z.infer<typeof contactSchema>;

export const partnershipSchema = z.object({
  name,
  email,
  organization: z.string().trim().min(2, "Organisation is required").max(160),
  kind: z.enum(["artist", "producer", "label", "brand", "sponsor", "media", "other"]),
  message: z.string().trim().min(10, "Tell us a little more").max(5000),
  consent: z.literal(true, { message: "Please accept the privacy policy" }),
  website: honeypot,
});
export type PartnershipInput = z.infer<typeof partnershipSchema>;

export const quoteSchema = z.object({
  name,
  email,
  whatsapp: phone,
  service: z.string().trim().min(1).max(80),
  preferredDate: optionalText(10),
  budget: optionalText(80),
  details: z.string().trim().min(10, "Describe your project").max(4000),
  consent: z.literal(true, { message: "Please accept the privacy policy" }),
  website: honeypot,
});
export type QuoteInput = z.infer<typeof quoteSchema>;

export const newsletterSchema = z.object({
  email,
  locale: z.enum(["en", "pap", "nl", "es"]).default("en"),
  website: honeypot,
});

export const giveawayEntrySchema = z.object({
  giveawaySlug: z.string().trim().min(1).max(120),
  name,
  email,
  country: z.string().trim().min(2, "Country is required").max(80),
  ageConfirmed: z.literal(true, { message: "You must confirm the eligibility requirements" }),
  rulesAccepted: z.literal(true, { message: "Please accept the official rules" }),
  website: honeypot,
});

export const checkoutLineSchema = z.object({
  kind: z.enum(["product", "beat"]),
  id: z.string().min(1).max(80), // product variant id or beat id
  licenseId: z.string().max(80).optional(),
  quantity: z.coerce.number().int().min(1).max(20),
});
export type CheckoutLine = z.infer<typeof checkoutLineSchema>;

export const checkoutSchema = z.object({
  name,
  email,
  phone,
  fulfillment: z.enum(["pickup", "local_delivery", "international"]),
  address: optionalText(500),
  discountCode: z.string().trim().toUpperCase().max(40).optional().or(z.literal("")),
  currency: z.enum(["USD", "XCG"]),
  acceptTerms: z.literal(true, { message: "Please accept the terms and conditions" }),
  lines: z.array(checkoutLineSchema).min(1, "Your cart is empty").max(50),
  website: honeypot,
}).superRefine((v, ctx) => {
  if (v.fulfillment !== "pickup" && (!v.address || v.address.length < 8)) {
    ctx.addIssue({ code: "custom", path: ["address"], message: "A delivery address is required" });
  }
});
export type CheckoutInput = z.infer<typeof checkoutSchema>;

export const loginSchema = z.object({ email, password: z.string().min(1, "Enter your password").max(72, "Use 72 characters or fewer.") });
const strongPassword = z
  .string()
  .min(12, "Use at least 12 characters")
  .max(72, "Use 72 characters or fewer.")
  .regex(/[a-z]/, "Add a lowercase letter")
  .regex(/[A-Z]/, "Add an uppercase letter")
  .regex(/[0-9]/, "Add a number");
export const newPasswordSchema = z
  .object({ password: strongPassword, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match" });
export const registerSchema = z
  .object({
    displayName: name,
    email,
    password: strongPassword,
    confirm: z.string(),
    acceptTerms: z.literal(true, { message: "Please accept the terms" }),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match" });
export const resetRequestSchema = z.object({ email });
