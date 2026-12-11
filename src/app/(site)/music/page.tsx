import type { Metadata } from "next";
import { PageHero, Section, EmptyState } from "@/components/ui/Section";
import { ReleaseGrid } from "@/components/music/ReleaseGrid";
import { getReleases } from "@/lib/content/repo";
import { publicReleases } from "@/lib/music";
import { requireFeature } from "@/lib/features";
import { getT } from "@/lib/i18n/server";
import Link from "next/link";
import { headers } from "next/headers";
import { jsonLd } from "@/lib/security/sanitize";
import { itemListJsonLd } from "@/lib/seo";

export const metadata: Metadata = { title: "Music", description: "Discography: singles, albums, EPs, remixes, collaborations and productions.", alternates: { canonical: "/music" } };

export default async function MusicPage() {
  await requireFeature("music");
  const [releases, t] = await Promise.all([getReleases(), getT()]);
  const pub = publicReleases(releases);
  const memberOnly = releases.filter((r) => r.visibility !== "public" || r.type === "unreleased").length;
  // Structured data lists verified (non-placeholder) public releases only.
  const list = itemListJsonLd(pub.filter((r) => !r.isPlaceholder).map((r) => ({ name: r.title, path: `/music/${r.slug}` })));
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <>
      {list && <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: jsonLd(list) }} />}
      <PageHero eyebrow="Discography" title={t("nav.music")} intro="Singles, EPs, albums, remixes, collaborations and productions. Press play on any release — the player keeps going while you browse." />
      <Section>
        {pub.length ? <ReleaseGrid releases={pub} /> : <EmptyState title={t("common.noItems")} />}
        {memberOnly > 0 && (
          <p className="mt-16 border-t border-steel pt-8 text-sm text-smoke">
            {memberOnly} unreleased or member-only {memberOnly === 1 ? "item is" : "items are"} available to fan club members. <Link href="/exclusive" className="text-red underline">Go to exclusive content</Link>.
          </p>
        )}
      </Section>
    </>
  );
}
