import "server-only";
import { headers } from "next/headers";
import { createHash } from "node:crypto";
import { rateLimitMemory } from "./rate-limit";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";

const isProduction = process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production";

/**
 * Client IP for rate limiting (SEC-03 / AUTH-09). Only the header the hosting platform
 * sets and overwrites is trusted: `TRUSTED_IP_HEADER`, or `x-real-ip` on Vercel.
 * Client-supplied `x-forwarded-for` is never used in production.
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const trusted = process.env.TRUSTED_IP_HEADER?.toLowerCase() || (process.env.VERCEL ? "x-real-ip" : "");
  if (trusted) return h.get(trusted)?.split(",")[0]?.trim() || "unknown";
  if (isProduction) return "unknown";
  return h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

function ipSalt(): string {
  const salt = process.env.IP_HASH_SALT;
  if (salt && salt.length >= 16) return salt;
  if (isProduction) throw new Error("IP_HASH_SALT (16+ characters) must be set in production");
  return "dev-only-salt";
}

/** Hash IPs before storing them (privacy): salted SHA-256, never the raw address. */
export function hashIp(ip: string): string {
  return createHash("sha256").update(`${ipSalt()}:${ip}`).digest("hex").slice(0, 32);
}

function hashSubject(subject: string): string {
  return createHash("sha256").update(`${ipSalt()}:subject:${subject.trim().toLowerCase()}`).digest("hex").slice(0, 32);
}

async function hit(key: string, limit: number, windowSec: number): Promise<boolean> {
  // Shared database counter whenever the service client exists; memory is per-instance (dev/demo only).
  if (process.env.RATE_LIMIT_BACKEND !== "memory") {
    const svc = createSupabaseServiceClient();
    if (svc) {
      const { data, error } = await svc.rpc("rate_limit_hit", { p_key: key, p_limit: limit, p_window_seconds: windowSec });
      if (!error) return Boolean(data);
      log.error("rate_limit", "database_backend_failed_using_memory", { code: error.code });
    }
  }
  return rateLimitMemory(key, limit, windowSec * 1000).ok;
}

/**
 * Rate limit by client IP, and also by `subject` (e.g. the email address being
 * logged into or reset) so rotating IPs cannot brute-force one account.
 */
export async function rateLimit(scope: string, limit: number, windowSec: number, subject?: string) {
  const ip = await clientIp();
  const ipOk = await hit(`${scope}:ip:${hashIp(ip)}`, limit, windowSec);
  if (!ipOk) return { ok: false };
  if (subject) {
    const subjectOk = await hit(`${scope}:sub:${hashSubject(subject)}`, limit, windowSec);
    if (!subjectOk) return { ok: false };
  }
  return { ok: true };
}

/** Same-origin check for state-changing route handlers (Server Actions already enforce this). */
export async function assertSameOrigin(): Promise<boolean> {
  const h = await headers();
  const origin = h.get("origin");
  const host = h.get("x-forwarded-host") || h.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
