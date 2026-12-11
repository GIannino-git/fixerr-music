import { Film, Lock } from "lucide-react";
import type { Video } from "@/lib/content/types";
import { LiteYouTube } from "./LiteYouTube";
import { PlaceholderTag } from "@/components/ui/Section";
import { youtubeId } from "@/lib/utils";

export const videoCategoryLabels: Record<Video["category"], string> = {
  official: "Official video", live: "Live", studio: "Studio session", bts: "Behind the scenes", interview: "Interview", exclusive: "Exclusive",
};

export function VideoTile({ video, locked }: { video: Video; locked?: boolean }) {
  const yt = youtubeId(video.youtubeId);
  return (
    <article className="group">
      {locked ? (
        <div className="grid aspect-video place-items-center border border-steel bg-coal text-center">
          <div><Lock className="mx-auto h-6 w-6 text-red" /><p className="mt-2 text-xs uppercase tracking-[0.2em] text-smoke">Members only</p></div>
        </div>
      ) : yt ? (
        <LiteYouTube id={yt} title={video.title} />
      ) : video.videoUrl ? (
        <video className="aspect-video w-full bg-coal" controls preload="none" poster={video.thumbnailUrl ?? undefined}><source src={video.videoUrl} />Your browser does not support video.</video>
      ) : (
        <div className="grid aspect-video place-items-center border border-dashed border-steel bg-coal"><Film className="h-8 w-8 text-steel" aria-hidden /><span className="sr-only">Video not yet available</span></div>
      )}
      <div className="mt-4 flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow mb-1">{videoCategoryLabels[video.category]}</p>
          <h3 className="text-lg font-semibold leading-snug">{video.title}</h3>
        </div>
        {video.isPlaceholder && <PlaceholderTag />}
      </div>
    </article>
  );
}
