// Detects official photos dropped into /public/media and writes a manifest the
// site reads at build time. Run automatically before `dev` and `build`.
// Expected names (any of .jpg .jpeg .png .webp .avif):
//   hero.*            landscape hero image (e.g. the B&W skyline photo)
//   hero.mp4          optional muted hero loop
//   portrait.*        artist portrait (About + homepage intro)
//   logo.svg|png      official logo
//   gallery-1..12.*   gallery / press photos
import { existsSync, readdirSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dir = join(process.cwd(), "public", "media");
const files = existsSync(dir) ? readdirSync(dir) : [];
const img = /\.(jpe?g|png|webp|avif)$/i;
const find = (base) => files.find((f) => f.toLowerCase().startsWith(`${base}.`) && img.test(f));
const credits = existsSync(join(dir, "credits.json")) ? JSON.parse(readFileSync(join(dir, "credits.json"), "utf8")) : {};

const gallery = files
  .filter((f) => /^gallery-\d+\./i.test(f) && img.test(f))
  .sort((a, b) => parseInt(a.split("-")[1]) - parseInt(b.split("-")[1]))
  .map((f) => ({ src: `/media/${f}`, alt: credits[f]?.alt ?? "FIXERR MUSIC photo", credit: credits[f]?.credit ?? "[Photographer credit — confirm]" }));

const manifest = {
  heroImage: find("hero") ? `/media/${find("hero")}` : null,
  heroVideo: files.includes("hero.mp4") ? "/media/hero.mp4" : null,
  heroPoster: find("hero") ? `/media/${find("hero")}` : null,
  portrait: find("portrait") ? `/media/${find("portrait")}` : null,
  logo: files.find((f) => /^logo\.(svg|png)$/i.test(f)) ? `/media/${files.find((f) => /^logo\.(svg|png)$/i.test(f))}` : null,
  gallery,
  pressPhotos: gallery.map((g) => ({ ...g, downloadUrl: g.src })),
};
writeFileSync(join(process.cwd(), "src", "config", "media.generated.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log(`[media] hero:${!!manifest.heroImage} portrait:${!!manifest.portrait} logo:${!!manifest.logo} gallery:${gallery.length}`);
