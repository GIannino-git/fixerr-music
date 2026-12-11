import { checkStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AdminHeader, Notice } from "@/components/admin/ui";
import { MediaUploader } from "@/components/admin/MediaUploader";

export default async function MediaAdmin() {
  const check = await checkStaff("media.manage");
  if (!check.ok) return <Notice tone="warn">Permission required: media.</Notice>;
  const supabase = (await createSupabaseServerClient())!;
  const { data, error } = await supabase.from("media_assets").select("id, bucket, path, mime_type, size_bytes, alt_text, credit, depicts_people, model_release_on_file, photographer_release_on_file, rights_status, created_at").order("created_at", { ascending: false }).limit(200);
  return (
    <>
      <AdminHeader title="Media library" intro="Upload photos, audio and documents. Files are renamed on upload and checked for type and size. Photos of people stay unpublished until model and photographer releases are on file." />
      {error && <Notice tone="warn">The library could not be loaded.</Notice>}
      <MediaUploader />
      <div className="mt-10 overflow-x-auto border border-steel">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-coal text-xs uppercase text-smoke"><tr><th className="px-4 py-3">File</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Size</th><th className="px-4 py-3">Rights</th><th className="px-4 py-3">Releases</th><th className="px-4 py-3">Credit</th></tr></thead>
          <tbody>
            {(data ?? []).map((m) => (
              <tr key={m.id} className="border-t border-steel/70">
                <td className="px-4 py-3"><span className="text-smoke">{m.bucket}/</span>{m.path}{m.alt_text ? <span className="block text-xs text-smoke">{m.alt_text}</span> : null}</td>
                <td className="px-4 py-3">{m.mime_type}</td>
                <td className="px-4 py-3 tabular-nums">{(Number(m.size_bytes) / 1024 / 1024).toFixed(1)} MB</td>
                <td className="px-4 py-3">{m.rights_status}</td>
                <td className="px-4 py-3">{m.depicts_people ? `${m.model_release_on_file ? "model ✓" : "model ✗"} · ${m.photographer_release_on_file ? "photographer ✓" : "photographer ✗"}` : "n/a"}</td>
                <td className="px-4 py-3">{m.credit ?? <span className="text-smoke">missing</span>}</td>
              </tr>
            ))}
            {!data?.length && <tr><td colSpan={6} className="px-4 py-10 text-center text-smoke">No files yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
