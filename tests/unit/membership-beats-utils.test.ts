import { describe, expect, it } from "vitest";
import { hasTierAccess, tierRank, type TierKey } from "@/lib/membership";
import { canPurchase, purchasableLicenses } from "@/lib/beats";
import { camelize, cn, formatDuration, isSafeHttpUrl, slugify, youtubeId } from "@/lib/utils";
import type { Beat, BeatLicense } from "@/lib/content/types";

describe("hasTierAccess", () => {
  const tiers: TierKey[] = ["none", "free", "vip", "all_access"];
  it("public content is open to everyone", () => {
    for (const t of tiers) expect(hasTierAccess(t, "public")).toBe(true);
  });
  it("requires a rank at least as high as the requirement", () => {
    expect(hasTierAccess("none", "free")).toBe(false);
    expect(hasTierAccess("free", "free")).toBe(true);
    expect(hasTierAccess("free", "vip")).toBe(false);
    expect(hasTierAccess("vip", "vip")).toBe(true);
    expect(hasTierAccess("vip", "all_access")).toBe(false);
    expect(hasTierAccess("all_access", "vip")).toBe(true);
    expect(hasTierAccess("all_access", "all_access")).toBe(true);
  });
  it("ranks are strictly increasing", () => {
    expect(tierRank.none < tierRank.free && tierRank.free < tierRank.vip && tierRank.vip < tierRank.all_access).toBe(true);
  });
});

describe("beats licensing", () => {
  const licenses: BeatLicense[] = [
    { id: "l1", key: "basic_mp3", name: "Basic", deliverables: "", terms: "", isExclusive: false, active: true },
    { id: "l2", key: "exclusive", name: "Excl", deliverables: "", terms: "", isExclusive: true, active: true },
    { id: "l3", key: "trackout", name: "Off", deliverables: "", terms: "", isExclusive: false, active: false },
  ];
  const beat = (status: Beat["status"]): Beat => ({
    id: "b", slug: "b", title: "B", bpm: 90, musicalKey: "C", genre: "g", mood: "m", producer: "p", status,
    prices: [{ licenseId: "l1", priceUsdCents: 100 }, { licenseId: "l2", priceUsdCents: 900 }, { licenseId: "l3", priceUsdCents: 300 }, { licenseId: "missing", priceUsdCents: 1 }],
  });
  it("lists only active licences that exist, with prices", () => {
    expect(purchasableLicenses(beat("available"), licenses).map((x) => [x.license.id, x.priceUsdCents])).toEqual([["l1", 100], ["l2", 900]]);
  });
  it("nothing is purchasable once sold exclusive or hidden", () => {
    expect(purchasableLicenses(beat("sold_exclusive"), licenses)).toEqual([]);
    expect(purchasableLicenses(beat("hidden"), licenses)).toEqual([]);
    expect(canPurchase(beat("sold_exclusive"), "l1", licenses)).toBe(false);
  });
  it("canPurchase checks licence id", () => {
    expect(canPurchase(beat("available"), "l1", licenses)).toBe(true);
    expect(canPurchase(beat("available"), "l3", licenses)).toBe(false);
    expect(canPurchase(beat("available"), "missing", licenses)).toBe(false);
  });
});

describe("isSafeHttpUrl", () => {
  it.each(["https://fixerr.example", "http://localhost:3100/x"])("accepts %s", (u) => expect(isSafeHttpUrl(u)).toBe(true));
  it.each(["javascript:alert(1)", " JAVASCRIPT:alert(1)", "data:text/html,x", "mailto:a@b.c", "//evil.example", "/relative", "", null, undefined, "not a url"])(
    "rejects %s",
    (u) => expect(isSafeHttpUrl(u as string | null | undefined)).toBe(false),
  );
});

describe("slugify", () => {
  it("lower-cases, strips accents and collapses separators", () => {
    expect(slugify("Hello World")).toBe("hello-world");
    expect(slugify("  Curaçao  Ñoño -- Fête! ")).toBe("curacao-nono-fete");
    expect(slugify("Already-a-slug")).toBe("already-a-slug");
    expect(slugify("!!!")).toBe("");
  });
  it("limits to 80 characters", () => {
    expect(slugify("a".repeat(200)).length).toBe(80);
  });
  // BUG (Low): truncation happens after trimming dashes, so a slug cut at a separator
  // ends with "-" and fails the admin slug rule /^[a-z0-9]+(-[a-z0-9]+)*$/. src/lib/utils.ts:11-12.
  it("FIXED: truncated slug never ends with a dash", () => {
    expect(slugify(`${"a".repeat(79)} bcd`)).not.toMatch(/-$/);
  });
});

describe("youtubeId", () => {
  const ID = "dQw4w9WgXcQ";
  it.each([
    ID,
    ` ${ID} `,
    `https://www.youtube.com/watch?v=${ID}`,
    `https://youtube.com/watch?v=${ID}&t=42s`,
    `https://m.youtube.com/watch?v=${ID}`,
    `https://music.youtube.com/watch?v=${ID}&list=x`,
    `https://youtu.be/${ID}`,
    `https://youtu.be/${ID}?si=abc`,
    `https://www.youtube.com/embed/${ID}`,
    `https://www.youtube-nocookie.com/embed/${ID}`,
    `https://www.youtube.com/shorts/${ID}`,
    `https://www.youtube.com/live/${ID}`,
  ])("extracts the id from %s", (input) => {
    expect(youtubeId(input)).toBe(ID);
  });
  it.each([null, undefined, "", "short", "https://vimeo.com/123", "https://www.youtube.com/watch?v=bad", "https://www.youtube.com/", "not a url at all"])(
    "returns null for %s",
    (input) => expect(youtubeId(input as string | null | undefined)).toBeNull(),
  );
  // BUG (Low): hostname check uses endsWith("youtube.com"), so look-alike hosts such as
  // "notyoutube.com" are accepted. src/lib/utils.ts:50.
  it("FIXED: rejects look-alike host notyoutube.com", () => {
    expect(youtubeId(`https://notyoutube.com/watch?v=${ID}`)).toBeNull();
  });
  // BUG (Low): youtu.be paths are not validated against the 11-char id pattern.
  // src/lib/utils.ts:49.
  it("FIXED: rejects an invalid youtu.be id", () => {
    expect(youtubeId("https://youtu.be/abc")).toBeNull();
  });
});

describe("misc utils", () => {
  it("cn joins truthy classes", () => {
    expect(cn("a", false, null, undefined, "b")).toBe("a b");
  });
  it("camelize converts nested snake_case keys and keeps Dates", () => {
    const d = new Date(0);
    expect(camelize({ price_usd_cents: 1, nested_obj: { is_exclusive: true }, list_items: [{ license_id: "x" }], created_at: d })).toEqual({
      priceUsdCents: 1, nestedObj: { isExclusive: true }, listItems: [{ licenseId: "x" }], createdAt: d,
    });
  });
  it("formatDuration", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(65)).toBe("1:05");
    expect(formatDuration(3599.9)).toBe("59:59");
    expect(formatDuration(-1)).toBe("0:00");
    expect(formatDuration(Number.NaN)).toBe("0:00");
  });
});
