import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { __resetRateLimits, rateLimitMemory } from "@/lib/security/rate-limit";

beforeEach(() => {
  __resetRateLimits();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-10T12:00:00Z"));
});
afterEach(() => {
  vi.useRealTimers();
});

describe("rateLimitMemory", () => {
  it("allows up to the limit within a window, then blocks", () => {
    const results = Array.from({ length: 5 }, () => rateLimitMemory("ip:1", 3, 60_000));
    expect(results.map((r) => r.ok)).toEqual([true, true, true, false, false]);
    expect(results.map((r) => r.remaining)).toEqual([2, 1, 0, 0, 0]);
    const start = Date.now();
    for (const r of results) expect(r.resetAt).toBe(start + 60_000);
  });
  it("keys are independent", () => {
    rateLimitMemory("a", 1, 1000);
    expect(rateLimitMemory("a", 1, 1000).ok).toBe(false);
    expect(rateLimitMemory("b", 1, 1000).ok).toBe(true);
  });
  it("resets once the window has elapsed (fixed window)", () => {
    rateLimitMemory("k", 2, 10_000);
    rateLimitMemory("k", 2, 10_000);
    expect(rateLimitMemory("k", 2, 10_000).ok).toBe(false);
    vi.advanceTimersByTime(9_999);
    expect(rateLimitMemory("k", 2, 10_000).ok).toBe(false);
    vi.advanceTimersByTime(1);
    const r = rateLimitMemory("k", 2, 10_000);
    expect(r).toEqual({ ok: true, remaining: 1, resetAt: Date.now() + 10_000 });
  });
  it("blocked requests do not extend the window", () => {
    const first = rateLimitMemory("k", 1, 5_000);
    vi.advanceTimersByTime(4_000);
    expect(rateLimitMemory("k", 1, 5_000).resetAt).toBe(first.resetAt);
    vi.advanceTimersByTime(1_000);
    expect(rateLimitMemory("k", 1, 5_000).ok).toBe(true);
  });
  it("accepts an injected clock", () => {
    rateLimitMemory("c", 1, 1000, 0);
    expect(rateLimitMemory("c", 1, 1000, 999).ok).toBe(false);
    expect(rateLimitMemory("c", 1, 1000, 1000).ok).toBe(true);
  });
  it("__resetRateLimits clears all buckets", () => {
    rateLimitMemory("r", 1, 60_000);
    expect(rateLimitMemory("r", 1, 60_000).ok).toBe(false);
    __resetRateLimits();
    expect(rateLimitMemory("r", 1, 60_000).ok).toBe(true);
  });
  it("evicts expired buckets when the map grows beyond 10,000 keys without breaking live ones", () => {
    for (let i = 0; i < 10_001; i++) rateLimitMemory(`old:${i}`, 1, 1000);
    rateLimitMemory("live", 1, 600_000);
    vi.advanceTimersByTime(2000);
    rateLimitMemory("trigger", 1, 1000); // size > 10k -> sweep
    expect(rateLimitMemory("live", 1, 600_000).ok).toBe(false);
    expect(rateLimitMemory("old:5", 1, 1000).ok).toBe(true);
  });
  // BUG (Low): with limit 0 the first request in a window is still allowed and reports
  // remaining -1. src/lib/security/rate-limit.ts:22.
  it("FIXED: limit 0 blocks every request", () => {
    expect(rateLimitMemory("zero", 0, 1000).ok).toBe(false);
  });
});
