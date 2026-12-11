import { z } from "zod";

/**
 * Shared list/search query parameters for admin lists and route handlers.
 * Parse `Object.fromEntries(searchParams)`; invalid values fall back to defaults
 * rather than failing the page.
 */
export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).catch(1).default(1),
  size: z.coerce.number().int().min(1).max(100).catch(25).default(25),
  /** Trimmed, control characters removed, cut to 100 characters. */
  q: z
    .string()
    .catch("")
    .default("")
    .transform((s) => s.replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 100).trim()),
  /** Column key. Callers must check it against their own allow-list before use. */
  sort: z
    .string()
    .regex(/^[a-z][a-z0-9_]{0,62}$/)
    .optional()
    .catch(undefined),
  dir: z.enum(["asc", "desc"]).catch("desc").default("desc"),
});

export type ListQuery = z.infer<typeof listQuerySchema>;

/**
 * Make user text safe inside a PostgREST `ilike` pattern used in `.or()`:
 * - `\`, `%` and `_` are escaped so they match literally;
 * - `,` `(` `)` and `*` are removed, because PostgREST uses them as filter
 *   syntax (`,` separates conditions, `()` group, `*` is the URL wildcard).
 * Wrap the result yourself: `.or(\`name.ilike.%${escapeIlike(q)}%\`)`.
 */
export function escapeIlike(s: string): string {
  return s
    .replace(/[,()*]/g, "")
    .replace(/[\\%_]/g, (c) => `\\${c}`);
}

/** Inclusive `from`/`to` row offsets for supabase-js `.range(from, to)`. */
export function rangeFor(page: number, size: number): { from: number; to: number } {
  const p = Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1;
  const s = Number.isFinite(size) ? Math.min(100, Math.max(1, Math.floor(size))) : 25;
  const from = (p - 1) * s;
  return { from, to: from + s - 1 };
}
