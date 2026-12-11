import "server-only";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";

/**
 * Magic-byte checks for uploaded files (IMPLEMENTATION_PLAN §2 "Media").
 * The browser-declared MIME type and Storage's metadata both come from the client;
 * the first bytes of the stored object do not. SVG and HTML are never accepted:
 * they can carry script.
 */

export type DetectedMime =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "image/avif"
  | "image/gif"
  | "video/mp4"
  | "audio/mp4"
  | "audio/mpeg"
  | "audio/wav"
  | "audio/flac"
  | "application/pdf"
  | "application/zip";

const ascii = (b: Uint8Array, start: number, text: string) => {
  if (b.length < start + text.length) return false;
  for (let i = 0; i < text.length; i++) if (b[start + i] !== text.charCodeAt(i)) return false;
  return true;
};
const bytes = (b: Uint8Array, start: number, sig: number[]) => b.length >= start + sig.length && sig.every((v, i) => b[start + i] === v);

/** True when the first bytes look like SVG, HTML or XML markup (after optional BOM/whitespace). */
export function looksLikeMarkup(b: Uint8Array): boolean {
  let i = 0;
  if (bytes(b, 0, [0xef, 0xbb, 0xbf])) i = 3;
  while (i < b.length && (b[i] === 0x20 || b[i] === 0x09 || b[i] === 0x0a || b[i] === 0x0d)) i++;
  if (b[i] !== 0x3c /* < */) return false;
  const head = new TextDecoder("latin1").decode(b.subarray(i, i + 64)).toLowerCase();
  return /^<(\?xml|svg|!doctype|html|head|body|script|iframe|!--)/.test(head);
}

/**
 * Identify a file from its first bytes (16+ bytes needed; 64 recommended).
 * Returns null for anything not on the list, including SVG and HTML.
 */
export function detectSignature(b: Uint8Array): DetectedMime | null {
  if (b.length < 4 || looksLikeMarkup(b)) return null;

  if (bytes(b, 0, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (bytes(b, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (ascii(b, 0, "GIF87a") || ascii(b, 0, "GIF89a")) return "image/gif";
  if (ascii(b, 0, "RIFF") && ascii(b, 8, "WEBP")) return "image/webp";
  if (ascii(b, 0, "RIFF") && ascii(b, 8, "WAVE")) return "audio/wav";
  if (ascii(b, 0, "fLaC")) return "audio/flac";
  if (ascii(b, 0, "%PDF-")) return "application/pdf";
  if (bytes(b, 0, [0x50, 0x4b, 0x03, 0x04]) || bytes(b, 0, [0x50, 0x4b, 0x05, 0x06])) return "application/zip";

  // ISO base media: size(4) "ftyp" brand(4). AVIF / M4A / MP4 by major brand.
  if (ascii(b, 4, "ftyp") && b.length >= 12) {
    const brand = new TextDecoder("latin1").decode(b.subarray(8, 12));
    if (brand === "avif" || brand === "avis") return "image/avif";
    if (brand === "M4A " || brand === "M4B ") return "audio/mp4";
    if (["isom", "iso2", "iso4", "iso5", "iso6", "mp41", "mp42", "avc1", "M4V ", "dash", "MSNV"].includes(brand)) return "video/mp4";
    return null; // other ftyp brands (heic, qt, 3gp…) are not on the allow-list
  }

  // MP3: ID3v2 tag, or an MPEG audio frame sync (11 set bits) with a valid layer/bitrate/rate.
  if (ascii(b, 0, "ID3")) return "audio/mpeg";
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) {
    const version = (b[1] >> 3) & 0x03; // 01 = reserved
    const layer = (b[1] >> 1) & 0x03; // 00 = reserved
    const bitrate = (b[2] >> 4) & 0x0f; // 1111 = bad
    const rate = (b[2] >> 2) & 0x03; // 11 = reserved
    if (version !== 0x01 && layer !== 0x00 && bitrate !== 0x0f && rate !== 0x03) return "audio/mpeg";
  }
  return null;
}

/** MIME families considered equivalent when comparing a declared type with the detected one. */
const EQUIVALENT: Record<string, DetectedMime[]> = {
  "image/jpg": ["image/jpeg"],
  "audio/mp3": ["audio/mpeg"],
  "audio/x-wav": ["audio/wav"],
  "audio/wave": ["audio/wav"],
  "audio/x-flac": ["audio/flac"],
  "audio/x-m4a": ["audio/mp4"],
  "audio/m4a": ["audio/mp4"],
  "audio/aac": ["audio/mp4"],
  "video/mp4": ["video/mp4", "audio/mp4"],
  "audio/mp4": ["audio/mp4", "video/mp4"],
  "application/x-zip-compressed": ["application/zip"],
};

/** Does the detected signature fit the declared MIME type? */
export function signatureMatches(declared: string, detected: DetectedMime | null): boolean {
  if (!detected) return false;
  const d = declared.toLowerCase().split(";")[0].trim();
  if (d === "image/svg+xml" || d === "text/html" || d === "application/xhtml+xml") return false;
  return d === detected || (EQUIVALENT[d]?.includes(detected) ?? false);
}

export type SniffResult =
  | { ok: true; detectedMime: DetectedMime }
  | { ok: false; detectedMime: null; reason: "not_configured" | "sign_failed" | "origin_mismatch" | "fetch_failed" | "unknown_signature" };

const SAFE_PATH = /^[A-Za-z0-9][A-Za-z0-9/_.-]{0,500}$/;

/**
 * Read the first 64 bytes of a stored object and identify it.
 * - 60-second signed URL from the service client;
 * - SSRF guard: the signed URL must have exactly the origin of NEXT_PUBLIC_SUPABASE_URL;
 * - `Range: bytes=0-63`, no redirects followed, 10-second timeout.
 */
export async function sniffStorageObject(bucket: string, path: string): Promise<SniffResult> {
  const fail = (reason: Exclude<SniffResult, { ok: true }>["reason"]): SniffResult => ({ ok: false, detectedMime: null, reason });
  if (!/^[a-z0-9-]{1,63}$/.test(bucket) || !SAFE_PATH.test(path) || path.includes("..")) return fail("sign_failed");
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const svc = createSupabaseServiceClient();
  if (!svc || !base) return fail("not_configured");

  const { data, error } = await svc.storage.from(bucket).createSignedUrl(path, 60);
  if (error || !data?.signedUrl) {
    log.warn("file_signature", "sign_failed", { bucket, code: (error as { statusCode?: string } | null)?.statusCode });
    return fail("sign_failed");
  }

  let target: URL;
  let expected: string;
  try {
    target = new URL(data.signedUrl, base);
    expected = new URL(base).origin;
  } catch {
    return fail("origin_mismatch");
  }
  if (target.origin !== expected) {
    log.error("file_signature", "origin_mismatch", { bucket });
    return fail("origin_mismatch");
  }

  try {
    const res = await fetch(target, {
      headers: { Range: "bytes=0-63" },
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status !== 206 && res.status !== 200) {
      log.warn("file_signature", "fetch_failed", { bucket, status: res.status });
      return fail("fetch_failed");
    }
    const head = await readAtMost(res, 64);
    const detected = detectSignature(head);
    return detected ? { ok: true, detectedMime: detected } : fail("unknown_signature");
  } catch (e) {
    log.warn("file_signature", "fetch_failed", { bucket, error: e });
    return fail("fetch_failed");
  }
}

/** Read up to `max` bytes and cancel the rest (a server may ignore Range and send the whole file). */
async function readAtMost(res: Response, max: number): Promise<Uint8Array> {
  if (!res.body) return new Uint8Array(0);
  const reader = res.body.getReader();
  const out = new Uint8Array(max);
  let n = 0;
  try {
    while (n < max) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      const take = Math.min(value.length, max - n);
      out.set(value.subarray(0, take), n);
      n += take;
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  return out.subarray(0, n);
}
