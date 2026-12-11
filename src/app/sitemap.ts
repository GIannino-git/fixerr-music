import type { MetadataRoute } from "next";
import { getEvents, getProducts, getReleases } from "@/lib/content/repo";
import { getSiteSettings } from "@/lib/settings";
import { publicReleases } from "@/lib/music";
import { absoluteUrl, warnIfSiteUrlMissing } from "@/lib/seo";
import { ContentUnavailableError } from "@/lib/content/repo";

// Generated per request so newly published content (Supabase) appears without a rebuild.
export const dynamic = "force-dynamic";

/**
 * Public, indexable URLs only. Never list /admin, /account, /cart, /checkout,
 * /login, /register, /invite or /exclusive (all noindex), and never placeholder
 * or unpublished content (the repo already returns published rows only).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  warnIfSiteUrlMissing();
  // If the content database is unavailable, still serve the static pages rather than failing the whole sitemap.
  const orEmpty = <T,>(p: Promise<T[]>) => p.catch((e: unknown) => { if (e instanceof ContentUnavailableError) return [] as T[]; throw e; });
  const [s, releases, events, products] = await Promise.all([getSiteSettings(), orEmpty(getReleases()), orEmpty(getEvents()), orEmpty(getProducts())]);
  const f = s.features;
  const staticPaths = ["/", "/about", "/contact", "/privacy", "/terms",
    ...(f.music ? ["/music"] : []), ...(f.videos ? ["/videos"] : []), ...(f.events ? ["/events"] : []), ...(f.studio ? ["/studio"] : []), ...(f.beats ? ["/beats"] : []),
    ...(f.collaborations ? ["/collaborations"] : []), ...(f.booking ? ["/booking"] : []), ...(f.shop ? ["/shop"] : []), ...(f.membership ? ["/membership"] : []), ...(f.giveaways ? ["/giveaways"] : []), ...(f.pressKit ? ["/press-kit"] : [])];
  return [
    ...staticPaths.map((p) => ({ url: absoluteUrl(p), changeFrequency: "weekly" as const, priority: p === "/" ? 1 : 0.7 })),
    // lastModified = release date: the only date the content model has for a release.
    ...(f.music ? publicReleases(releases).filter((r) => !r.isPlaceholder).map((r) => ({ url: absoluteUrl(`/music/${r.slug}`), lastModified: r.releaseDate, priority: 0.8 })) : []),
    // Events and products have no modification date in the content model, so no lastmod.
    ...(f.events ? events.filter((e) => !e.isPlaceholder).map((e) => ({ url: absoluteUrl(`/events/${e.slug}`), priority: 0.6 })) : []),
    ...(f.shop ? products.filter((p) => !p.isPlaceholder).map((p) => ({ url: absoluteUrl(`/shop/${p.slug}`), priority: 0.6 })) : []),
  ];
}
