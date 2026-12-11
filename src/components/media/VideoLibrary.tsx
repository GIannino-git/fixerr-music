"use client";

import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import type { Video } from "@/lib/content/types";
import { VideoTile, videoCategoryLabels } from "./VideoTile";
import { cn } from "@/lib/utils";

export function VideoLibrary({ videos, lockedIds }: { videos: Video[]; lockedIds: string[] }) {
  const [cat, setCat] = useState<"all" | Video["category"]>("all");
  const [q, setQ] = useState("");
  const cats = (Object.keys(videoCategoryLabels) as Video["category"][]).filter((c) => videos.some((v) => v.category === c));
  const shown = useMemo(() => videos.filter((v) => (cat === "all" || v.category === cat) && (!q || `${v.title} ${v.description}`.toLowerCase().includes(q.toLowerCase()))), [videos, cat, q]);
  return (
    <>
      <div className="mb-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Video categories">
          {(["all", ...cats] as const).map((c) => (
            <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)} className={cn("border px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em]", cat === c ? "border-red bg-red text-white" : "border-steel text-bone/70 hover:border-bone")}>
              {c === "all" ? "All" : videoCategoryLabels[c]}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 border border-steel px-3 focus-within:border-red md:w-72">
          <Search className="h-4 w-4 text-smoke" aria-hidden />
          <span className="sr-only">Search videos</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search videos" className="w-full bg-transparent py-2.5 text-sm focus:outline-none" />
        </label>
      </div>
      <div className="grid gap-x-8 gap-y-14 md:grid-cols-2 lg:grid-cols-3">
        {shown.map((v) => <VideoTile key={v.id} video={v} locked={lockedIds.includes(v.id)} />)}
      </div>
      {shown.length === 0 && <p className="text-smoke">No videos match your search.</p>}
    </>
  );
}
