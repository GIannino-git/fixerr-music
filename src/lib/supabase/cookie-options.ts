import type { CookieOptionsWithName } from "@supabase/ssr";

/**
 * Auth cookie attributes for every Supabase client (server, browser, proxy).
 * Merged by @supabase/ssr over its defaults (path "/", 400-day max-age).
 * `httpOnly` stays false: the browser client must read the session cookie.
 */
export const authCookieOptions: CookieOptionsWithName = {
  path: "/",
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
};
