/**
 * src/lib/security/file-signature.ts: detectSignature, looksLikeMarkup, signatureMatches,
 * sniffStorageObject (service client and fetch mocked).
 * Byte fixtures are built in the test: no binary files in the repository.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const createSignedUrl = vi.fn();
const storageFrom = vi.fn(() => ({ createSignedUrl }));
const createSupabaseServiceClient = vi.fn<() => unknown>(() => ({ storage: { from: storageFrom } }));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseServiceClient: () => createSupabaseServiceClient() }));

const { detectSignature, looksLikeMarkup, signatureMatches, sniffStorageObject } = await import("@/lib/security/file-signature");

const PAD = new Array(16).fill(0);
/** Raw bytes followed by zero padding. */
const b = (...x: number[]) => new Uint8Array([...x, ...PAD]);
/** Latin-1 text followed by zero padding. */
const s = (t: string, pad = 16) => new Uint8Array([...Buffer.from(t, "latin1"), ...new Array(pad).fill(0)]);

const PNG = b(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
const JPEG = b(0xff, 0xd8, 0xff, 0xe0);

describe("detectSignature", () => {
  test.each<[string, Uint8Array, string]>([
    ["jpeg (JFIF)", JPEG, "image/jpeg"],
    ["jpeg (Exif)", b(0xff, 0xd8, 0xff, 0xe1), "image/jpeg"],
    ["png", PNG, "image/png"],
    ["gif87a", s("GIF87a"), "image/gif"],
    ["gif89a", s("GIF89a"), "image/gif"],
    ["webp", s("RIFF\x24\x00\x00\x00WEBPVP8 "), "image/webp"],
    ["wav", s("RIFF\x24\x00\x00\x00WAVEfmt "), "audio/wav"],
    ["avif", s("\x00\x00\x00\x1cftypavif"), "image/avif"],
    ["avis", s("\x00\x00\x00\x1cftypavis"), "image/avif"],
    ["m4a", s("\x00\x00\x00\x20ftypM4A "), "audio/mp4"],
    ["m4b", s("\x00\x00\x00\x20ftypM4B "), "audio/mp4"],
    ["mp4 isom", s("\x00\x00\x00\x20ftypisom"), "video/mp4"],
    ["mp4 mp42", s("\x00\x00\x00\x20ftypmp42"), "video/mp4"],
    ["mp4 avc1", s("\x00\x00\x00\x20ftypavc1"), "video/mp4"],
    ["mp3 ID3v2", s("ID3\x04\x00"), "audio/mpeg"],
    ["mp3 frame MPEG-1 layer III", b(0xff, 0xfb, 0x90, 0x64), "audio/mpeg"],
    ["mp3 frame MPEG-2 layer III", b(0xff, 0xf3, 0x90, 0x64), "audio/mpeg"],
    ["flac", s("fLaC"), "audio/flac"],
    ["pdf", s("%PDF-1.7"), "application/pdf"],
    ["zip", b(0x50, 0x4b, 0x03, 0x04), "application/zip"],
    ["zip (empty archive)", b(0x50, 0x4b, 0x05, 0x06), "application/zip"],
  ])("%s -> %s", (_name, bytes, mime) => {
    expect(detectSignature(bytes)).toBe(mime);
  });

  test.each<[string, Uint8Array]>([
    ["svg", s("<svg xmlns='http://www.w3.org/2000/svg'>")],
    ["svg uppercase", s("<SVG xmlns='x'>")],
    ["svg after BOM and whitespace", s("\xef\xbb\xbf \n\t<svg onload=alert(1)>")],
    ["xml prolog then svg", s("<?xml version='1.0'?><svg")],
    ["html doctype", s("<!DOCTYPE html><html>")],
    ["html", s("<html><body>")],
    ["script", s("<script>alert(1)</script>")],
    ["iframe", s("<iframe src=x>")],
    ["html comment", s("<!-- x --><svg>")],
    ["plain text", s("hello world")],
    ["heic (ftyp brand not allowed)", s("\x00\x00\x00\x20ftypheic")],
    ["quicktime (ftyp brand not allowed)", s("\x00\x00\x00\x14ftypqt  ")],
    ["RIFF AVI", s("RIFF\x24\x00\x00\x00AVI LIST")],
    ["mp3 frame with reserved version", b(0xff, 0xeb, 0x90, 0x64)],
    ["mp3 frame with reserved layer", b(0xff, 0xf9, 0x90, 0x64)],
    ["mp3 frame with bad bitrate", b(0xff, 0xfb, 0xf0, 0x64)],
    ["mp3 frame with reserved sample rate", b(0xff, 0xfb, 0x9c, 0x64)],
    ["ELF executable", b(0x7f, 0x45, 0x4c, 0x46)],
    ["Windows PE", s("MZ\x90\x00")],
    ["all zeros", new Uint8Array(64)],
  ])("%s -> null", (_name, bytes) => {
    expect(detectSignature(bytes)).toBeNull();
  });

  test("empty and too-short buffers give null", () => {
    expect(detectSignature(new Uint8Array(0))).toBeNull();
    expect(detectSignature(new Uint8Array([0xff]))).toBeNull();
    expect(detectSignature(new Uint8Array([0xff, 0xd8, 0xff]))).toBeNull(); // 3 bytes < 4
    expect(detectSignature(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBeNull(); // truncated PNG
    expect(detectSignature(new Uint8Array([...Buffer.from("RIFF\x00\x00\x00\x00WEB", "latin1")]))).toBeNull(); // truncated WEBP
  });

  // Finding QA-SIG-1: looksLikeMarkup only knows the UTF-8 BOM. A UTF-16LE BOM (FF FE) followed by
  // a space happens to satisfy the MP3 frame-sync check, so a UTF-16 SVG/HTML file is detected as
  // audio/mpeg and accepted when declared as audio/mpeg (public-media allows audio/mpeg).
  test.fails("BUG: UTF-16LE BOM + markup is detected as audio/mpeg instead of null", () => {
    const utf16Svg = new Uint8Array([0xff, 0xfe, ...Buffer.from(" <svg onload=alert(1)>", "utf16le"), ...PAD]);
    expect(detectSignature(utf16Svg)).toBeNull();
  });
});

describe("looksLikeMarkup", () => {
  test.each([
    ["<svg>", true],
    ["  \n<svg>", true],
    ["\xef\xbb\xbf<svg>", true],
    ["<?xml version='1.0'?>", true],
    ["<!doctype html>", true],
    ["<HTML>", true],
    ["<head>", true],
    ["<body>", true],
    ["<script>", true],
    ["<iframe>", true],
    ["<!-- c -->", true],
    ["<p>hello</p>", false],
    ["hello <svg>", false],
    ["", false],
    ["%PDF-1.7", false],
  ])("%j -> %s", (text, expected) => {
    expect(looksLikeMarkup(new Uint8Array(Buffer.from(text, "latin1")))).toBe(expected);
  });
});

describe("signatureMatches", () => {
  test.each<[string, Parameters<typeof signatureMatches>[1], boolean]>([
    ["image/jpeg", "image/jpeg", true],
    ["image/jpg", "image/jpeg", true],
    ["IMAGE/JPEG", "image/jpeg", true],
    ["image/png; charset=binary", "image/png", true],
    ["image/png", "image/png", true],
    ["audio/mpeg", "audio/mpeg", true],
    ["audio/mp3", "audio/mpeg", true],
    ["video/mp4", "audio/mp4", true],
    ["audio/mp4", "video/mp4", true],
    ["audio/x-m4a", "audio/mp4", true],
    ["application/pdf", "application/pdf", true],
    ["application/x-zip-compressed", "application/zip", true],
    // mismatches
    ["image/png", "image/jpeg", false],
    ["image/jpeg", "image/png", false],
    ["image/webp", "audio/wav", false],
    ["application/pdf", "application/zip", false],
    ["audio/mpeg", "video/mp4", false],
    ["image/jpeg", null, false],
    // markup declared: never accepted, whatever is detected
    ["image/svg+xml", "image/png", false],
    ["image/svg+xml", null, false],
    ["text/html", "image/jpeg", false],
    ["application/xhtml+xml", "image/png", false],
    // unknown declared types
    ["application/octet-stream", "image/png", false],
    ["", "image/png", false],
  ])("declared %j, detected %j -> %s", (declared, detected, expected) => {
    expect(signatureMatches(declared, detected)).toBe(expected);
  });
});

describe("sniffStorageObject", () => {
  const BASE = "https://project.supabase.co";
  const signed = (url: string) => createSignedUrl.mockResolvedValue({ data: { signedUrl: url }, error: null });
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", BASE);
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
    createSignedUrl.mockReset();
    storageFrom.mockClear();
    createSupabaseServiceClient.mockClear();
    createSupabaseServiceClient.mockImplementation(() => ({ storage: { from: storageFrom } }));
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "log").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  test.each(["Public-Media", "public_media", "", "a".repeat(64), "../x", "media/x", "media x"])("refuses bad bucket name %j before any I/O", async (bucket) => {
    expect(await sniffStorageObject(bucket, "2026/12/x.png")).toEqual({ ok: false, detectedMime: null, reason: "sign_failed" });
    expect(createSupabaseServiceClient).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test.each(["../secret.png", "2026/../../x.png", "2026/12/..", "a..b.png", "/abs/x.png", "", "2026/12/x y.png", "2026\\12\\x.png", "%2e%2e/x.png"])(
    "refuses unsafe path %j before any I/O",
    async (path) => {
      expect((await sniffStorageObject("public-media", path)).ok).toBe(false);
      expect(createSignedUrl).not.toHaveBeenCalled();
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  test("not configured: no service client, or no NEXT_PUBLIC_SUPABASE_URL", async () => {
    createSupabaseServiceClient.mockImplementation(() => null);
    expect(await sniffStorageObject("public-media", "2026/12/x.png")).toMatchObject({ ok: false, reason: "not_configured" });
    createSupabaseServiceClient.mockImplementation(() => ({ storage: { from: storageFrom } }));
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    expect(await sniffStorageObject("public-media", "2026/12/x.png")).toMatchObject({ ok: false, reason: "not_configured" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("signing error -> sign_failed, no fetch", async () => {
    createSignedUrl.mockResolvedValue({ data: null, error: { statusCode: "404", message: "Object not found" } });
    expect(await sniffStorageObject("public-media", "2026/12/x.png")).toMatchObject({ ok: false, reason: "sign_failed" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test.each([
    "https://evil.example/storage/v1/object/sign/public-media/x.png?token=t",
    "http://project.supabase.co/storage/v1/object/sign/public-media/x.png?token=t",
    "https://project.supabase.co:8443/storage/v1/object/sign/x",
    "https://project.supabase.co.evil.example/storage/v1/object/sign/x",
    "//evil.example/storage/v1/object/sign/x",
    "http://169.254.169.254/latest/meta-data/",
  ])("SSRF guard: signed URL %j with a different origin is refused without fetching", async (url) => {
    signed(url);
    expect(await sniffStorageObject("public-media", "2026/12/x.png")).toMatchObject({ ok: false, reason: "origin_mismatch" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("same origin: fetches with Range 0-63, no redirects, no-store; returns the detected type", async () => {
    signed(`${BASE}/storage/v1/object/sign/public-media/2026/12/x.png?token=t`);
    fetchMock.mockResolvedValue(new Response(PNG, { status: 206 }));
    expect(await sniffStorageObject("public-media", "2026/12/x.png")).toEqual({ ok: true, detectedMime: "image/png" });
    expect(createSignedUrl).toHaveBeenCalledWith("2026/12/x.png", 60);
    expect(storageFrom).toHaveBeenCalledWith("public-media");
    const [target, init] = fetchMock.mock.calls[0];
    expect(String(target)).toBe(`${BASE}/storage/v1/object/sign/public-media/2026/12/x.png?token=t`);
    expect(init).toMatchObject({ headers: { Range: "bytes=0-63" }, redirect: "manual", cache: "no-store" });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  test("a relative signed URL resolves against NEXT_PUBLIC_SUPABASE_URL", async () => {
    signed("/storage/v1/object/sign/public-media/x.jpg?token=t");
    fetchMock.mockResolvedValue(new Response(JPEG_BODY(), { status: 200 }));
    expect(await sniffStorageObject("public-media", "2026/12/x.jpg")).toEqual({ ok: true, detectedMime: "image/jpeg" });
    expect(new URL(String(fetchMock.mock.calls[0][0])).origin).toBe(BASE);
  });

  test("a server that ignores Range: only the first 64 bytes are read", async () => {
    signed(`${BASE}/x`);
    let pulled = 0;
    // An endless body in 32-byte chunks; the first chunk starts with a PNG header.
    const stream = new ReadableStream<Uint8Array>({
      pull(c) {
        pulled++;
        if (pulled > 1000) return c.close();
        const chunk = new Uint8Array(32);
        if (pulled === 1) chunk.set(PNG.subarray(0, 8));
        c.enqueue(chunk);
      },
    });
    fetchMock.mockResolvedValue(new Response(stream, { status: 200 }));
    expect(await sniffStorageObject("public-media", "2026/12/x.png")).toEqual({ ok: true, detectedMime: "image/png" });
    expect(pulled).toBeLessThan(10);
  });

  test.each([302, 301, 403, 404, 500])("HTTP %i -> fetch_failed", async (status) => {
    signed(`${BASE}/x`);
    fetchMock.mockResolvedValue(new Response(status >= 300 && status < 400 ? null : "err", { status, headers: status < 400 ? { location: "https://evil.example/" } : {} }));
    expect(await sniffStorageObject("public-media", "2026/12/x.png")).toMatchObject({ ok: false, reason: "fetch_failed" });
  });

  test("network error / timeout -> fetch_failed", async () => {
    signed(`${BASE}/x`);
    fetchMock.mockRejectedValue(Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError" }));
    expect(await sniffStorageObject("public-media", "2026/12/x.png")).toMatchObject({ ok: false, reason: "fetch_failed" });
  });

  test("markup content -> unknown_signature", async () => {
    signed(`${BASE}/x`);
    fetchMock.mockResolvedValue(new Response("<svg xmlns='http://www.w3.org/2000/svg' onload='alert(1)'/>", { status: 206 }));
    expect(await sniffStorageObject("public-media", "2026/12/x.png")).toMatchObject({ ok: false, reason: "unknown_signature" });
  });

  test("an empty body -> unknown_signature", async () => {
    signed(`${BASE}/x`);
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
    expect(await sniffStorageObject("public-media", "2026/12/x.png")).toMatchObject({ ok: false, reason: "unknown_signature" });
  });
});

function JPEG_BODY() {
  return new Uint8Array([0xff, 0xd8, 0xff, 0xdb, ...new Array(60).fill(0)]);
}
