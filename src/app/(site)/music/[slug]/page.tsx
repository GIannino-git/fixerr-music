import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { ArrowLeft } from "lucide-react";
import { getRelease } from "@/lib/content/repo";
import { requireFeature } from "@/lib/features";
import { Cover } from "@/components/ui/Cover";
import { TiltCover } from "@/components/music/TiltCover";
import { PlayButton } from "@/components/music/PlayButton";
import { StreamingLinks } from "@/components/music/StreamingLinks";
import { ShareButton } from "@/components/ui/ShareButton";
import { LiteYouTube } from "@/components/media/LiteYouTube";
import { PlaceholderTag } from "@/components/ui/Section";
import { toPlayerTracks, releaseTypeLabels } from "@/lib/music";
import { formatDate, formatDuration, youtubeId } from "@/lib/utils";
import { jsonLd } from "@/lib/security/sanitize";
import { siteUrl } from "@/config/site";
import { getSiteSettings } from "@/lib/settings";
import { breadcrumbJsonLd, metaDescription, releaseOgType, shareMetadata } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [r, s] = await Promise.all([getRelease((await params).slug), getSiteSettings()]);
  // Same visibility rule as the page body: unreleased/member-only releases 404.
  if (!r || r.visibility !== "public" || r.type === "unreleased") return { title: "Release not found" };
  // The root template already appends the brand; only name a different lead artist.
  const title = r.artist && r.artist !== s.artistName ? `${r.title} by ${r.artist}` : r.title;
  const description = metaDescription(r.description);
  return {
    title,
    description,
    ...shareMetadata({ path: `/music/${r.slug}`, title, description, siteName: s.brandName, type: releaseOgType(r.type), image: r.coverUrl, imageAlt: `${r.title} cover art`, releaseDate: r.releaseDate }),
  };
}

export default async function ReleasePage({ params }: Props) {
  await requireFeature("music");
  const r = await getRelease((await params).slug);
  // Unreleased / member-only releases are never served on the public route.
  if (!r || r.visibility !== "public" || r.type === "unreleased") notFound();
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const tracks = toPlayerTracks(r.tracks, r);
  const yt = youtubeId(r.youtubeId);
  const ld = {
    "@context": "https://schema.org",
    "@type": r.tracks.length > 1 ? "MusicAlbum" : "MusicRecording",
    name: r.title,
    url: `${siteUrl}/music/${r.slug}`,
    byArtist: { "@type": "MusicGroup", name: r.artist },
    datePublished: r.releaseDate,
    genre: r.genre.startsWith("[") ? undefined : r.genre,
    image: r.coverUrl ?? undefined,
    ...(r.tracks.length > 1 ? { numTracks: r.tracks.length, track: r.tracks.map((t) => ({ "@type": "MusicRecording", name: t.title })) } : {}),
  };

  return (
    <article className="mx-auto max-w-[1400px] px-5 pb-24 pt-32 md:px-10 md:pt-40">
      <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
      <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbJsonLd([{ name: "Music", path: "/music" }, { name: r.title, path: `/music/${r.slug}` }])) }} />
      <Link href="/music" className="mb-10 inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-smoke hover:text-bone"><ArrowLeft className="h-4 w-4" /> All music</Link>
      <div className="grid gap-12 lg:grid-cols-[minmax(0,520px)_1fr] lg:gap-20">
        <TiltCover><Cover src={r.coverUrl} title={r.title} priority className="shadow-[0_40px_120px_-30px_rgba(255,31,61,0.35)]" /></TiltCover>
        <div>
          <p className="eyebrow mb-4">{releaseTypeLabels[r.type]} · {formatDate(r.releaseDate)}</p>
          <h1 className="display text-6xl md:text-8xl">{r.title}</h1>
          <p className="mt-3 text-lg text-bone/80">{r.artist}{r.featuring.length > 0 && <span className="text-smoke"> feat. {r.featuring.join(", ")}</span>}</p>
          {r.isPlaceholder && <div className="mt-3"><PlaceholderTag /></div>}
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <PlayButton tracks={tracks} variant="text" label="Play preview" />
            <ShareButton title={`${r.title} — ${r.artist}`} path={`/music/${r.slug}`} />
          </div>
          <p className="mt-8 max-w-2xl leading-relaxed text-bone/75">{r.description}</p>
          <dl className="mt-8 grid max-w-xl grid-cols-2 gap-6 border-y border-steel py-6 text-sm">
            <div><dt className="eyebrow mb-1">Genre</dt><dd>{r.genre}</dd></div>
            <div><dt className="eyebrow mb-1">Release date</dt><dd>{formatDate(r.releaseDate)}</dd></div>
            <div className="col-span-2"><dt className="eyebrow mb-1">Produced by</dt><dd>{r.producers.length ? r.producers.join(", ") : "—"}</dd></div>
          </dl>
          <div className="mt-8"><p className="eyebrow mb-3">Listen on</p><StreamingLinks links={r.streamingLinks} /></div>
        </div>
      </div>

      {r.tracks.length > 0 && (
        <section className="mt-20" aria-labelledby="tracklist">
          <h2 id="tracklist" className="display mb-6 text-4xl">Tracklist</h2>
          <ol className="border-t border-steel">
            {r.tracks.map((tr) => {
              const idx = tracks.findIndex((x) => x.id === tr.id);
              return (
                <li key={tr.id} className="flex items-center gap-4 border-b border-steel/70 py-3">
                  <span className="w-8 text-sm tabular-nums text-smoke">{String(tr.trackNumber ?? 0).padStart(2, "0")}</span>
                  {idx >= 0 ? <PlayButton tracks={tracks} index={idx} size="sm" /> : <span className="grid h-9 w-9 place-items-center text-[0.55rem] uppercase text-smoke" title="Preview unavailable">—</span>}
                  <span className="flex-1 font-medium">{tr.title}</span>
                  <span className="text-sm tabular-nums text-smoke">{tr.durationSec ? formatDuration(tr.durationSec) : idx < 0 ? "No preview" : ""}</span>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {yt && (
        <section className="mt-20" aria-labelledby="mv"><h2 id="mv" className="display mb-6 text-4xl">Official music video</h2><LiteYouTube id={yt} title={`${r.title} — official video`} /></section>
      )}
    </article>
  );
}
