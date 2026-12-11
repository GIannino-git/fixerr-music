import { HeaderClient } from "./HeaderClient";
import { primaryNav, secondaryNav } from "@/config/site";
import { getSiteSettings } from "@/lib/settings";
import { getLocale, getT } from "@/lib/i18n/server";
import type { TranslationKey } from "@/lib/i18n/dictionaries/en";
import type { MediaSlots } from "@/config/media";

export async function SiteHeader({ media }: { media: MediaSlots }) {
  const [settings, t, locale] = await Promise.all([getSiteSettings(), getT(), getLocale()]);
  const visible = (i: { feature?: keyof typeof settings.features }) => !i.feature || settings.features[i.feature];
  const map = (i: { href: string; labelKey: string }) => ({ href: i.href, label: t(i.labelKey as TranslationKey) });
  return (
    <HeaderClient
      primary={primaryNav.filter(visible).map(map)}
      secondary={secondaryNav.filter(visible).map(map)}
      locale={locale}
      accountHref="/account"
      shopEnabled={settings.features.shop || settings.features.beats}
      logoSrc={media.logo}
      bookHref={settings.features.booking ? "/booking" : null}
      labels={{ menu: t("nav.menu"), close: t("nav.close"), account: t("nav.account"), cart: t("nav.cart"), book: t("hero.book"), skip: t("nav.skip") }}
    />
  );
}
