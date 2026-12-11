import type { Release, Track } from "@/lib/content/types";
import type { PlayerTrack } from "@/components/music/PlayerProvider";

export function toPlayerTracks(tracks: Track[], release?: Pick<Release, "coverUrl" | "slug">): PlayerTrack[] {
  return tracks
    .filter((t): t is Track & { previewUrl: string } => Boolean(t.previewUrl))
    .map((t) => ({ id: t.id, title: t.title, artist: t.artist, coverUrl: t.coverUrl ?? release?.coverUrl ?? null, previewUrl: t.previewUrl, href: `/music/${t.releaseSlug || release?.slug}` }));
}

export function publicReleases(releases: Release[]) {
  return releases.filter((r) => r.visibility === "public" && r.type !== "unreleased");
}

export const releaseTypeLabels: Record<Release["type"], string> = {
  single: "Single", album: "Album", ep: "EP", remix: "Remix", collaboration: "Collaboration", production: "Produced", unreleased: "Unreleased",
};

const platformNames: Record<string, string> = {
  spotify: "Spotify", appleMusic: "Apple Music", apple_music: "Apple Music", youtubeMusic: "YouTube Music", youtube_music: "YouTube Music", youtube: "YouTube", soundcloud: "SoundCloud", audiomack: "Audiomack", deezer: "Deezer", tidal: "TIDAL", amazon: "Amazon Music",
};
export const platformName = (p: string) => platformNames[p] ?? p;
