"use client";

import { Pause, Play } from "lucide-react";
import { usePlayer, type PlayerTrack } from "./PlayerProvider";
import { cn } from "@/lib/utils";

/** Plays `tracks` starting at `index`. Only tracks with an authorised preview URL are queued. */
export function PlayButton({ tracks, index = 0, label, className, size = "md", variant = "solid" }: { tracks: PlayerTrack[]; index?: number; label?: string; className?: string; size?: "sm" | "md" | "lg"; variant?: "solid" | "text" }) {
  const p = usePlayer();
  const target = tracks[index];
  const disabled = !target?.previewUrl;
  const isCurrent = target && p.isCurrent(target.id);
  const showPause = isCurrent && p.playing;
  const dims = size === "lg" ? "h-16 w-16" : size === "sm" ? "h-9 w-9" : "h-12 w-12";
  const aria = disabled ? `${target?.title ?? "Track"}: preview unavailable` : `${showPause ? "Pause" : "Play"} ${target.title}`;

  if (variant === "text") {
    return (
      <button type="button" disabled={disabled} onClick={() => p.playQueue(tracks, index)} aria-label={aria} className={cn("inline-flex items-center gap-2 bg-red px-6 py-3.5 text-[0.78rem] font-semibold uppercase tracking-[0.18em] text-white transition hover:bg-red-deep disabled:opacity-40", className)}>
        {showPause ? <Pause className="h-4 w-4" fill="currentColor" /> : <Play className="h-4 w-4" fill="currentColor" />}
        {label ?? (showPause ? "Pause" : "Play")}
      </button>
    );
  }
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => p.playQueue(tracks, index)}
      aria-label={aria}
      title={disabled ? "Preview unavailable" : undefined}
      className={cn("grid shrink-0 place-items-center rounded-full bg-red text-white shadow-lg shadow-red/20 transition hover:scale-105 hover:bg-red-deep active:scale-95 disabled:cursor-not-allowed disabled:bg-steel disabled:text-smoke disabled:shadow-none", dims, className)}
    >
      {showPause ? <Pause className="h-[40%] w-[40%]" fill="currentColor" /> : <Play className="ml-[6%] h-[40%] w-[40%]" fill="currentColor" />}
    </button>
  );
}
