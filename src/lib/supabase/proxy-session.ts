import { createServerClient } from "@supabase/ssr";
import type { NextRequest, NextResponse } from "next/server";
import { authCookieOptions } from "./cookie-options";

/**
 * Refreshes the Supabase auth session on each request (runs in proxy.ts).
 * Refreshed cookies are written to BOTH the forwarded request (so Server Components
 * in this same request see the new session) and the response (so the browser stores
 * it). `makeResponse` rebuilds the pass-through response from the updated request (AUTH-17).
 */
export async function refreshSupabaseSession(request: NextRequest, makeResponse: () => NextResponse): Promise<NextResponse> {
  let response = makeResponse();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response;
  const supabase = createServerClient(url, key, {
    cookieOptions: authCookieOptions,
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = makeResponse();
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  // getUser() validates the JWT with Supabase Auth and refreshes it if needed.
  await supabase.auth.getUser();
  return response;
}
