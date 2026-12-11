"use client";

import { Check, ShoppingBag } from "lucide-react";
import { useMemo, useState } from "react";
import type { Beat, BeatLicense } from "@/lib/content/types";
import { Cover } from "@/components/ui/Cover";
import { PlayButton } from "@/components/music/PlayButton";
import { useCart } from "@/components/shop/CartProvider";
import { cn } from "@/lib/utils";

export function BeatStore({ beats, licenses }: { beats: Beat[]; licenses: BeatLicense[] }) {
  const cart = useCart();
  const [genre, setGenre] = useState("all");
  const [mood, setMood] = useState("all");
  const [sel, setSel] = useState<Record<string, string>>({});
  const [added, setAdded] = useState<string | null>(null);
  const genres = [...new Set(beats.map((b) => b.genre))];
  const moods = [...new Set(beats.map((b) => b.mood))];
  const shown = useMemo(() => beats.filter((b) => (genre === "all" || b.genre === genre) && (mood === "all" || b.mood === mood)), [beats, genre, mood]);
  const playerTracks = shown.filter((b) => b.previewUrl).map((b) => ({ id: b.id, title: b.title, artist: `Prod. ${b.producer}`, coverUrl: b.coverUrl, previewUrl: b.previewUrl!, href: "/beats" }));

  return (
    <>
      <div className="mb-8 flex flex-wrap gap-4">
        <label className="text-xs uppercase tracking-[0.15em] text-smoke">Genre
          <select className="field mt-1 w-48" value={genre} onChange={(e) => setGenre(e.target.value)}><option value="all">All genres</option>{genres.map((g) => <option key={g}>{g}</option>)}</select>
        </label>
        <label className="text-xs uppercase tracking-[0.15em] text-smoke">Mood
          <select className="field mt-1 w-48" value={mood} onChange={(e) => setMood(e.target.value)}><option value="all">All moods</option>{moods.map((m) => <option key={m}>{m}</option>)}</select>
        </label>
      </div>
      <ul className="divide-y divide-steel/70 border-y border-steel/70">
        {shown.map((b) => {
          const options = b.status === "available" ? b.prices.map((p) => ({ ...p, license: licenses.find((l) => l.id === p.licenseId && l.active) })).filter((o) => o.license) : [];
          const chosen = sel[b.id] ?? options[0]?.licenseId;
          const chosenOpt = options.find((o) => o.licenseId === chosen);
          const idx = playerTracks.findIndex((t) => t.id === b.id);
          return (
            <li key={b.id} className="grid grid-cols-[64px_1fr] items-center gap-4 py-5 md:grid-cols-[64px_auto_1fr_auto_auto] md:gap-6" data-testid="beat-row">
              <Cover src={b.coverUrl} title={b.title} className="h-16 w-16" sizes="64px" />
              <div className="hidden md:block">{idx >= 0 ? <PlayButton tracks={playerTracks} index={idx} size="sm" /> : null}</div>
              <div className="min-w-0">
                <p className="font-semibold">{b.title} {b.isPlaceholder && <span className="ml-2 text-[0.6rem] uppercase tracking-wider text-amber-300">Placeholder</span>}</p>
                <p className="mt-1 text-xs text-smoke">{b.bpm} BPM · {b.musicalKey} · {b.genre} · {b.mood} · Prod. {b.producer}</p>
              </div>
              {b.status === "sold_exclusive" ? (
                <p className="col-span-2 text-xs font-semibold uppercase tracking-[0.18em] text-smoke md:col-span-2">Sold — exclusive licence</p>
              ) : (
                <>
                  <label className="col-span-2 md:col-span-1">
                    <span className="sr-only">Licence for {b.title}</span>
                    <select className="field md:w-64" value={chosen} onChange={(e) => setSel((s) => ({ ...s, [b.id]: e.target.value }))}>
                      {options.map((o) => <option key={o.licenseId} value={o.licenseId}>{o.license!.name} — {cart.price(o.priceUsdCents)}</option>)}
                    </select>
                  </label>
                  <button
                    type="button"
                    disabled={!chosenOpt}
                    onClick={() => {
                      if (!chosenOpt?.license) return;
                      cart.add({ kind: "beat", id: b.id, licenseId: chosenOpt.licenseId, quantity: 1, display: { name: b.title, detail: `${chosenOpt.license.name} licence`, unitUsdCents: chosenOpt.priceUsdCents, href: "/beats", digital: true } });
                      setAdded(b.id); setTimeout(() => setAdded(null), 1800);
                    }}
                    className={cn("col-span-2 inline-flex min-h-11 items-center justify-center gap-2 px-5 py-3 text-xs font-semibold uppercase tracking-[0.16em] md:col-span-1", added === b.id ? "bg-emerald-700 text-white" : "bg-red text-white hover:bg-red-deep")}
                  >
                    {added === b.id ? <Check className="h-4 w-4" /> : <ShoppingBag className="h-4 w-4" />}{added === b.id ? "Added" : "Add licence"}
                  </button>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
