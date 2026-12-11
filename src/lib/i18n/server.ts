import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import en, { type TranslationKey } from "./dictionaries/en";
import nl from "./dictionaries/nl";
import es from "./dictionaries/es";
import pap from "./dictionaries/pap";
import { defaultLocale, isLocale, LOCALE_COOKIE, type Locale } from "./config";
import { contentSource } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const builtIn = { en, nl, es, pap } as const;

export const getLocale = cache(async (): Promise<Locale> => {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : defaultLocale;
});

/** Only REVIEWED translation overrides from the database are applied. */
const getOverrides = cache(async (locale: Locale): Promise<Record<string, string>> => {
  if (contentSource() === "demo") return {};
  const s = await createSupabaseServerClient();
  if (!s) return {};
  const { data } = await s.from("translations").select("key, value").eq("locale", locale).eq("reviewed", true);
  return Object.fromEntries((data ?? []).map((r) => [r.key as string, r.value as string]));
});

export async function getDictionary(locale?: Locale): Promise<Record<TranslationKey, string>> {
  const lc = locale ?? (await getLocale());
  const overrides = await getOverrides(lc);
  return { ...en, ...(builtIn[lc] as Partial<Record<TranslationKey, string>>), ...overrides } as Record<TranslationKey, string>;
}

export async function getT() {
  const dict = await getDictionary();
  return (key: TranslationKey) => dict[key] ?? en[key] ?? key;
}
