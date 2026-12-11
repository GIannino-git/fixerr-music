import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Crown } from "lucide-react";
import { Hero } from "@/components/home/Hero";
import { Section, SectionHeading, PlaceholderTag } from "@/components/ui/Section";
import { Reveal } from "@/components/ui/Reveal";
import { Cover } from "@/components/ui/Cover";
import { TiltCover } from "@/components/music/TiltCover";
import { PlayButton } from "@/components/music/PlayButton";
import { StreamingLinks } from "@/components/music/StreamingLinks";
import { VideoTile } from "@/components/media/VideoTile";
import { EventRow } from "@/components/events/EventRow";
import { ProductCard } from "@/components/shop/ProductCard";
import { NewsletterForm } from "@/components/forms/NewsletterForm";
import { buttonClass } from "@/components/ui/Button";
import { getSiteSettings } from "@/lib/settings";
import { getMedia } from "@/lib/media";
import { getT, getLocale } from "@/lib/i18n/server";
import { getCollaborations, getEvents, getProducts, getReleases, getServices, getVideos, splitEvents } from "@/lib/content/repo";
import { publicReleases, releaseTypeLabels, toPlayerTracks } from "@/lib/music";
import { formatDate, isSafeHttpUrl } from "@/lib/utils";
import type { SocialPlatform } from "@/config/site";

function instagramShortcode(url: string): string | null {
  const m = url.match(/instagram\.com\/(?:p|reel)\/([A-Za-z0-9_-]+)/);
  return m ? m[1] : null;
}

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function HomePage() {
  const [s, media, t, locale, releases, videos, events, services, products, collabs] = await Promise.all([
    getSiteSettings(), getMedia(), getT(), getLocale(), getReleases(), getVideos(), getEvents(), getServices(), getProducts(), getCollaborations(),
  ]);
  const pub = publicReleases(releases);
  const latest = pub[0];
  const latestTracks = latest ? toPlayerTracks(latest.tracks, latest) : [];
  const allTracks = pub.flatMap((r) => toPlayerTracks(r.tracks, r));
  const featuredVideos = videos.filter((v) => v.visibility === "public").slice(0, 3);
  const { upcoming } = splitEvents(events);
  const socials = Object.entries(s.socials).filter(([, u]) => isSafeHttpUrl(u)) as [SocialPlatform, string][];
  const f = s.features;
  const igCodes = s.instagramPostUrls.map(instagramShortcode).filter((c): c is string => Boolean(c)).slice(0, 6);

  return (
    <>
      <Hero
        brand={s.brandName}
        headline={s.heroHeadline}
        subheadline={s.heroSubheadline}
        media={{ image: media.heroImage, video: media.heroVideo, poster: media.heroPoster }}
        socials={socials}
        listenTracks={allTracks}
        listenHref="/music"
        videoHref={f.videos ? "/videos" : null}
        bookHref={f.booking ? "/booking" : null}
        labels={{ listen: t("hero.listen"), watch: t("hero.watch"), book: t("hero.book"), scroll: t("hero.scroll") }}
      />

      {/* Editorial ticker */}
      <div className="overflow-hidden border-y border-steel/70 bg-coal py-4" aria-hidden>
        <div className="marquee flex w-max gap-10 whitespace-nowrap">
          {Array.from({ length: 2 }).map((_, k) => (
            <div key={k} className="flex gap-10">
              {Array.from({ length: 6 }).map((__, i) => (
                <span key={i} className="display flex items-center gap-10 text-3xl text-bone/80">{s.brandName}<span className="h-2 w-2 rotate-45 bg-red" /></span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {f.music && latest && (
        <Section id="latest" labelledBy="latest-title">
          <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
            <Reveal>
              <TiltCover className="mx-auto max-w-[520px]">
                <Link href={`/music/${latest.slug}`} aria-label={`${latest.title} — release details`}>
                  <Cover src={latest.coverUrl} title={latest.title} className="shadow-[0_40px_120px_-30px_rgba(255,31,61,0.35)]" priority />
                </Link>
              </TiltCover>
            </Reveal>
            <Reveal delay={0.1}>
              <p className="eyebrow mb-4 flex items-center gap-3"><span className="h-px w-8 bg-red" />{t("home.latestRelease")} · {releaseTypeLabels[latest.type]}</p>
              <h2 id="latest-title" className="display text-6xl md:text-8xl">{latest.title}</h2>
              <p className="mt-3 text-smoke">{latest.artist}{latest.featuring.length ? ` feat. ${latest.featuring.join(", ")}` : ""} · {formatDate(latest.releaseDate, locale)}</p>
              {latest.isPlaceholder && <div className="mt-3"><PlaceholderTag /></div>}
              <p className="mt-6 max-w-lg leading-relaxed text-bone/70">{latest.description}</p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <PlayButton tracks={latestTracks} size="lg" />
                <Link href={`/music/${latest.slug}`} className={buttonClass("outline")}>{t("common.details")}</Link>
              </div>
              <div className="mt-8"><StreamingLinks links={latest.streamingLinks} /></div>
            </Reveal>
          </div>
        </Section>
      )}

      {f.videos && featuredVideos.length > 0 && (
        <Section labelledBy="videos-title" className="border-t border-steel/50">
          <SectionHeading id="videos-title" eyebrow="Watch" title={t("home.featuredVideos")} href="/videos" linkLabel={t("common.viewAll")} />
          <div className="grid gap-10 md:grid-cols-3">
            {featuredVideos.map((v, i) => <Reveal key={v.id} delay={i * 0.08}><VideoTile video={v} /></Reveal>)}
          </div>
        </Section>
      )}

      <Section labelledBy="intro-title" className="border-t border-steel/50">
        <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-20">
          <Reveal>
            <div className="relative aspect-[4/5] overflow-hidden bg-coal">
              {media.portrait ? (
                <Image src={media.portrait} alt={`${s.artistName} portrait`} fill sizes="(max-width: 1024px) 100vw, 45vw" className="film film-hover object-cover object-[62%_40%]" />
              ) : (
                <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_30%_20%,rgba(217,151,63,0.25),transparent_55%),radial-gradient(circle_at_80%_90%,rgba(255,31,61,0.2),transparent_50%)]">
                  <span className="display text-[8rem] text-outline opacity-60">{s.artistName}</span>
                  <span className="absolute bottom-4 left-4"><PlaceholderTag label="Portrait pending" /></span>
                </div>
              )}
            </div>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="eyebrow mb-4 flex items-center gap-3"><span className="h-px w-8 bg-red" />{t("home.intro")}</p>
            <h2 id="intro-title" className="display text-6xl md:text-8xl">{s.artistName}</h2>
            <p className="mt-8 max-w-xl text-lg leading-relaxed text-bone/75">{s.shortBio}</p>
            <Link href="/about" className={`${buttonClass("outline")} mt-10`}>{t("common.readMore")} <ArrowRight className="h-4 w-4" /></Link>
          </Reveal>
        </div>
      </Section>

      {f.events && (
        <Section labelledBy="events-title" className="border-t border-steel/50">
          <SectionHeading id="events-title" eyebrow="Live" title={t("home.upcoming")} href="/events" linkLabel={t("common.viewAll")} />
          {upcoming.length > 0 ? (
            <ul className="border-t border-steel/70">{upcoming.slice(0, 4).map((e) => <EventRow key={e.id} event={e} />)}</ul>
          ) : (
            <p className="text-smoke">No upcoming performances announced. {f.booking && <Link className="text-red underline" href="/booking">Book FIXERR for your event.</Link>}</p>
          )}
        </Section>
      )}

      {f.studio && services.length > 0 && (
        <Section labelledBy="services-title" className="border-t border-steel/50">
          <SectionHeading id="services-title" eyebrow="Studio" title={t("home.services")} href="/studio" linkLabel={t("common.viewAll")} />
          <ul className="grid border-l border-t border-steel/70 sm:grid-cols-2 lg:grid-cols-4">
            {services.slice(0, 8).map((svc, i) => (
              <li key={svc.id} className="group relative border-b border-r border-steel/70 p-7 transition hover:bg-coal">
                <span className="text-xs tabular-nums text-red">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="display mt-6 text-3xl">{svc.name}</h3>
                <Link href={`/studio#${svc.slug}`} className="mt-6 inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-bone/60 after:absolute after:inset-0 group-hover:text-bone">Explore <ArrowRight className="h-3.5 w-3.5" /></Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {f.collaborations && collabs.length > 0 && (
        <Section labelledBy="collabs-title" className="border-t border-steel/50">
          <SectionHeading id="collabs-title" eyebrow="Network" title={t("home.collabs")} href="/collaborations" linkLabel={t("common.viewAll")} />
          <ul className="flex flex-wrap gap-x-10 gap-y-4">
            {collabs.slice(0, 12).map((c) => <li key={c.id} className="display text-4xl text-bone/70">{c.name}</li>)}
          </ul>
        </Section>
      )}

      {f.shop && products.length > 0 && (
        <Section labelledBy="merch-title" className="border-t border-steel/50">
          <SectionHeading id="merch-title" eyebrow="Shop" title={t("home.merch")} href="/shop" linkLabel={t("common.viewAll")} />
          <div className="grid grid-cols-2 gap-x-5 gap-y-10 lg:grid-cols-4">
            {products.slice(0, 4).map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </Section>
      )}

      {f.membership && (
        <Section labelledBy="fanclub-title">
          <div className="relative overflow-hidden border border-steel bg-coal px-6 py-16 md:px-16 md:py-24">
            <div aria-hidden className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-red/20 blur-3xl" />
            <div aria-hidden className="absolute -bottom-32 left-10 h-80 w-80 rounded-full bg-amber/10 blur-3xl" />
            <div className="relative max-w-2xl">
              <Crown className="h-8 w-8 text-red" aria-hidden />
              <h2 id="fanclub-title" className="display mt-6 text-6xl md:text-8xl">{t("home.fanclub")}</h2>
              <p className="mt-6 text-lg text-bone/70">Early previews, behind-the-scenes content and member-only drops.</p>
              <Link href="/membership" className={`${buttonClass("primary")} mt-10`}>{t("nav.membership")} <ArrowRight className="h-4 w-4" /></Link>
            </div>
          </div>
        </Section>
      )}

      {s.socials.instagram && (
        <Section labelledBy="ig-title" className="border-t border-steel/50">
          <SectionHeading id="ig-title" eyebrow="@fixerrmusic" title={t("home.instagram")} />
          {igCodes.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {igCodes.map((code) => (
                <iframe key={code} src={`https://www.instagram.com/p/${code}/embed`} title="Instagram post" loading="lazy" className="h-[560px] w-full border border-steel bg-coal" />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-start justify-between gap-6 border border-steel p-8 md:flex-row md:items-center">
              <p className="max-w-xl text-bone/70">Follow the latest from the studio, the road and the stage.</p>
              <a href={s.socials.instagram} target="_blank" rel="noopener noreferrer" className={buttonClass("outline")}>Follow on Instagram</a>
            </div>
          )}
        </Section>
      )}

      <Section labelledBy="nl-title" className="border-t border-steel/50">
        <div className="grid gap-10 md:grid-cols-2 md:items-end">
          <div>
            <p className="eyebrow mb-4">{t("home.newsletter")}</p>
            <h2 id="nl-title" className="display text-6xl md:text-7xl">{t("newsletter.title")}</h2>
          </div>
          <div>
            <p className="mb-5 text-bone/70">{t("newsletter.body")}</p>
            <NewsletterForm idPrefix="home" locale={locale} labels={{ email: t("common.email"), subscribe: t("common.subscribe"), success: t("newsletter.success") }} />
          </div>
        </div>
      </Section>
    </>
  );
}
