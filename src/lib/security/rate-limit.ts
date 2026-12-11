/**
 * Fixed-window rate limiter.
 *
 * The default store is in-memory (per server instance). On Vercel each
 * function instance has its own memory, so this is a best-effort first line
 * of defence. For production, set RATE_LIMIT_BACKEND=supabase to use the
 * `rate_limit_hit` SQL function (shared across instances) — see SECURITY.md.
 */
type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

export type RateLimitResult = { ok: boolean; remaining: number; resetAt: number };

export function rateLimitMemory(key: string, limit: number, windowMs: number, now = Date.now()): RateLimitResult {
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    const fresh = { count: 1, resetAt: now + windowMs };
    buckets.set(key, fresh);
    if (buckets.size > 10_000) {
      for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
    }
    return { ok: limit >= 1, remaining: Math.max(0, limit - 1), resetAt: fresh.resetAt };
  }
  b.count += 1;
  return { ok: b.count <= limit, remaining: Math.max(0, limit - b.count), resetAt: b.resetAt };
}

export function __resetRateLimits() {
  buckets.clear();
}
