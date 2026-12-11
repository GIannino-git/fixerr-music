import { describe, expect, it } from "vitest";
import { giveawayState, normalizeEntryEmail, pickWinners } from "@/lib/giveaway";
import type { Giveaway } from "@/lib/content/types";

const g = (over: Partial<Giveaway> = {}): Giveaway => ({
  id: "g1", slug: "g1", title: "T", prize: "P", description: "", startsAt: "2026-12-01T00:00:00Z", endsAt: "2026-12-31T00:00:00Z",
  eligibility: "", requirements: [], rulesApprovedAt: "2026-11-01T00:00:00Z", status: "published", membersOnly: false, ...over,
});

describe("giveawayState", () => {
  const mid = new Date("2026-12-15T00:00:00Z");
  it("is not_approved without approved rules or when draft", () => {
    expect(giveawayState(g({ rulesApprovedAt: null }), mid)).toBe("not_approved");
    expect(giveawayState(g({ rulesApprovedAt: undefined }), mid)).toBe("not_approved");
    expect(giveawayState(g({ status: "draft" }), mid)).toBe("not_approved");
    expect(giveawayState(g({ rulesApprovedAt: null, status: "winner_announced" }), mid)).toBe("not_approved");
  });
  it("respects explicit closed / winner_announced statuses regardless of dates", () => {
    expect(giveawayState(g({ status: "closed" }), mid)).toBe("closed");
    expect(giveawayState(g({ status: "winner_announced" }), mid)).toBe("winner_announced");
  });
  it("is upcoming before start, open in window, closed after end", () => {
    expect(giveawayState(g(), new Date("2026-11-30T23:59:59Z"))).toBe("upcoming");
    expect(giveawayState(g(), mid)).toBe("open");
    expect(giveawayState(g(), new Date("2026-12-01T00:00:00Z"))).toBe("open");
    expect(giveawayState(g(), new Date("2026-12-31T00:00:00Z"))).toBe("open");
    expect(giveawayState(g(), new Date("2026-12-31T00:00:01Z"))).toBe("closed");
  });
});

describe("normalizeEntryEmail", () => {
  it("lower-cases and trims", () => {
    expect(normalizeEntryEmail("  Fan@Example.COM ")).toBe("fan@example.com");
  });
  it("removes gmail dots and plus tags and maps googlemail to gmail", () => {
    expect(normalizeEntryEmail("J.O.H.N+promo@Gmail.com")).toBe("john@gmail.com");
    expect(normalizeEntryEmail("john@googlemail.com")).toBe("john@gmail.com");
    expect(normalizeEntryEmail("jo.hn+a+b@gmail.com")).toBe(normalizeEntryEmail("john@gmail.com"));
  });
  it("strips plus tags but keeps dots for other domains", () => {
    expect(normalizeEntryEmail("first.last+x@example.cw")).toBe("first.last@example.cw");
  });
  it("returns a lower-cased value when there is no domain", () => {
    expect(normalizeEntryEmail(" NoAt ")).toBe("noat");
  });
});

describe("pickWinners", () => {
  const entries = Array.from({ length: 50 }, (_, i) => `e${i}`);
  it("returns the requested number of unique winners drawn from the entries", () => {
    for (let n = 0; n < 20; n++) {
      const w = pickWinners(entries, 5);
      expect(w).toHaveLength(5);
      expect(new Set(w).size).toBe(5);
      for (const x of w) expect(entries).toContain(x);
    }
  });
  it("returns all entries (no duplicates) when count exceeds entries", () => {
    const w = pickWinners(["a", "b", "c"], 10);
    expect(w).toHaveLength(3);
    expect([...w].sort()).toEqual(["a", "b", "c"]);
  });
  it("handles zero / negative count and empty entries", () => {
    expect(pickWinners(entries, 0)).toEqual([]);
    expect(pickWinners(entries, -1)).toEqual([]);
    expect(pickWinners([], 3)).toEqual([]);
  });
  it("does not mutate the input array", () => {
    const copy = [...entries];
    pickWinners(entries, 10);
    expect(entries).toEqual(copy);
  });
  it("every entry can win (rough distribution check)", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 2000; i++) seen.add(pickWinners(["a", "b", "c", "d"], 1)[0]);
    expect(seen.size).toBe(4);
  });
});
