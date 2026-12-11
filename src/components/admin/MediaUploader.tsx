"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { mediaBuckets, validateUpload } from "@/lib/admin/media-rules";
import { registerUpload, requestUpload } from "@/app/admin/media/actions";

export function MediaUploader() {
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState(false);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const file = fd.get("file");
    const bucket = String(fd.get("bucket"));
    if (!(file instanceof File) || !file.size) return setMsg({ ok: false, text: "Choose a file." });
    const pre = validateUpload(bucket, file.type, file.size); // fast feedback; the server checks again
    if (!pre.ok) return setMsg({ ok: false, text: pre.error });
    setPending(true); setMsg(null);
    try {
      const ticket = await requestUpload({ bucket, mime: file.type, size: file.size });
      if (!ticket.ok) return setMsg({ ok: false, text: ticket.error });
      const supabase = createSupabaseBrowserClient();
      if (!supabase) return setMsg({ ok: false, text: "Storage is not configured." });
      const { error } = await supabase.storage.from(ticket.bucket).uploadToSignedUrl(ticket.path, ticket.token, file, { contentType: file.type });
      if (error) return setMsg({ ok: false, text: "The upload failed. Check the file and try again." });
      const res = await registerUpload({ bucket: ticket.bucket as "public-media" | "private-uploads", path: ticket.path, altText: String(fd.get("alt") ?? ""), credit: String(fd.get("credit") ?? ""), depictsPeople: fd.get("people") === "on" });
      setMsg({ ok: res.ok, text: res.message });
      if (res.ok) router.refresh();
    } finally {
      setPending(false);
    }
  };
  const input = "mt-1 block w-full border border-steel bg-coal px-3 py-2";
  return (
    <form onSubmit={submit} className="max-w-xl space-y-4 border border-steel p-5">
      <label className="block text-sm">Storage area<select name="bucket" className={input}>{Object.entries(mediaBuckets).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
      <label className="block text-sm">File<input name="file" type="file" required className={input} /></label>
      <label className="block text-sm">Alt text (describe the image for screen readers)<input name="alt" maxLength={300} className={input} /></label>
      <label className="block text-sm">Credit (photographer or owner)<input name="credit" maxLength={200} className={input} /></label>
      <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="people" className="h-4 w-4 accent-[#ff1f3d]" />Shows identifiable people (needs model and photographer releases before publication)</label>
      <button type="submit" disabled={pending} className="bg-bone px-4 py-2 text-sm font-semibold text-ink disabled:opacity-50">{pending ? "Uploading…" : "Upload"}</button>
      {msg && <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-emerald-300" : "text-[#ff8a8a]"}`}>{msg.text}</p>}
    </form>
  );
}
