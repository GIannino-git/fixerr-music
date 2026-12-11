import "server-only";
import { cache } from "react";
import { defaultSettings, type FeatureKey, type SiteSettings } from "@/config/site";
import { log } from "@/lib/log";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { contentSource } from "@/lib/env";

export function mergeSettings(base: SiteSettings, overrides: Record<string, unknown>): SiteSettings {
  const o = overrides as Partial<SiteSettings>;
  return {
    ...base,
    ...o,
    socials: { ...base.socials, ...(o.socials ?? {}) },
    features: { ...base.features, ...(o.features ?? {}) },
    currency: { ...base.currency, ...(o.currency ?? {}) },
    shipping: { ...base.shipping, ...(o.shipping ?? {}) },
    epk: { ...base.epk, ...(o.epk ?? {}) },
    instagramPostUrls: Array.isArray(o.instagramPostUrls) ? o.instagramPostUrls : base.instagramPostUrls,
  };
}

/** Commercial modules: anything that takes orders, money, bookings, entries or gated content. */
export const commercialFeatures: readonly FeatureKey[] = ["booking", "studio", "beats", "shop", "membership", "exclusive", "giveaways"];

/**
 * Settings used when `website_settings` cannot be read in supabase mode: code defaults
 * with every commercial module (and paid membership / live payments) switched OFF.
 * Content pages still render (or show their own error), but nothing can be bought,
 * booked or entered on the strength of defaults the owner never approved.
 */
export function failClosedSettings(base: SiteSettings = defaultSettings): SiteSettings {
  const features = { ...base.features, paidMembership: false, livePayments: false };
  for (const key of commercialFeatures) features[key] = false;
  return { ...base, features };
}

/**
 * Site settings = code defaults merged with `website_settings` rows (key → jsonb value).
 * Demo mode: code defaults. Supabase mode with a read error: `failClosedSettings()`
 * (never the all-modules-on defaults), plus an error log line.
 */
export const getSiteSettings = cache(async (): Promise<SiteSettings> => {
  if (contentSource() === "demo") return defaultSettings;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return failClosedSettings();
  const { data, error } = await supabase.from("website_settings").select("key, value");
  if (error || !data) {
    log.error("settings", "read_failed_using_fail_closed_defaults", { code: error?.code, message: error?.message });
    return failClosedSettings();
  }
  const overrides: Record<string, unknown> = {};
  for (const row of data) overrides[row.key as string] = row.value;
  return mergeSettings(defaultSettings, overrides);
});
