/**
 * Open-redirect protection. Accepts only same-origin relative paths.
 * Rejects protocol-relative URLs (//), backslashes (browsers treat "\" as "/"),
 * control characters (tab/newline are stripped by URL parsers), and anything
 * that resolves to a different origin.
 */
const PROBE_ORIGIN = "http://same-origin.invalid";

export function safeNext(next: unknown, fallback = "/account"): string {
  if (typeof next !== "string" || next.length === 0 || next.length > 512) return fallback;
  if (!next.startsWith("/") || next.startsWith("//")) return fallback;
  if (next.includes("\\") || /[\u0000-\u001f\u007f]/.test(next)) return fallback;
  try {
    const u = new URL(next, PROBE_ORIGIN);
    if (u.origin !== PROBE_ORIGIN) return fallback;
    return u.pathname + u.search + u.hash;
  } catch {
    return fallback;
  }
}
