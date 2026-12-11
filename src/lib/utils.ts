export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
}

/** Convert snake_case keys (database rows) to camelCase (app types), shallowly + nested objects. */
export function camelize<T>(value: unknown): T {
  if (Array.isArray(value)) return value.map((v) => camelize(v)) as T;
  if (value && typeof value === "object" && !(value instanceof Date)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase())] = camelize(v);
    }
    return out as T;
  }
  return value as T;
}

export function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return "0:00";
  const m = Math.floor(totalSeconds / 60);
  const s = Math.floor(totalSeconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/**
 * Format a strict ISO-8601 date ("2026-01-01") or timestamp ("2026-01-01T10:00:00Z", "...+00:00").
 * - A date-only value is a calendar date and is shown in UTC, so it never shifts a day.
 * - A timestamp without an offset is read as Curaçao local time (UTC-4, no daylight saving),
 *   so the server and the browser render the same day whatever their own time zone.
 * - Anything else (non-ISO shapes, impossible dates, years outside 1000-9999) returns "".
 */
export function formatDate(iso: string, locale = "en", opts?: Intl.DateTimeFormatOptions): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})?)?$/u.exec(iso.trim());
  if (!m) return "";
  const [, y, mo, da, hh, mi, ss, offset] = m;
  const year = Number(y), month = Number(mo), day = Number(da);
  if (year < 1000) return "";
  const cal = new Date(Date.UTC(year, month - 1, day));
  if (cal.getUTCMonth() !== month - 1 || cal.getUTCDate() !== day) return "";
  const dateOnly = hh === undefined;
  let d = cal;
  if (!dateOnly) {
    if (Number(hh) > 23 || Number(mi) > 59 || Number(ss ?? 0) > 59) return "";
    d = new Date(offset ? iso.trim() : `${iso.trim()}-04:00`);
    if (Number.isNaN(d.getTime())) return "";
  }
  const lc = locale === "pap" ? "nl" : locale;
  const timeZone = dateOnly ? "UTC" : "America/Curacao";
  return new Intl.DateTimeFormat(lc, { ...(opts ?? { day: "numeric", month: "short", year: "numeric" }), timeZone }).format(d);
}

/** Extract a YouTube video id from an id or URL. Returns null if not recognisable. */
export function youtubeId(input: string | null | undefined): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const u = new URL(trimmed);
    if (u.hostname === "youtu.be") {
      const id = u.pathname.slice(1);
      return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    }
    const host = u.hostname.toLowerCase();
    const isYouTube = ["youtube.com", "youtube-nocookie.com"].some((d) => host === d || host.endsWith(`.${d}`));
    if (isYouTube) {
      const v = u.searchParams.get("v");
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
      const m = u.pathname.match(/\/(embed|shorts|live)\/([A-Za-z0-9_-]{11})/);
      if (m) return m[2];
    }
  } catch {
    return null;
  }
  return null;
}

export function isSafeHttpUrl(value: string | null | undefined): value is string {
  if (!value) return false;
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}
