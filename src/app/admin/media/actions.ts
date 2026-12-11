"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertPermission } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { objectPath, validateUpload } from "@/lib/admin/media-rules";
import { audit } from "@/lib/audit";
import { log } from "@/lib/log";
import { signatureMatches, sniffStorageObject } from "@/lib/security/file-signature";

type Ticket = { ok: true; bucket: string; path: string; token: string } | { ok: false; error: string };

/** Step 1: a short-lived signed upload URL for one file. Storage RLS (media.manage) applies to the user's client. */
export async function requestUpload(input: { bucket: string; mime: string; size: number }): Promise<Ticket> {
  const parsed = z.object({ bucket: z.string().max(40), mime: z.string().max(100), size: z.number() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid file." };
  const actor = await assertPermission("media.manage").catch(() => null);
  if (!actor) return { ok: false, error: "Permission denied" };
  const rule = validateUpload(parsed.data.bucket, parsed.data.mime, parsed.data.size);
  if (!rule.ok) return rule;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "Storage is not configured." };
  const path = objectPath(parsed.data.mime, randomUUID());
  const { data, error } = await supabase.storage.from(rule.bucket).createSignedUploadUrl(path);
  if (error || !data) {
    log.error("media", "signed_upload_failed", { bucket: rule.bucket });
    return { ok: false, error: "Upload could not be started." };
  }
  return { ok: true, bucket: rule.bucket, path, token: data.token };
}

const registerSchema = z.object({
  bucket: z.enum(["public-media", "private-uploads"]),
  path: z.string().regex(/^\d{4}\/\d{2}\/[0-9a-f-]{36}\.[a-z0-9]{2,4}$/),
  altText: z.string().trim().max(300),
  credit: z.string().trim().max(200),
  depictsPeople: z.boolean(),
});

/**
 * Step 2: record the uploaded file. Size and type come from Storage's own metadata,
 * never from the browser. New assets start as rights_status "pending".
 */
export async function registerUpload(input: z.input<typeof registerSchema>): Promise<{ ok: boolean; message: string }> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Invalid upload details." };
  const actor = await assertPermission("media.manage").catch(() => null);
  if (!actor) return { ok: false, message: "Permission denied" };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Storage is not configured." };
  const { bucket, path } = parsed.data;
  const dir = path.slice(0, path.lastIndexOf("/"));
  const name = path.slice(path.lastIndexOf("/") + 1);
  const { data: listed } = await supabase.storage.from(bucket).list(dir, { search: name, limit: 1 });
  const obj = listed?.find((o) => o.name === name);
  const meta = obj?.metadata as { size?: number; mimetype?: string } | undefined;
  if (!obj || !meta?.size || !meta.mimetype) return { ok: false, message: "The uploaded file was not found. Try again." };
  const rule = validateUpload(bucket, meta.mimetype, meta.size);
  if (!rule.ok) {
    await supabase.storage.from(bucket).remove([path]); // reject what Storage accepted but we do not allow
    return { ok: false, message: rule.error };
  }
  // The declared type comes from the browser; check the file's actual first bytes.
  const sniff = await sniffStorageObject(bucket, path);
  if (!sniff.ok || !signatureMatches(meta.mimetype, sniff.detectedMime)) {
    await supabase.storage.from(bucket).remove([path]);
    log.warn("media", "signature_mismatch", { bucket, declared: meta.mimetype, detected: sniff.detectedMime });
    return { ok: false, message: "The file's contents don't match its type. Upload a genuine image, audio, video or PDF file." };
  }
  const { error } = await supabase.from("media_assets").insert({
    bucket, path, mime_type: meta.mimetype, size_bytes: meta.size,
    alt_text: parsed.data.altText || null, credit: parsed.data.credit || null,
    depicts_people: parsed.data.depictsPeople, rights_status: "pending", uploaded_by: actor.id,
  });
  if (error) {
    log.error("media", "register_failed", { code: error.code });
    return { ok: false, message: "The file uploaded, but it could not be added to the library." };
  }
  await audit({ actorId: actor.id, action: "media.uploaded", entity: "media_assets", entityId: `${bucket}/${path}`, details: { size: meta.size, mime: meta.mimetype } });
  revalidatePath("/admin/media");
  return { ok: true, message: parsed.data.depictsPeople ? "Uploaded. It shows people, so it stays unpublished until both releases are recorded." : "Uploaded. Rights status: pending review." };
}
