import "server-only";
import { cache } from "react";
import { defaultSettings, type SiteSettings } from "@/config/site";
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

/** Site settings = code defaults merged with `website_settings` rows (key → jsonb value). */
export const getSiteSettings = cache(async (): Promise<SiteSettings> => {
  if (contentSource() === "demo") return defaultSettings;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return defaultSettings;
  const { data, error } = await supabase.from("website_settings").select("key, value");
  if (error || !data) return defaultSettings;
  const overrides: Record<string, unknown> = {};
  for (const row of data) overrides[row.key as string] = row.value;
  return mergeSettings(defaultSettings, overrides);
});
