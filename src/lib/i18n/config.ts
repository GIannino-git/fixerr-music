export const locales = ["en", "pap", "nl", "es"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";
export const LOCALE_COOKIE = "fx_locale";

export const localeNames: Record<Locale, string> = {
  en: "English",
  pap: "Papiamentu",
  nl: "Nederlands",
  es: "Español",
};

/**
 * Review status of the built-in UI dictionaries. Non-English dictionaries are
 * DRAFTS written during development and must be reviewed by a native speaker
 * before being treated as official. Draft locales display a notice banner.
 */
export const localeReviewed: Record<Locale, boolean> = {
  en: true,
  pap: false,
  nl: false,
  es: false,
};

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (locales as readonly string[]).includes(v);
}
