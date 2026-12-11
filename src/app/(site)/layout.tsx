import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { getLocale, getT } from "@/lib/i18n/server";
import { localeReviewed } from "@/lib/i18n/config";
import { contentSource } from "@/lib/env";
import { getMedia } from "@/lib/media";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [locale, t, media] = await Promise.all([getLocale(), getT(), getMedia()]);
  const demo = contentSource() === "demo";
  return (
    <>
      {(demo || !localeReviewed[locale]) && (
        <div className="relative z-[45] mt-[72px] space-y-px">
          {demo && (
            <p className="bg-amber-400/15 px-4 py-1.5 text-center text-[0.7rem] font-medium tracking-wide text-amber-200" data-testid="demo-banner">
              Preview build — showing placeholder content. Connect Supabase and publish verified content via the admin dashboard.
            </p>
          )}
          {!localeReviewed[locale] && <p className="bg-steel px-4 py-1.5 text-center text-[0.7rem] text-bone/80" data-testid="draft-locale">{t("draft.notice")}</p>}
        </div>
      )}
      <SiteHeader media={media} />
      <main id="main" tabIndex={-1} className="focus:outline-none">{children}</main>
      <SiteFooter logoSrc={media.logo} />
    </>
  );
}
