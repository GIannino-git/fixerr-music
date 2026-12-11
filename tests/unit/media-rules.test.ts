import { describe, expect, test } from "vitest";
import { mediaBuckets, objectPath, validateUpload } from "@/lib/admin/media-rules";

const MB = 1024 * 1024;

describe("validateUpload: bucket allow-list", () => {
  test.each(["downloads", "member-media", "PUBLIC-MEDIA", "", "../public-media"])(
    "rejects unknown storage area %j",
    (bucket) => {
      expect(validateUpload(bucket, "image/png", 10)).toEqual({ ok: false, error: "Unknown storage area." });
    },
  );

  // Regression for QA-UNIT-01 (fixed): validateUpload used `bucket in mediaBuckets`, which is true for
  // Object.prototype keys, and then threw a TypeError instead of returning { ok: false }.
  // src/lib/admin/media-rules.ts now uses Object.hasOwn(mediaBuckets, bucket), so these keys are rejected cleanly.
  test.each(["__proto__", "constructor", "toString", "hasOwnProperty"])(
    "FIXED (QA-UNIT-01): prototype key %j is rejected cleanly",
    (bucket) => {
      expect(validateUpload(bucket, "image/png", 10)).toEqual({ ok: false, error: "Unknown storage area." });
    },
  );

  test("accepts the two admin media buckets", () => {
    expect(validateUpload("public-media", "image/png", 10)).toEqual({ ok: true, bucket: "public-media" });
    expect(validateUpload("private-uploads", "application/pdf", 10)).toEqual({ ok: true, bucket: "private-uploads" });
  });
});

describe("validateUpload: MIME allow-list", () => {
  test.each(mediaBuckets["public-media"].mime)("public-media accepts %s", (mime) => {
    expect(validateUpload("public-media", mime, 1).ok).toBe(true);
  });
  test.each(mediaBuckets["private-uploads"].mime)("private-uploads accepts %s", (mime) => {
    expect(validateUpload("private-uploads", mime, 1).ok).toBe(true);
  });
  test.each([
    ["public-media", "application/pdf"],
    ["public-media", "image/svg+xml"],
    ["public-media", "text/html"],
    ["public-media", "IMAGE/PNG"],
    ["public-media", "image/png; charset=binary"],
    ["private-uploads", "audio/mpeg"],
    ["private-uploads", "video/mp4"],
    ["private-uploads", "application/x-msdownload"],
    ["private-uploads", ""],
  ])("%s rejects %j", (bucket, mime) => {
    const r = validateUpload(bucket, mime, 1);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/not allowed/u);
  });
});

describe("validateUpload: size limit", () => {
  test("both buckets cap at 20 MB (mirrors the storage migration)", () => {
    expect(mediaBuckets["public-media"].maxBytes).toBe(20 * MB);
    expect(mediaBuckets["private-uploads"].maxBytes).toBe(20 * MB);
  });
  test("exactly the limit is accepted, one byte more is refused", () => {
    expect(validateUpload("public-media", "image/jpeg", 20 * MB).ok).toBe(true);
    const r = validateUpload("public-media", "image/jpeg", 20 * MB + 1);
    expect(r).toEqual({ ok: false, error: "File is larger than 20 MB." });
  });
  test.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1])("refuses size %s", (size) => {
    expect(validateUpload("public-media", "image/jpeg", size).ok).toBe(false);
  });
});

describe("objectPath: never derived from the user's file name", () => {
  const now = new Date("2026-03-05T23:59:59Z");
  test("is year/month/<server id>.<extension from MIME>", () => {
    expect(objectPath("image/png", "abc123", now)).toBe("2026/03/abc123.png");
    expect(objectPath("image/jpeg", "id", now)).toBe("2026/03/id.jpg");
    expect(objectPath("application/pdf", "id", now)).toBe("2026/03/id.pdf");
    expect(objectPath("audio/mpeg", "id", now)).toBe("2026/03/id.mp3");
  });
  test("an unknown MIME gets .bin, never a caller-supplied extension", () => {
    expect(objectPath("text/html", "id", now)).toBe("2026/03/id.bin");
  });
  test("the id, not any other input, names the object (same MIME + id -> same path)", () => {
    expect(objectPath("image/png", "same-id", now)).toBe(objectPath("image/png", "same-id", now));
    expect(objectPath("image/png", "id-1", now)).not.toBe(objectPath("image/png", "id-2", now));
  });
  test("uses UTC (no local-time month drift)", () => {
    expect(objectPath("image/png", "id", new Date("2026-12-31T23:30:00-04:00"))).toBe("2027/01/id.png");
  });
  test("path has no traversal or leading slash for a UUID id", () => {
    const p = objectPath("image/webp", "3f2b6f2e-8a4c-4c1e-9a43-6a1d0b7f2c11", now);
    expect(p).not.toMatch(/^\/|\.\./u);
    expect(p).toMatch(/^\d{4}\/\d{2}\/[0-9a-f-]{36}\.webp$/u);
  });
});
