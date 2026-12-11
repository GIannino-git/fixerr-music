import type { Metadata } from "next";
import Image from "next/image";
import { Download, Mail } from "lucide-react";
import { PageHero, Section, PlaceholderTag } from "@/components/ui/Section";
import { RichText } from "@/components/ui/RichText";
import { Logo } from "@/components/ui/Logo";
import { PlayButton } from "@/components/music/PlayButton";
import { VideoTile } from "@/components/media/VideoTile";
import { buttonClass } from "@/components/ui/Button";
import { SocialIcon, platformLabels } from "@/components/ui/SocialIcon";
import { requireFeature } from "@/lib/features";
import { getMedia } from "@/lib/media";
import { getPageContent, getReleases, getVideos } from "@/lib/content/repo";
import { publicReleases, toPlayerTracks } from "@/lib/music";
import { isSafeHttpUrl } from "@/lib/utils";
import type { SocialPlatform } from "@/config/site";

export const metadata: Metadata = { title: "Electronic Press Kit", description: "Biography, photos, music, videos, riders and contacts for organisers and media.", alternates: { canonical: "/press-kit" } };

function Block({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="border-t border-steel/70 py-14">
      <h2 id={`${id}-h`} className="display mb-8 text-4xl md:text-5xl">{title}</h2>
      {children}
    </section>
  );
}

export default async function PressKitPage() {
  const s = await requireFeature("pressKit");
  const [media, bio, releases, videos] = await Promise.all([getMedia(), getPageContent("press-bio"), getReleases(), getVideos()]);
  const tracks = publicReleases(releases).flatMap((r) => toPlayerTracks(r.tracks, r)).slice(0, 6);
  const live = videos.filter((v) => v.visibility === "public" && (v.category === "live" || v.category === "official")).slice(0, 4);
  const socials = Object.entries(s.socials).filter(([, u]) => isSafeHttpUrl(u)) as [SocialPlatform, string][];
  const contact = s.epk.managementContact || s.managementEmail || s.bookingEmail;
  return (
    <>
      <PageHero eyebrow="EPK" title="Press kit" intro="Everything event organisers, sponsors and media need in one place.">
        <div className="mt-8 flex flex-wrap gap-3">
          {s.epk.pressKitPdfUrl && (s.epk.pressKitPdfUrl.startsWith("/") || isSafeHttpUrl(s.epk.pressKitPdfUrl)) ? (
            <a href={s.epk.pressKitPdfUrl} className={buttonClass("primary")} download><Download className="h-4 w-4" /> Download press kit (PDF)</a>
          ) : <span className="inline-flex items-center gap-2 border border-dashed border-steel px-5 py-3 text-xs uppercase tracking-[0.16em] text-smoke">PDF press kit pending</span>}
          {s.features.booking && <a href="/booking" className={buttonClass("outline")}>Booking request</a>}
        </div>
      </PageHero>
      <Section className="py-6 md:py-10">
        <Block id="bio" title="Official biography">{bio ? <RichText text={bio.body} /> : <div className="space-y-3"><PlaceholderTag label="Pending" /><p className="text-bone/70">{s.shortBio}</p></div>}</Block>
        <Block id="logo" title="Logo">
          <div className="flex flex-wrap items-center gap-6">
            <div className="grid h-40 w-72 place-items-center border border-steel bg-ink"><Logo src={media.logo} className="h-10" /></div>
            <div className="grid h-40 w-72 place-items-center border border-steel bg-bone text-ink"><Logo src={media.logo} className="h-10" /></div>
            {media.logo ? <a href={media.logo} download className={buttonClass("outline")}><Download className="h-4 w-4" /> Download logo</a> : <PlaceholderTag label="Official logo pending" />}
          </div>
        </Block>
        <Block id="photos" title="Press photos">
          {media.pressPhotos.length ? (
            <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {media.pressPhotos.map((p) => (
                <li key={p.src}>
                  <div className="relative aspect-[4/5] overflow-hidden"><Image src={p.src} alt={p.alt} fill sizes="25vw" className="object-cover" /></div>
                  <div className="mt-2 flex items-center justify-between text-xs text-smoke"><span>{p.credit}</span><a href={p.downloadUrl ?? p.src} download className="inline-flex items-center gap-1 text-bone hover:text-red"><Download className="h-3.5 w-3.5" /> Hi-res</a></div>
                </li>
              ))}
            </ul>
          ) : <p className="text-smoke">High-resolution press photographs will be published here once rights and credits are confirmed.</p>}
        </Block>
        <Block id="music" title="Music samples">
          {tracks.length ? (
            <ul className="divide-y divide-steel/70 border-y border-steel/70">
              {tracks.map((t, i) => <li key={t.id} className="flex items-center gap-4 py-3"><PlayButton tracks={tracks} index={i} size="sm" /><span className="flex-1">{t.title}</span><span className="text-sm text-smoke">{t.artist}</span></li>)}
            </ul>
          ) : <p className="text-smoke">No samples published yet.</p>}
        </Block>
        {live.length > 0 && <Block id="videos" title="Performance videos"><div className="grid gap-8 md:grid-cols-2">{live.map((v) => <VideoTile key={v.id} video={v} />)}</div></Block>}
        <Block id="achievements" title="Verified achievements">
          {s.epk.achievements.length ? (
            <ul className="space-y-3">{s.epk.achievements.map((a) => <li key={a.text} className="flex flex-col border-l-2 border-red pl-4"><span>{a.text}</span><span className="text-xs text-smoke">Source: {a.source}</span></li>)}</ul>
          ) : <p className="text-smoke">Achievements are listed only after verification by management.</p>}
        </Block>
        <div className="grid gap-x-12 md:grid-cols-2">
          <Block id="tech" title="Technical rider"><RichText text={s.epk.technicalRider} /></Block>
          <Block id="hosp" title="Hospitality rider"><RichText text={s.epk.hospitalityRider} /></Block>
        </div>
        <Block id="contact" title="Management & booking">
          <div className="flex flex-wrap items-center gap-6">
            {contact ? <a href={`mailto:${contact}`} className="inline-flex items-center gap-2 text-lg underline"><Mail className="h-5 w-5 text-red" /> {contact}</a> : <PlaceholderTag label="Management contact pending" />}
            <ul className="flex gap-3">{socials.map(([p, u]) => <li key={p}><a href={u} target="_blank" rel="noopener noreferrer" aria-label={platformLabels[p]} className="grid h-11 w-11 place-items-center border border-steel hover:border-red hover:text-red"><SocialIcon platform={p} /></a></li>)}</ul>
          </div>
        </Block>
      </Section>
    </>
  );
}
