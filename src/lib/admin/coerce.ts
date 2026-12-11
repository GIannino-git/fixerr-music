import type { FieldDef } from "./resources";

/** Convert submitted form strings into typed column values, with validation. */
export function coerceField(field: FieldDef, raw: FormDataEntryValue | null): { value?: unknown; error?: string } {
  const s = typeof raw === "string" ? raw.trim() : "";
  if (field.type === "boolean") return { value: raw === "on" || raw === "true" };
  if (!s) return field.required ? { error: `${field.label} is required` } : { value: null };
  if (field.max && s.length > field.max) return { error: `${field.label} is too long` };
  switch (field.type) {
    case "number": {
      if (!/^-?\d+$/.test(s)) return { error: `${field.label} must be a whole number` };
      const n = Number(s);
      const min = field.min ?? 0;
      const max = field.maxValue ?? 1_000_000_000;
      return Number.isSafeInteger(n) && n >= min && n <= max ? { value: n } : { error: `${field.label} must be between ${min} and ${max}` };
    }
    case "money": {
      // Parse "1234.56" as integer cents without floating-point arithmetic.
      const m = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(s.replace(/,/g, ""));
      if (!m) return { error: `${field.label} must be an amount like 25 or 25.00 (max 9,999,999.99)` };
      return { value: Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0")) };
    }
    case "date":
      return /^\d{4}-\d{2}-\d{2}$/.test(s) ? { value: s } : { error: `${field.label} must be a date` };
    case "datetime": {
      // datetime-local in Curaçao time (UTC-4, no DST)
      const d = new Date(`${s}${s.length === 16 ? ":00" : ""}-04:00`);
      return Number.isNaN(d.getTime()) ? { error: `${field.label} must be a date and time` } : { value: d.toISOString() };
    }
    case "url":
      try {
        const u = new URL(s);
        return u.protocol === "https:" || u.protocol === "http:" ? { value: s } : { error: `${field.label} must be an http(s) URL` };
      } catch {
        // Site-relative paths only: "//host" and backslashes would leave the site (SEC-09).
        return /^\/(?![\/\\])[^\\\s]*$/.test(s) ? { value: s } : { error: `${field.label} must be a valid URL or a path starting with /` };
      }
    case "tags":
      return { value: s.split(/\n|,/).map((x) => x.trim()).filter(Boolean).slice(0, 100) };
    case "json":
      if (s.length > 20_000) return { error: `${field.label} is too large` };
      try { return { value: JSON.parse(s) }; } catch { return { error: `${field.label} must be valid JSON` }; }
    case "uuid":
      return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s) ? { value: s } : { error: `${field.label} must be an ID (UUID)` };
    case "select":
      return field.options?.includes(s) ? { value: s } : { error: `${field.label}: invalid option` };
    case "text":
      if (field.name === "slug" && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s)) return { error: "Slug may contain lowercase letters, numbers and dashes only" };
      return { value: s };
    default:
      return { value: s };
  }
}

export function toInputValue(field: FieldDef, v: unknown): string {
  if (v == null) return "";
  switch (field.type) {
    case "money": return typeof v === "number" ? (v / 100).toFixed(2) : "";
    case "tags": return Array.isArray(v) ? v.join("\n") : "";
    case "json": return JSON.stringify(v, null, 2);
    case "datetime": {
      const d = new Date(String(v));
      if (Number.isNaN(d.getTime())) return "";
      return new Date(d.getTime() - 4 * 3600_000).toISOString().slice(0, 16);
    }
    default: return String(v);
  }
}
