/**
 * src/lib/content/repo.ts with the Supabase server client mocked:
 * supabase-mode errors throw ContentUnavailableError, selects never include file_path,
 * demo mode returns the seed data.
 */
import { beforeEach, describe, expect, test, vi } from "vitest";

let mode: "demo" | "supabase" = "supabase";
const createSupabaseServerClient = vi.fn();
vi.mock("@/lib/env", () => ({ contentSource: () => mode }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: () => createSupabaseServerClient() }));

const repo = await import("@/lib/content/repo");
const seed = await import("@/lib/content/seed");
const { ContentUnavailableError } = repo;

type Result = { data: unknown; error: unknown };

/** Chainable, awaitable PostgREST stand-in that records the table and select string of each query. */
function fakeClient(result: Result) {
  const calls: Array<{ table: string; select?: string }> = [];
  const make = (entry: { table: string; select?: string }) => {
    const q: Record<string, unknown> = {};
    for (const m of ["eq", "neq", "in", "not", "order", "limit"]) q[m] = vi.fn(() => q);
    q.select = vi.fn((cols: string) => {
      entry.select = cols;
      return q;
    });
    q.maybeSingle = vi.fn(async () => result);
    q.then = (res: (r: Result) => unknown, rej: (e: unknown) => unknown) => Promise.resolve(result).then(res, rej);
    return q;
  };
  return {
    calls,
    client: {
      from: vi.fn((table: string) => {
        const entry = { table };
        calls.push(entry);
        return make(entry);
      }),
    },
  };
}

const readers = {
  getReleases: () => repo.getReleases(),
  getVideos: () => repo.getVideos(),
  getEvents: () => repo.getEvents(),
  getServices: () => repo.getServices(),
  getBeatLicenses: () => repo.getBeatLicenses(),
  getBeats: () => repo.getBeats(),
  getProducts: () => repo.getProducts(),
  getMembershipTiers: () => repo.getMembershipTiers(),
  getExclusiveContentIndex: () => repo.getExclusiveContentIndex(),
  getGiveaways: () => repo.getGiveaways(),
  getCollaborations: () => repo.getCollaborations(),
  getPageContent: () => repo.getPageContent("about"),
};
const names = Object.keys(readers) as Array<keyof typeof readers>;

let errSpy: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  mode = "supabase";
  createSupabaseServerClient.mockReset();
  errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("supabase mode: a query error throws ContentUnavailableError", () => {
  test.each(names)("%s", async (name) => {
    const { client } = fakeClient({ data: null, error: { code: "57014", message: "canceling statement due to statement timeout on host db.internal" } });
    createSupabaseServerClient.mockResolvedValue(client);
    const err = await readers[name]().then(() => null, (e: unknown) => e);
    expect(err).toBeInstanceOf(ContentUnavailableError);
    const e = err as InstanceType<typeof ContentUnavailableError>;
    expect(e.status).toBe(503);
    expect(e.code).toBe("content_unavailable");
    expect(e.publicMessage).not.toMatch(/db\.internal|timeout|57014/);
    expect(JSON.parse(errSpy.mock.calls.at(-1)![0] as string)).toMatchObject({ level: "error", scope: "content", msg: "read_failed" });
  });

  test("an empty result is not an error", async () => {
    const { client } = fakeClient({ data: [], error: null });
    createSupabaseServerClient.mockResolvedValue(client);
    await expect(repo.getProducts()).resolves.toEqual([]);
  });
});

describe("supabase mode: selects never include file_path", () => {
  test.each(names)("%s", async (name) => {
    const { client, calls } = fakeClient({ data: [], error: null });
    createSupabaseServerClient.mockResolvedValue(client);
    await readers[name]();
    expect(calls.length).toBeGreaterThan(0);
    for (const c of calls) {
      expect(c.select, c.table).toBeDefined();
      expect(c.select).not.toMatch(/file_path/);
    }
  });

  // tracks, beats and products are the public-read tables that own a private file_path column
  // (supabase/migrations 20261210000400 and 20261210000600). They must use explicit column lists.
  test.each<[keyof typeof readers, string]>([
    ["getReleases", "releases"],
    ["getBeats", "beats"],
    ["getProducts", "products"],
  ])("%s uses an explicit column list on %s (no *)", async (name, table) => {
    const { client, calls } = fakeClient({ data: [], error: null });
    createSupabaseServerClient.mockResolvedValue(client);
    await readers[name]();
    const c = calls.find((x) => x.table === table)!;
    expect(c.select).not.toContain("*");
    if (table === "releases") expect(c.select).toMatch(/tracks\(id, title/);
  });
});

describe("demo mode is unchanged", () => {
  test.each<[keyof typeof readers, unknown]>([
    ["getReleases", seed.demoReleases],
    ["getVideos", seed.demoVideos],
    ["getEvents", seed.demoEvents],
    ["getServices", seed.demoServices],
    ["getBeatLicenses", seed.demoBeatLicenses],
    ["getBeats", seed.demoBeats],
    ["getProducts", seed.demoProducts],
    ["getMembershipTiers", seed.demoTiers],
    ["getExclusiveContentIndex", seed.demoExclusive],
    ["getGiveaways", seed.demoGiveaways],
    ["getCollaborations", seed.demoCollaborations],
    ["getPageContent", null],
  ])("%s returns the seed data without a database call", async (name, expected) => {
    mode = "demo";
    expect(await readers[name]()).toBe(expected);
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
  });
});
