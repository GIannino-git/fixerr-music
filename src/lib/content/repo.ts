import "server-only";
import { cache } from "react";
import { contentSource } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { camelize } from "@/lib/utils";
import * as demo from "./seed";
import type { Beat, BeatLicense, Collaboration, EventItem, ExclusiveContent, Giveaway, MembershipTier, Product, Release, Service, Track, Video } from "./types";

/**
 * Content repository. Reads from Supabase (RLS: published rows only) when
 * configured, otherwise from clearly-labelled demo placeholders.
 */
async function db() {
  if (contentSource() === "demo") return null;
  return createSupabaseServerClient();
}

function logError(scope: string, error: unknown) {
  console.error(`[content:${scope}]`, error instanceof Error ? error.message : error);
}

export const getReleases = cache(async (): Promise<Release[]> => {
  const s = await db();
  if (!s) return demo.demoReleases;
  const { data, error } = await s
    .from("releases")
    .select("*, tracks(*)")
    .eq("published", true)
    .order("release_date", { ascending: false });
  if (error) { logError("releases", error); return []; }
  return (data ?? []).map((row) => {
    const r = camelize<Release & { tracks: Track[] }>(row);
    return { ...r, featuring: r.featuring ?? [], producers: r.producers ?? [], streamingLinks: r.streamingLinks ?? [], tracks: (r.tracks ?? []).sort((a, b) => (a.trackNumber ?? 0) - (b.trackNumber ?? 0)).map((t) => ({ ...t, artist: t.artist ?? r.artist, releaseSlug: r.slug, coverUrl: t.coverUrl ?? r.coverUrl })) };
  });
});

export async function getRelease(slug: string): Promise<Release | null> {
  return (await getReleases()).find((r) => r.slug === slug) ?? null;
}

export const getVideos = cache(async (): Promise<Video[]> => {
  const s = await db();
  if (!s) return demo.demoVideos;
  const { data, error } = await s.from("videos").select("*").eq("published", true).order("published_at", { ascending: false });
  if (error) { logError("videos", error); return []; }
  return camelize<Video[]>(data ?? []);
});

export const getEvents = cache(async (): Promise<EventItem[]> => {
  const s = await db();
  if (!s) return demo.demoEvents;
  const { data, error } = await s.from("events").select("*").eq("published", true).order("starts_at", { ascending: true });
  if (error) { logError("events", error); return []; }
  return camelize<EventItem[]>(data ?? []).map((e) => ({ ...e, gallery: e.gallery ?? [] }));
});

export async function getEvent(slug: string) {
  return (await getEvents()).find((e) => e.slug === slug) ?? null;
}

export function splitEvents(events: EventItem[], now = new Date()) {
  const upcoming = events.filter((e) => new Date(e.endsAt ?? e.startsAt) >= now).sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt));
  const past = events.filter((e) => new Date(e.endsAt ?? e.startsAt) < now).sort((a, b) => +new Date(b.startsAt) - +new Date(a.startsAt));
  return { upcoming, past };
}

export const getServices = cache(async (): Promise<Service[]> => {
  const s = await db();
  if (!s) return demo.demoServices;
  const { data, error } = await s.from("services").select("*").eq("active", true).order("sort_order");
  if (error) { logError("services", error); return []; }
  return camelize<Service[]>(data ?? []).map((x) => ({ ...x, exampleTrackIds: x.exampleTrackIds ?? [], portfolio: x.portfolio ?? [] }));
});

export const getBeatLicenses = cache(async (): Promise<BeatLicense[]> => {
  const s = await db();
  if (!s) return demo.demoBeatLicenses;
  const { data, error } = await s.from("beat_licenses").select("*").eq("active", true).order("sort_order");
  if (error) { logError("beat_licenses", error); return []; }
  return camelize<BeatLicense[]>(data ?? []);
});

export const getBeats = cache(async (): Promise<Beat[]> => {
  const s = await db();
  if (!s) return demo.demoBeats;
  const { data, error } = await s.from("beats").select("*, beat_prices(license_id, price_usd_cents)").neq("status", "hidden").order("created_at", { ascending: false });
  if (error) { logError("beats", error); return []; }
  return (data ?? []).map((row) => {
    const b = camelize<Beat & { beatPrices: { licenseId: string; priceUsdCents: number }[] }>(row);
    return { ...b, prices: b.beatPrices ?? [] };
  });
});

export const getProducts = cache(async (): Promise<Product[]> => {
  const s = await db();
  if (!s) return demo.demoProducts;
  const { data, error } = await s.from("products").select("*, product_variants(*, inventory(quantity))").eq("active", true).order("created_at", { ascending: false });
  if (error) { logError("products", error); return []; }
  return (data ?? []).map((row) => {
    const p = camelize<Product & { productVariants: Array<{ id: string; name: string; sku: string; priceUsdCents: number | null; inventory: { quantity: number } | { quantity: number }[] | null }> }>(row);
    return {
      ...p,
      images: p.images ?? [],
      variants: (p.productVariants ?? []).map((v) => ({ id: v.id, name: v.name, sku: v.sku, priceUsdCents: v.priceUsdCents, stock: Array.isArray(v.inventory) ? (v.inventory[0]?.quantity ?? 0) : (v.inventory?.quantity ?? 0) })),
    };
  });
});

export async function getProduct(slug: string) {
  return (await getProducts()).find((p) => p.slug === slug) ?? null;
}

export const getMembershipTiers = cache(async (): Promise<MembershipTier[]> => {
  const s = await db();
  if (!s) return demo.demoTiers;
  const { data, error } = await s.from("memberships").select("*").order("sort_order");
  if (error) { logError("memberships", error); return demo.demoTiers; }
  return camelize<MembershipTier[]>(data ?? []);
});

/** Metadata only (titles/summaries). Protected bodies/media are fetched server-side after an entitlement check. */
export const getExclusiveContentIndex = cache(async (): Promise<ExclusiveContent[]> => {
  const s = await db();
  if (!s) return demo.demoExclusive;
  const { data, error } = await s.from("exclusive_content_index").select("*").order("published_at", { ascending: false });
  if (error) { logError("exclusive", error); return []; }
  return camelize<ExclusiveContent[]>(data ?? []);
});

export const getGiveaways = cache(async (): Promise<Giveaway[]> => {
  const s = await db();
  if (!s) return demo.demoGiveaways;
  const { data, error } = await s.from("giveaways").select("*").in("status", ["published", "closed", "winner_announced"]).not("rules_approved_at", "is", null).order("ends_at", { ascending: false });
  if (error) { logError("giveaways", error); return []; }
  return camelize<Giveaway[]>(data ?? []).map((g) => ({ ...g, requirements: g.requirements ?? [] }));
});

export const getCollaborations = cache(async (): Promise<Collaboration[]> => {
  const s = await db();
  if (!s) return demo.demoCollaborations;
  const { data, error } = await s.from("collaborations").select("*").eq("verified", true).eq("published", true).order("sort_order");
  if (error) { logError("collaborations", error); return []; }
  return camelize<Collaboration[]>(data ?? []);
});

export const getPageContent = cache(async (key: string): Promise<{ body: string; reviewed: boolean } | null> => {
  const s = await db();
  if (!s) return null;
  const { data } = await s.from("website_settings").select("value").eq("key", `page:${key}`).maybeSingle();
  return (data?.value as { body: string; reviewed: boolean } | undefined) ?? null;
});
