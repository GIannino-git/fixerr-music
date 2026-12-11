/**
 * MEDIA SLOTS
 *
 * The site ships with generated artwork only. To use official FIXERR MUSIC
 * photography (e.g. original files of the photos posted on
 * instagram.com/fixerrmusic), obtain the ORIGINAL files from the artist or
 * photographer, confirm usage rights in ASSET_LICENSES.md, then either:
 *
 *  1. copy them into /public/media using the names in scripts/sync-media.mjs
 *     (hero.jpg, portrait.jpg, gallery-1.jpg …) — detected automatically, or
 *  2. upload them in Admin → Media library and paste the public URL into
 *     Admin → System settings → "media" (overrides these defaults).
 *
 * Leave a slot null to keep the generated artwork.
 */
export type MediaSlots = {
  heroImage: string | null; // landscape, ≥ 2400px wide, JPG/WebP
  heroVideo: string | null; // short muted loop, MP4 (H.264), ≤ 8 MB
  heroPoster: string | null;
  portrait: string | null; // artist portrait for About / homepage intro (4:5)
  logo: string | null; // official logo (SVG preferred) — replaces the typographic wordmark
  gallery: { src: string; alt: string; credit: string }[];
  pressPhotos: { src: string; alt: string; credit: string; downloadUrl?: string }[];
};

import detected from "./media.generated.json";

/** Populated by scripts/sync-media.mjs from files in /public/media (runs before dev/build). */
export const defaultMedia: MediaSlots = detected as MediaSlots;
