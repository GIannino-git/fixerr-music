/**
 * src/app/sitemap.ts: static URLs survive a content outage; other errors still propagate.
 */
import { beforeEach, describe, expect, test, vi } from "vitest";
import { defaultSettings } from "@/config/site";

const getReleases = vi.fn();
const getEvents = vi.fn();
const getProducts = vi.fn();
vi.mock("@/lib/content/repo", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/content/repo")>();
  return { ...real, getReleases: () => getReleases(), getEvents: () => getEvents(), getProducts: () => getProducts() };
});
vi.mock("@/lib/settings", () => ({ getSiteSettings: async () => defaultSettings }));

const { default: sitemap } = await import("@/app/sitemap");
const { ContentUnavailableError } = await import("@/lib/content/repo");

const paths = (entries: Array<{ url: string }>) => entries.map((e) => new URL(e.url).pathname);

beforeEach(() => {
  for (const m of [getReleases, getEvents, getProducts]) m.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("sitemap", () => {
  test("ContentUnavailableError from every reader: still returns the static URLs", async () => {
    for (const m of [getReleases, getEvents, getProducts]) m.mockRejectedValue(new ContentUnavailableError("x"));
    const p = paths(await sitemap());
    expect(p).toEqual(expect.arrayContaining(["/", "/about", "/contact", "/privacy", "/terms", "/music", "/events", "/shop"]));
    expect(p.some((x) => /^\/(music|events|shop)\/.+/.test(x))).toBe(false);
  });

  test("one reader down: the others still contribute their detail URLs", async () => {
    getReleases.mockRejectedValue(new ContentUnavailableError("releases"));
    getEvents.mockResolvedValue([{ slug: "live-1", isPlaceholder: false }]);
    getProducts.mockResolvedValue([{ slug: "tee", isPlaceholder: false }, { slug: "demo", isPlaceholder: true }]);
    const p = paths(await sitemap());
    expect(p).toContain("/events/live-1");
    expect(p).toContain("/shop/tee");
    expect(p).not.toContain("/shop/demo");
  });

  test("never lists private or noindex routes", async () => {
    for (const m of [getReleases, getEvents, getProducts]) m.mockResolvedValue([]);
    const p = paths(await sitemap());
    for (const bad of ["/admin", "/account", "/cart", "/checkout", "/login", "/register", "/invite", "/exclusive"]) {
      expect(p.some((x) => x === bad || x.startsWith(`${bad}/`)), bad).toBe(false);
    }
  });

  test("an unexpected error is not swallowed", async () => {
    getReleases.mockRejectedValue(new TypeError("bug"));
    getEvents.mockResolvedValue([]);
    getProducts.mockResolvedValue([]);
    await expect(sitemap()).rejects.toThrow("bug");
  });
});
