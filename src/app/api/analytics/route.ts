import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { rateLimitMemory } from "@/lib/security/rate-limit";
import { clientIp, hashIp } from "@/lib/security/request";

const allowed = ["page_view", "track_play", "video_play", "booking_submit", "checkout_start", "newsletter_signup", "outbound_click"] as const;
const schema = z.object({
  type: z.enum(allowed),
  path: z.string().max(300).regex(/^\//),
  data: z.record(z.string().max(40), z.union([z.string().max(120), z.number()])).optional(),
});

/** First-party, consent-gated analytics. Only accepted with the analytics consent cookie. */
export async function POST(req: NextRequest) {
  if (req.cookies.get("fx_consent")?.value !== "analytics") return new NextResponse(null, { status: 204 });
  // SEC-10: Origin is required and must parse; "null" or garbage is a 403, not a 500.
  const origin = req.headers.get("origin");
  let sameOrigin = false;
  try { sameOrigin = !!origin && new URL(origin).host === req.headers.get("host"); } catch { sameOrigin = false; }
  if (!sameOrigin) return new NextResponse(null, { status: 403 });
  const ipHash = hashIp(await clientIp());
  if (!rateLimitMemory(`analytics:${ipHash}`, 120, 60_000).ok) return new NextResponse(null, { status: 429 });
  const text = await req.text();
  if (text.length > 2000) return new NextResponse(null, { status: 413 });
  let body: unknown;
  try { body = JSON.parse(text); } catch { return new NextResponse(null, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return new NextResponse(null, { status: 400 });
  const svc = createSupabaseServiceClient();
  if (svc) {
    // Store the path only: query strings and fragments can carry personal data.
    const path = parsed.data.path.split(/[?#]/)[0];
    await svc.from("analytics_events").insert({ type: parsed.data.type, path, data: parsed.data.data ?? {}, visitor_hash: ipHash });
  }
  return new NextResponse(null, { status: 204 });
}
