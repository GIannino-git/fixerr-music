/**
 * registerUpload() in src/app/admin/media/actions.ts with auth, Supabase, the signature sniff,
 * audit and next/cache mocked.
 */
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { SniffResult } from "@/lib/security/file-signature";

const assertPermission = vi.fn();
const createSupabaseServerClient = vi.fn();
const sniffStorageObject = vi.fn<(bucket: string, path: string) => Promise<SniffResult>>();
const audit = vi.fn();
const revalidatePath = vi.fn();

vi.mock("@/lib/auth", () => ({ assertPermission: (...a: unknown[]) => assertPermission(...a) }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: () => createSupabaseServerClient() }));
vi.mock("@/lib/audit", () => ({ audit: (...a: unknown[]) => audit(...a) }));
vi.mock("next/cache", () => ({ revalidatePath: (...a: unknown[]) => revalidatePath(...a) }));
vi.mock("@/lib/security/file-signature", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/security/file-signature")>();
  return { ...real, sniffStorageObject: (b: string, p: string) => sniffStorageObject(b, p) };
});

const { registerUpload } = await import("@/app/admin/media/actions");

const ACTOR = { id: "11111111-1111-4111-8111-111111111111" };
const PATH = "2026/12/2f1c3a1e-6d1b-4b7e-9c55-0a4f7c2b9e10.png";
const NAME = PATH.slice(PATH.lastIndexOf("/") + 1);
const input = (over: Partial<Parameters<typeof registerUpload>[0]> = {}) =>
  ({ bucket: "public-media", path: PATH, altText: "Alt", credit: "", depictsPeople: false, ...over }) as Parameters<typeof registerUpload>[0];

function fakeSupabase(meta: { size?: number; mimetype?: string } | null, insertError: unknown = null) {
  const remove = vi.fn(async () => ({ data: [], error: null }));
  const list = vi.fn(async () => ({ data: meta ? [{ name: NAME, metadata: meta }] : [], error: null }));
  const insert = vi.fn(async () => ({ error: insertError }));
  const client = {
    storage: { from: vi.fn(() => ({ list, remove })) },
    from: vi.fn(() => ({ insert })),
  };
  return { client, remove, list, insert };
}

beforeEach(() => {
  for (const m of [assertPermission, createSupabaseServerClient, sniffStorageObject, audit, revalidatePath]) m.mockReset();
  assertPermission.mockResolvedValue(ACTOR);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
});

describe("registerUpload", () => {
  test("signature mismatch (png declared, jpeg detected): the object is removed, ok:false, no row", async () => {
    const s = fakeSupabase({ size: 1234, mimetype: "image/png" });
    createSupabaseServerClient.mockResolvedValue(s.client);
    sniffStorageObject.mockResolvedValue({ ok: true, detectedMime: "image/jpeg" });
    const r = await registerUpload(input());
    expect(r.ok).toBe(false);
    expect(r.message).toMatch(/contents don't match its type/);
    expect(sniffStorageObject).toHaveBeenCalledWith("public-media", PATH);
    expect(s.remove).toHaveBeenCalledWith([PATH]);
    expect(s.insert).not.toHaveBeenCalled();
    expect(audit).not.toHaveBeenCalled();
  });

  test.each<SniffResult>([
    { ok: false, detectedMime: null, reason: "unknown_signature" },
    { ok: false, detectedMime: null, reason: "origin_mismatch" },
    { ok: false, detectedMime: null, reason: "fetch_failed" },
  ])("sniff failure %j: removed, ok:false, no row", async (sniff) => {
    const s = fakeSupabase({ size: 1234, mimetype: "image/png" });
    createSupabaseServerClient.mockResolvedValue(s.client);
    sniffStorageObject.mockResolvedValue(sniff);
    expect((await registerUpload(input())).ok).toBe(false);
    expect(s.remove).toHaveBeenCalledWith([PATH]);
    expect(s.insert).not.toHaveBeenCalled();
  });

  test("match: inserts the media_assets row with Storage metadata, audits, revalidates", async () => {
    const s = fakeSupabase({ size: 1234, mimetype: "image/png" });
    createSupabaseServerClient.mockResolvedValue(s.client);
    sniffStorageObject.mockResolvedValue({ ok: true, detectedMime: "image/png" });
    const r = await registerUpload(input({ altText: "  Cover art  ", credit: "  " }));
    expect(r.ok).toBe(true);
    expect(s.remove).not.toHaveBeenCalled();
    expect(s.client.from).toHaveBeenCalledWith("media_assets");
    expect(s.insert).toHaveBeenCalledWith({
      bucket: "public-media",
      path: PATH,
      mime_type: "image/png",
      size_bytes: 1234,
      alt_text: "Cover art",
      credit: null,
      depicts_people: false,
      rights_status: "pending",
      uploaded_by: ACTOR.id,
    });
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ actorId: ACTOR.id, action: "media.uploaded", entityId: `public-media/${PATH}` }));
    expect(revalidatePath).toHaveBeenCalledWith("/admin/media");
  });

  test("an image depicting people is accepted but the message says it stays unpublished", async () => {
    const s = fakeSupabase({ size: 10, mimetype: "image/png" });
    createSupabaseServerClient.mockResolvedValue(s.client);
    sniffStorageObject.mockResolvedValue({ ok: true, detectedMime: "image/png" });
    const r = await registerUpload(input({ depictsPeople: true }));
    expect(r.ok).toBe(true);
    expect(r.message).toMatch(/unpublished until both releases are recorded/);
  });

  test("an insert error is reported as a failure, not success", async () => {
    const s = fakeSupabase({ size: 10, mimetype: "image/png" }, { code: "23505", message: "dup" });
    createSupabaseServerClient.mockResolvedValue(s.client);
    sniffStorageObject.mockResolvedValue({ ok: true, detectedMime: "image/png" });
    const r = await registerUpload(input());
    expect(r).toEqual({ ok: false, message: "The file uploaded, but it could not be added to the library." });
    expect(audit).not.toHaveBeenCalled();
  });

  test("a disallowed Storage MIME type is removed before any sniff", async () => {
    const s = fakeSupabase({ size: 10, mimetype: "image/svg+xml" });
    createSupabaseServerClient.mockResolvedValue(s.client);
    expect((await registerUpload(input())).ok).toBe(false);
    expect(s.remove).toHaveBeenCalledWith([PATH]);
    expect(sniffStorageObject).not.toHaveBeenCalled();
  });

  test("no permission: nothing touched", async () => {
    assertPermission.mockRejectedValue(new Error("forbidden"));
    expect(await registerUpload(input())).toEqual({ ok: false, message: "Permission denied" });
    expect(createSupabaseServerClient).not.toHaveBeenCalled();
    expect(sniffStorageObject).not.toHaveBeenCalled();
  });

  test.each([
    { bucket: "secret-bucket" },
    { path: "../../etc/passwd" },
    { path: "2026/12/not-a-uuid.png" },
    { altText: "x".repeat(301) },
  ])("invalid input %j is rejected before auth", async (over) => {
    expect(await registerUpload(input(over as never))).toEqual({ ok: false, message: "Invalid upload details." });
    expect(assertPermission).not.toHaveBeenCalled();
  });

  test("object not found in Storage: ok:false, no sniff", async () => {
    const s = fakeSupabase(null);
    createSupabaseServerClient.mockResolvedValue(s.client);
    expect((await registerUpload(input())).ok).toBe(false);
    expect(sniffStorageObject).not.toHaveBeenCalled();
  });
});
