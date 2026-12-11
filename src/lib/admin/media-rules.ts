/**
 * Upload allow-lists for the admin media library. They mirror the bucket limits in
 * supabase/migrations/20261210001100_storage.sql, which Storage enforces again on upload.
 */
export const mediaBuckets = {
  "public-media": { label: "Public website media", maxBytes: 20 * 1024 * 1024, mime: ["image/jpeg", "image/png", "image/webp", "image/avif", "audio/mpeg", "video/mp4"] },
  "private-uploads": { label: "Private files (releases, contracts)", maxBytes: 20 * 1024 * 1024, mime: ["image/jpeg", "image/png", "image/webp", "application/pdf"] },
} as const;
export type MediaBucket = keyof typeof mediaBuckets;

const ext: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif",
  "audio/mpeg": "mp3", "video/mp4": "mp4", "application/pdf": "pdf",
};

export function validateUpload(bucket: string, mime: string, size: number): { ok: true; bucket: MediaBucket } | { ok: false; error: string } {
  if (!Object.hasOwn(mediaBuckets, bucket)) return { ok: false, error: "Unknown storage area." };
  const rule = mediaBuckets[bucket as MediaBucket];
  if (!(rule.mime as readonly string[]).includes(mime)) return { ok: false, error: `This file type is not allowed here. Allowed: ${rule.mime.join(", ")}.` };
  if (!Number.isSafeInteger(size) || size <= 0) return { ok: false, error: "Empty file." };
  if (size > rule.maxBytes) return { ok: false, error: `File is larger than ${rule.maxBytes / 1024 / 1024} MB.` };
  return { ok: true, bucket: bucket as MediaBucket };
}

/** Server-chosen object path: never derived from the user's file name (no traversal, no PII). */
export function objectPath(mime: string, id: string, now = new Date()): string {
  return `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${id}.${ext[mime] ?? "bin"}`;
}
