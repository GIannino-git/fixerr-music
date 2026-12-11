import { z } from "zod";
import type { Permission } from "@/lib/rbac";

/**
 * Validation and permission for each `website_settings` key (SEC-09 / AUTH-14).
 * Unknown keys are refused. `page:<slug>` keys hold page copy (content.manage).
 */
const text = (max: number) => z.string().trim().max(max);
const httpsUrl = z.url({ protocol: /^https$/ }).max(300);
const usdAmount = z.number().min(0).max(100_000).refine((n) => Number.isInteger(Math.round(n * 100)) && Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, "At most 2 decimals");

const featureKeys = ["music", "videos", "events", "booking", "studio", "beats", "shop", "membership", "exclusive", "giveaways", "collaborations", "pressKit"] as const;

export const settingSchemas = {
  features: z.object({
    ...Object.fromEntries(featureKeys.map((k) => [k, z.boolean()])),
    paidMembership: z.boolean(),
    livePayments: z.boolean(),
  }).partial().strict(),
  currency: z.object({
    default: z.enum(["USD", "XCG"]),
    // The guilder is pegged near 1.79; refuse values that would zero or distort prices.
    xcgPerUsd: z.number().min(1).max(3),
  }).partial().strict(),
  shipping: z.object({
    localPickup: z.boolean(),
    localPickupAddress: text(300),
    localDeliveryUsd: usdAmount,
    internationalShippingUsd: usdAmount,
    shipsInternationally: z.boolean(),
  }).partial().strict(),
  socials: z.partialRecord(z.enum(["instagram", "tiktok", "youtube", "spotify", "appleMusic", "youtubeMusic", "soundcloud", "audiomack", "deezer", "tidal"]), httpsUrl.or(z.literal(""))),
  instagramPostUrls: z.array(httpsUrl).max(12),
  latestVideoYoutubeId: z.string().regex(/^([A-Za-z0-9_-]{11})?$/),
  artistName: text(80).min(1),
  brandName: text(80).min(1),
  heroHeadline: text(160),
  heroSubheadline: text(300),
  shortBio: text(4000),
  managementEmail: z.email().max(200).or(z.literal("")),
  bookingEmail: z.email().max(200).or(z.literal("")),
  whatsapp: z.string().regex(/^(\+?[0-9 ]{7,20})?$/),
  baseCountry: text(80),
  epk: z.object({
    achievements: z.array(z.object({ text: text(300).min(1), source: httpsUrl })).max(50),
    technicalRider: text(8000),
    hospitalityRider: text(8000),
    pressKitPdfUrl: httpsUrl.or(z.string().regex(/^\/[^/\\]/)).or(z.literal("")),
    managementContact: text(300),
  }).partial().strict(),
  seo: z.object({ title: text(70), description: text(160), ogImage: httpsUrl.or(z.string().regex(/^\/[^/\\]/)).or(z.literal("")) }).partial().strict(),
} as const;

export type SettingKey = keyof typeof settingSchemas;

const pagePermission: Permission = "content.manage";
const keyPermission: Record<SettingKey, Permission> = {
  features: "modules.manage",
  currency: "settings.manage",
  shipping: "settings.manage",
  socials: "branding.manage",
  instagramPostUrls: "branding.manage",
  latestVideoYoutubeId: "content.manage",
  artistName: "branding.manage",
  brandName: "branding.manage",
  heroHeadline: "content.manage",
  heroSubheadline: "content.manage",
  shortBio: "content.manage",
  managementEmail: "branding.manage",
  bookingEmail: "branding.manage",
  whatsapp: "branding.manage",
  baseCountry: "branding.manage",
  epk: "content.manage",
  seo: "seo.manage",
};

const pageSchema = z.object({ title: text(160), body: text(20_000) }).partial().strict();

/** Returns the permission, schema and whether a step-up is required, or null for unknown keys. */
export function settingRule(key: string, value: unknown): { permission: Permission; schema: z.ZodType; stepUp: boolean } | null {
  if (/^page:[a-z0-9-]{1,60}$/.test(key)) return { permission: pagePermission, schema: pageSchema, stepUp: false };
  if (!(key in settingSchemas)) return null;
  const k = key as SettingKey;
  // Turning on payments or paid membership is a financial decision: settings.manage + step-up.
  const touchesMoneyFlags = k === "features" && typeof value === "object" && value !== null && ("livePayments" in value || "paidMembership" in value);
  return {
    permission: touchesMoneyFlags ? "settings.manage" : keyPermission[k],
    schema: settingSchemas[k],
    stepUp: touchesMoneyFlags || k === "currency",
  };
}
