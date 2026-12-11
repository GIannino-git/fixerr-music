"use client";

import Image from "next/image";
import { Play } from "lucide-react";
import { useState } from "react";
import { track } from "@/lib/analytics-client";

/**
 * Privacy-friendly YouTube embed: loads only a thumbnail until the visitor
 * clicks play, then the youtube-nocookie iframe (fullscreen allowed).
 */
export function LiteYouTube({ id, title, className }: { id: string; title: string; className?: string }) {
  const [active, setActive] = useState(false);
  return (
    <div className={`relative aspect-video overflow-hidden bg-coal ${className ?? ""}`}>
      {active ? (
        <iframe
          className="absolute inset-0 h-full w-full"
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1`}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      ) : (
        <button type="button" onClick={() => { setActive(true); track("video_play", { videoId: id }); }} className="group absolute inset-0 h-full w-full" aria-label={`Play video: ${title}`}>
          <Image src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover opacity-80 transition duration-700 group-hover:scale-105 group-hover:opacity-100" />
          <span className="absolute inset-0 bg-gradient-to-t from-ink/80 via-transparent" />
          <span className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-red text-white transition group-hover:scale-110"><Play className="ml-1 h-6 w-6" fill="currentColor" /></span>
        </button>
      )}
    </div>
  );
}
