/**
 * src/lib/settings.ts: failClosedSettings() and the getSiteSettings() read-error path.
 */
import { beforeEach, describe, expect, test, vi } from "vitest";
import { defaultSettings, type FeatureFlags, type SiteSettings } from "@/config/site";

let mode: "demo" | "supabase" = "supabase";
const createSupabaseServerClient = vi.fn();
vi.mock("@/lib/env", () => ({ contentSource: () => mode }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: () => createSupabaseServerClient() }));

const { commercialFeatures, failClosedSettings, getSiteSettings } = await import("@/lib/settings");

const allOn = (): SiteSettings => ({
  ...defaultSettings,
  features: Object.fromEntries(Object.keys(defaultSettings.features).map((k) => [k, true])) as FeatureFlags,
});

beforeEach(() => {
  mode = "supabase";
  createSupabaseServerClient.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("failClosedSettings", () => {
  test("the commercial list covers every module that takes orders, money, bookings, entries or gated content", () => {
    expect([...commercialFeatures].sort()).toEqual(["beats", "booking", "exclusive", "giveaways", "membership", "shop", "studio"]);
  });

  test("turns every commercial flag off, plus livePayments and paidMembership, even from an all-on base", () => {
    const f = failClosedSettings(allOn()).features;
    for (const k of commercialFeatures) expect(f[k], k).toBe(false);
    expect(f.livePayments).toBe(false);
    expect(f.paidMembership).toBe(false);
  });

  test("non-commercial content flags keep the base value", () => {
    const f = failClosedSettings(allOn()).features;
    for (const k of ["music", "videos", "events", "collaborations", "pressKit"] as const) expect(f[k], k).toBe(true);
  });

  test("defaults to the code defaults and does not mutate the base object", () => {
    const base = allOn();
    const snapshot = structuredClone(base);
    failClosedSettings(base);
    expect(base).toEqual(snapshot);
    expect(failClosedSettings().features.shop).toBe(false);
    expect(defaultSettings.features.shop).toBe(true);
  });
});

describe("getSiteSettings", () => {
  test("a database read error returns the fail-closed settings", async () => {
    const q = { from: vi.fn(() => q), select: vi.fn(async () => ({ data: null, error: { code: "PGRST301", message: "JWT expired" } })) };
    createSupabaseServerClient.mockResolvedValue(q);
    const s = await getSiteSettings();
    for (const k of [...commercialFeatures, "livePayments", "paidMembership"] as const) expect(s.features[k], k).toBe(false);
  });

  test("no client (not configured) returns the fail-closed settings", async () => {
    createSupabaseServerClient.mockResolvedValue(null);
    expect((await getSiteSettings()).features.booking).toBe(false);
  });
});
