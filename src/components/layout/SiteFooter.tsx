import Link from "next/link";
import { legalNav, primaryNav, secondaryNav, type SocialPlatform } from "@/config/site";
import { getSiteSettings } from "@/lib/settings";
import { getT } from "@/lib/i18n/server";
import type { TranslationKey } from "@/lib/i18n/dictionaries/en";
import { Logo } from "@/components/ui/Logo";
import { SocialIcon, platformLabels } from "@/components/ui/SocialIcon";
import { NewsletterForm } from "@/components/forms/NewsletterForm";
import { isSafeHttpUrl } from "@/lib/utils";

export async function SiteFooter({ logoSrc }: { logoSrc: string | null }) {
  const [settings, t] = await Promise.all([getSiteSettings(), getT()]);
  const visible = (i: { feature?: keyof typeof settings.features }) => !i.feature || settings.features[i.feature];
  const socials = Object.entries(settings.socials).filter(([, url]) => isSafeHttpUrl(url)) as [SocialPlatform, string][];
  const year = new Date().getFullYear();
  return (
    <footer className="relative mt-10 border-t border-steel/70 bg-coal">
      <div className="mx-auto max-w-[1400px] px-5 pb-10 pt-20 md:px-10">
        <div className="grid grid-cols-2 gap-x-6 gap-y-12 lg:grid-cols-[1.3fr_1fr_1fr_1.3fr] lg:gap-14">
          <div className="col-span-2 lg:col-span-1">
            <Logo src={logoSrc} className="h-9" />
            <p className="display mt-6 max-w-xs text-3xl leading-[0.95] text-bone/90">{settings.heroHeadline}</p>
            {socials.length > 0 && (
              <ul className="mt-8 flex flex-wrap gap-2" aria-label="Social media">
                {socials.map(([p, url]) => (
                  <li key={p}>
                    <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`${settings.brandName} on ${platformLabels[p]}`} className="grid h-11 w-11 place-items-center border border-steel text-bone/70 transition hover:border-red hover:text-red">
                      <SocialIcon platform={p} />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <nav aria-label="Footer — explore" className="min-w-0">
            <p className="eyebrow mb-2">Explore</p>
            <ul className="text-sm">
              {primaryNav.filter(visible).map((i) => <li key={i.href}><Link className="tap w-full text-bone/70 hover:text-bone lg:min-h-10" href={i.href}>{t(i.labelKey as TranslationKey)}</Link></li>)}
            </ul>
          </nav>
          <nav aria-label="Footer — more" className="min-w-0">
            <p className="eyebrow mb-2">More</p>
            <ul className="text-sm">
              {secondaryNav.filter(visible).map((i) => <li key={i.href}><Link className="tap w-full text-bone/70 hover:text-bone lg:min-h-10" href={i.href}>{t(i.labelKey as TranslationKey)}</Link></li>)}
            </ul>
          </nav>
          <div className="col-span-2 lg:col-span-1">
            <p className="eyebrow mb-5">{t("newsletter.title")}</p>
            <p className="mb-5 text-sm text-bone/60">{t("newsletter.body")}</p>
            <NewsletterForm idPrefix="footer" labels={{ email: t("common.email"), subscribe: t("common.subscribe"), success: t("newsletter.success") }} />
          </div>
        </div>
        <div className="mt-16 flex flex-col justify-between gap-2 border-t border-steel/70 pt-6 text-xs text-smoke md:flex-row md:items-center md:gap-4">
          <p>© {year} {settings.brandName}. {t("footer.rights")}</p>
          <ul className="flex gap-6">
            {legalNav.map((i) => <li key={i.href}><Link className="tap hover:text-bone" href={i.href}>{t(i.labelKey as TranslationKey)}</Link></li>)}
          </ul>
        </div>
      </div>
    </footer>
  );
}
