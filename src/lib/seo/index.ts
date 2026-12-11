import type { Metadata } from "next";
import { siteUrl } from "@/config/site";
import { log } from "@/lib/log";
import type { Release } from "@/lib/content/types";

/**
 * SEO helpers. Every absolute URL the site emits (canonical, Open Graph,
 * JSON-LD, sitemap, robots) must come from `siteUrl` via `absoluteUrl()`, so a
 * single env var (NEXT_PUBLIC_SITE_URL) controls them all. See docs/SEO.md.
 */

/** True when NEXT_PUBLIC_SITE_URL is unset and `siteUrl` is the localhost fallback. */
export const siteUrlIsFallback = !process.env.NEXT_PUBLIC_SITE_URL;

let warnedMissing = false;
let warnedRefused = false;

/** Logs one warning per process when a production build/server runs without NEXT_PUBLIC_SITE_URL. */
export function warnIfSiteUrlMissing(): void {
  if (!siteUrlIsFallback || process.env.NODE_ENV !== "production" || warnedMissing) return;
  warnedMissing = true;
  log.warn("seo", "site_url_missing", { fallback: siteUrl, fix: "Set NEXT_PUBLIC_SITE_URL for every deployment." });
}

/**
 * The single indexing switch, used by both the robots <meta> (root layout) and
 * /robots.txt. Indexing is allowed only when ALLOW_INDEXING=true AND
 * NEXT_PUBLIC_SITE_URL is set; otherwise it fails safe (noindex + Disallow: /)
 * and logs an error, so the site is never indexed with localhost URLs.
 */
export function indexingAllowed(): boolean {
  if (process.env.ALLOW_INDEXING !== "true") return false;
  if (siteUrlIsFallback) {
    if (!warnedRefused) {
      warnedRefused = true;
      log.error("seo", "indexing_refused_site_url_missing", { fix: "Set NEXT_PUBLIC_SITE_URL and rebuild; indexing stays off (noindex, Disallow: /)." });
    }
    return false;
  }
  return true;
}

/** Absolute URL on this site for a path ("/music/x"). Absolute http(s) URLs pass through unchanged. */
export function absoluteUrl(path = "/"): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${siteUrl}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Collapses whitespace and cuts at a word boundary so descriptions never end mid-word. */
export function metaDescription(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const atWord = cut.lastIndexOf(" ") > max * 0.6 ? cut.slice(0, cut.lastIndexOf(" ")) : cut;
  return `${atWord.replace(/[\s,;:.\-—]+$/, "")}…`;
}

/** Default share image: the file-based `src/app/opengraph-image.tsx` route (1200x630). */
export const defaultOgImage = { url: "/opengraph-image", width: 1200, height: 630, alt: "FIXERR MUSIC" } as const;

type OgType = "website" | "music.song" | "music.album";

/**
 * Open Graph + Twitter + canonical for a page that needs its own share data.
 * A page-level `openGraph` replaces the root one entirely (no deep merge), so
 * siteName/locale/images are set again here. `image` falls back to the default.
 */
export function shareMetadata(opts: {
  path: string;
  title: string;
  description: string;
  siteName: string;
  type?: OgType;
  image?: string | null;
  imageAlt?: string;
  releaseDate?: string;
}): Pick<Metadata, "alternates" | "openGraph" | "twitter"> {
  const images = opts.image ? [{ url: opts.image, alt: opts.imageAlt ?? opts.title }] : [defaultOgImage];
  const base = { title: opts.title, description: opts.description, url: opts.path, siteName: opts.siteName, locale: "en_US", images };
  const openGraph: Metadata["openGraph"] =
    opts.type === "music.album"
      ? { ...base, type: "music.album", ...(opts.releaseDate ? { releaseDate: opts.releaseDate } : {}) }
      : opts.type === "music.song"
        ? { ...base, type: "music.song" }
        : { ...base, type: "website" };
  return {
    alternates: { canonical: opts.path },
    openGraph,
    twitter: { card: "summary_large_image", title: opts.title, description: opts.description, images: images.map((i) => i.url) },
  };
}

/** Open Graph type for a release: albums and EPs are music.album, everything else music.song. */
export function releaseOgType(type: Release["type"]): "music.album" | "music.song" {
  return type === "album" || type === "ep" ? "music.album" : "music.song";
}

/* ---------------------------------------------------------------- JSON-LD */

export const ORG_ID = `${siteUrl}/#organization`;
export const WEBSITE_ID = `${siteUrl}/#website`;

/**
 * Site-wide graph: WebSite + the MusicGroup (a schema.org Organization subtype).
 * `sameAs` must only contain profiles management has verified (Admin settings).
 */
export function siteJsonLd(s: { brandName: string; socials: Record<string, string | undefined> }) {
  const sameAs = Object.values(s.socials).filter((u): u is string => typeof u === "string" && /^https:\/\//i.test(u));
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", "@id": WEBSITE_ID, url: absoluteUrl("/"), name: s.brandName, publisher: { "@id": ORG_ID } },
      { "@type": "MusicGroup", "@id": ORG_ID, name: s.brandName, url: absoluteUrl("/"), ...(sameAs.length ? { sameAs } : {}) },
    ],
  };
}

/** BreadcrumbList for a detail page: Home > section > item. */
export function breadcrumbJsonLd(trail: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Home", path: "/" }, ...trail].map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: absoluteUrl(c.path) })),
  };
}

/** ItemList of detail-page URLs. Returns null for an empty list so callers can skip the script. */
export function itemListJsonLd(items: { name: string; path: string }[]) {
  if (!items.length) return null;
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, url: absoluteUrl(it.path) })),
  };
}
