import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "./globals.css";
import { anton, inter } from "./fonts";
import { PlayerProvider } from "@/components/music/PlayerProvider";
import { GlobalPlayer } from "@/components/music/GlobalPlayer";
import { CartProvider } from "@/components/shop/CartProvider";
import { ConsentBanner } from "@/components/layout/ConsentBanner";
import { getSiteSettings } from "@/lib/settings";
import { getLocale, getT } from "@/lib/i18n/server";
import { siteUrl } from "@/config/site";
import { jsonLd } from "@/lib/security/sanitize";
import { indexingAllowed, siteJsonLd, warnIfSiteUrlMissing } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  warnIfSiteUrlMissing();
  const s = await getSiteSettings();
  return {
    metadataBase: new URL(siteUrl),
    title: { default: s.seo?.title || `${s.brandName} — Official Website`, template: `%s — ${s.brandName}` },
    description: s.seo?.description || `Official website of ${s.brandName}: music, videos, events, booking, studio and merch.`,
    applicationName: s.brandName,
    // No root canonical: it would be inherited by every page without its own
    // (cart, login, 404 ...) and point them at the homepage. Pages set their own.
    openGraph: { type: "website", siteName: s.brandName, locale: "en_US" },
    twitter: { card: "summary_large_image" },
    robots: indexingAllowed() ? { index: true, follow: true } : { index: false, follow: false },
  };
}

export const viewport: Viewport = {
  themeColor: "#0a0a0b",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [settings, locale, t, h] = await Promise.all([getSiteSettings(), getLocale(), getT(), headers()]);
  const nonce = h.get("x-nonce") ?? undefined;
  const org = siteJsonLd(settings);
  return (
    <html lang={locale === "pap" ? "pap" : locale} className={`${anton.variable} ${inter.variable}`}>
      <body className="grain">
        <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: jsonLd(org) }} />
        <CartProvider xcgPerUsd={settings.currency.xcgPerUsd} defaultCurrency={settings.currency.default}>
          <PlayerProvider>
            {children}
            <GlobalPlayer />
            <ConsentBanner labels={{ title: t("consent.title"), body: t("consent.body"), accept: t("consent.accept"), decline: t("consent.decline"), privacy: t("nav.privacy") }} />
          </PlayerProvider>
        </CartProvider>
      </body>
    </html>
  );
}
