"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Release } from "@/lib/content/types";
import { Cover } from "@/components/ui/Cover";
import { PlayButton } from "./PlayButton";
import { toPlayerTracks, releaseTypeLabels } from "@/lib/music";
import { cn } from "@/lib/utils";

const filters: { key: "all" | Release["type"]; label: string }[] = [
  { key: "all", label: "All" },
  { key: "single", label: "Singles" },
  { key: "album", label: "Albums" },
  { key: "ep", label: "EPs" },
  { key: "remix", label: "Remixes" },
  { key: "collaboration", label: "Collaborations" },
  { key: "production", label: "Produced" },
];

export function ReleaseGrid({ releases }: { releases: Release[] }) {
  const [filter, setFilter] = useState<(typeof filters)[number]["key"]>("all");
  const shown = useMemo(() => (filter === "all" ? releases : releases.filter((r) => r.type === filter)), [filter, releases]);
  const available = filters.filter((f) => f.key === "all" || releases.some((r) => r.type === f.key));
  return (
    <>
      <div className="mb-10 flex flex-wrap gap-2" role="group" aria-label="Filter releases">
        {available.map((f) => (
          <button key={f.key} type="button" onClick={() => setFilter(f.key)} aria-pressed={filter === f.key} className={cn("border px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] transition", filter === f.key ? "border-red bg-red text-white" : "border-steel text-bone/70 hover:border-bone hover:text-bone")}>
            {f.label}
          </button>
        ))}
      </div>
      <ul className="grid grid-cols-2 gap-x-5 gap-y-12 md:grid-cols-3 lg:grid-cols-4">
        {shown.map((r) => {
          const tracks = toPlayerTracks(r.tracks, r);
          return (
            <li key={r.id} className="group">
              <div className="relative">
                <Link href={`/music/${r.slug}`} aria-label={`${r.title} — details`}>
                  <Cover src={r.coverUrl} title={r.title} className="transition duration-700 group-hover:scale-[1.02]" sizes="(max-width: 768px) 50vw, 25vw" />
                </Link>
                {tracks.length > 0 && (
                  <div className="absolute bottom-3 right-3 translate-y-2 opacity-0 transition group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:translate-y-0 group-hover:opacity-100 max-md:translate-y-0 max-md:opacity-100">
                    <PlayButton tracks={tracks} size="sm" />
                  </div>
                )}
              </div>
              <p className="eyebrow mt-4">{releaseTypeLabels[r.type]} · {r.releaseDate.slice(0, 4)}</p>
              <h2 className="mt-1 font-semibold"><Link href={`/music/${r.slug}`} className="hover:text-red">{r.title}</Link></h2>
              {r.isPlaceholder && <span className="mt-1 inline-block text-[0.6rem] uppercase tracking-[0.18em] text-amber-300">Placeholder</span>}
            </li>
          );
        })}
      </ul>
      {shown.length === 0 && <p className="text-smoke">No releases in this category yet.</p>}
    </>
  );
}
