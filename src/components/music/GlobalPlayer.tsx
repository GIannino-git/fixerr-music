"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { useReducedMotionSafe } from "@/components/ui/useReducedMotionSafe";
import { ChevronDown, ChevronUp, ListMusic, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, Volume2, VolumeX } from "lucide-react";
import { useDialog } from "@/components/ui/useDialog";
import { usePlayer } from "./PlayerProvider";
import { Cover } from "@/components/ui/Cover";
import { Waveform } from "./Waveform";
import { cn, formatDuration } from "@/lib/utils";

function IconBtn({ label, onClick, active, children, className }: { label: string; onClick: () => void; active?: boolean; children: React.ReactNode; className?: string }) {
  return (
    <button type="button" aria-label={label} title={label} aria-pressed={active} onClick={onClick} className={cn("grid h-10 w-10 place-items-center rounded-full text-bone/70 transition hover:text-bone", active && "text-red hover:text-red", className)}>
      {children}
    </button>
  );
}

function Progress({ compact }: { compact?: boolean }) {
  const p = usePlayer();
  const pct = p.duration ? (p.currentTime / p.duration) * 100 : 0;
  return (
    <div className={cn("flex w-full items-center gap-3 text-[0.7rem] tabular-nums text-smoke", compact && "gap-2")}>
      <span className="w-9 text-right">{formatDuration(p.currentTime)}</span>
      <input
        type="range"
        className="range flex-1"
        min={0}
        max={p.duration || 0}
        step={0.1}
        value={Math.min(p.currentTime, p.duration || 0)}
        onChange={(e) => p.seek(Number(e.target.value))}
        aria-label="Seek"
        aria-valuetext={`${formatDuration(p.currentTime)} of ${formatDuration(p.duration)}`}
        style={{ ["--pct" as string]: `${pct}%` }}
        disabled={!p.duration}
      />
      <span className="w-9">{formatDuration(p.duration)}</span>
    </div>
  );
}

function Controls({ big }: { big?: boolean }) {
  const p = usePlayer();
  const size = big ? "h-16 w-16" : "h-11 w-11";
  return (
    <div className="flex items-center justify-center gap-1.5">
      <IconBtn label="Shuffle" onClick={p.toggleShuffle} active={p.shuffle}><Shuffle className="h-4 w-4" /></IconBtn>
      <IconBtn label="Previous track" onClick={p.previous}><SkipBack className="h-5 w-5" fill="currentColor" /></IconBtn>
      <button type="button" onClick={p.toggle} aria-label={p.playing ? "Pause" : "Play"} className={cn("grid place-items-center rounded-full bg-bone text-ink transition hover:scale-105 active:scale-95", size)}>
        {p.playing ? <Pause className="h-5 w-5" fill="currentColor" /> : <Play className="ml-0.5 h-5 w-5" fill="currentColor" />}
      </button>
      <IconBtn label="Next track" onClick={p.next}><SkipForward className="h-5 w-5" fill="currentColor" /></IconBtn>
      <IconBtn label={`Repeat: ${p.repeat}`} onClick={p.cycleRepeat} active={p.repeat !== "off"}>
        {p.repeat === "one" ? <Repeat1 className="h-4 w-4" /> : <Repeat className="h-4 w-4" />}
      </IconBtn>
    </div>
  );
}

function Volume() {
  const p = usePlayer();
  const v = p.muted ? 0 : p.volume;
  return (
    <div className="flex items-center gap-2">
      <IconBtn label={p.muted ? "Unmute" : "Mute"} onClick={p.toggleMute}>{v === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}</IconBtn>
      <input type="range" className="range w-24" min={0} max={1} step={0.01} value={v} onChange={(e) => p.setVolume(Number(e.target.value))} aria-label="Volume" style={{ ["--pct" as string]: `${v * 100}%` }} />
    </div>
  );
}

export function GlobalPlayer() {
  const p = usePlayer();
  const reduce = useReducedMotionSafe();

  // Focus trap, Escape, scroll lock and focus return to the "Expand player" control.
  const dialogRef = useDialog<HTMLDivElement>({ open: p.expanded, onClose: () => p.setExpanded(false) });

  if (!p.current) return null;
  const t = p.current;

  return (
    <>
      <div id="player" tabIndex={-1} role="region" aria-label="Music player" className="fixed inset-x-0 bottom-0 z-50 focus:outline-none border-t border-steel bg-ink/95 backdrop-blur-xl" data-testid="player-bar">
        <div className="absolute inset-x-0 top-0 h-0.5 bg-steel md:hidden" aria-hidden>
          <div className="h-full bg-red" style={{ width: `${p.duration ? (p.currentTime / p.duration) * 100 : 0}%` }} />
        </div>
        <div className="mx-auto grid h-[76px] max-w-[1400px] grid-cols-[1fr_auto] items-center gap-4 px-4 md:grid-cols-[1fr_1.4fr_1fr] md:px-8">
          <button type="button" className="flex min-w-0 items-center gap-3 text-left" onClick={() => p.setExpanded(true)} aria-label="Expand player">
            <Cover src={t.coverUrl} title={t.title} className="h-12 w-12 shrink-0" sizes="48px" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold" data-testid="player-title">{t.title}</span>
              <span className="flex items-center gap-2 truncate text-xs text-smoke">
                <Waveform playing={p.playing} className="h-3 text-red" />
                {t.artist}
              </span>
            </span>
          </button>
          <div className="hidden flex-col items-center gap-1 md:flex">
            <Controls />
            <Progress compact />
          </div>
          <div className="flex items-center justify-end gap-1">
            <div className="hidden lg:block"><Volume /></div>
            <button type="button" onClick={p.toggle} aria-label={p.playing ? "Pause" : "Play"} className="grid h-11 w-11 place-items-center rounded-full bg-bone text-ink md:hidden">
              {p.playing ? <Pause className="h-5 w-5" fill="currentColor" /> : <Play className="ml-0.5 h-5 w-5" fill="currentColor" />}
            </button>
            <IconBtn label="Expand player" onClick={() => p.setExpanded(true)}><ChevronUp className="h-5 w-5" /></IconBtn>
          </div>
        </div>
        {p.error && <p role="status" className="bg-red-deep/80 px-4 py-1 text-center text-xs">{p.error}</p>}
      </div>

      <AnimatePresence>
        {p.expanded && (
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="Expanded music player"
            className="fixed inset-0 z-[70] overflow-y-auto bg-ink"
            initial={reduce ? { opacity: 0 } : { y: "100%" }}
            animate={reduce ? { opacity: 1 } : { y: 0 }}
            exit={reduce ? { opacity: 0 } : { y: "100%" }}
            transition={{ type: "tween", duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          >
            <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(255,31,61,0.18),transparent_60%)]" />
            <div className="relative mx-auto grid min-h-full max-w-6xl gap-10 px-6 pb-16 pt-6 md:grid-cols-[1.1fr_1fr] md:items-center md:px-10">
              <div className="col-span-full flex items-center justify-between">
                <p className="eyebrow">Now playing</p>
                <button type="button" onClick={() => p.setExpanded(false)} className="grid h-11 w-11 place-items-center rounded-full border border-steel" aria-label="Collapse player" data-autofocus>
                  <ChevronDown className="h-5 w-5" />
                </button>
              </div>
              <div className="mx-auto w-full max-w-md">
                <Cover src={t.coverUrl} title={t.title} className="w-full shadow-2xl shadow-red/10" sizes="(max-width: 768px) 90vw, 450px" />
              </div>
              <div className="flex flex-col gap-6">
                <div>
                  <h2 className="display text-5xl md:text-6xl">{t.title}</h2>
                  <p className="mt-2 text-smoke">{t.artist}</p>
                  {t.href && <Link href={t.href} onClick={() => p.setExpanded(false)} className="tap-sm mt-2 text-xs uppercase tracking-[0.2em] text-red hover:underline">View release</Link>}
                </div>
                <Progress />
                <Controls big />
                <div className="flex justify-center md:justify-start"><Volume /></div>
                <div>
                  <p className="eyebrow mb-3 flex items-center gap-2"><ListMusic className="h-4 w-4" /> Queue</p>
                  <ol className="divide-y divide-steel/70 border-y border-steel/70">
                    {p.order.map((qi, pos) => {
                      const q = p.queue[qi];
                      const active = pos === p.pos;
                      return (
                        <li key={`${q.id}-${pos}`}>
                          <button type="button" onClick={() => p.jumpTo(pos)} className={cn("flex w-full items-center gap-3 py-2.5 text-left text-sm hover:text-bone", active ? "text-red" : "text-bone/70")} aria-current={active ? "true" : undefined}>
                            <span className="w-6 text-xs tabular-nums text-smoke">{pos + 1}</span>
                            <span className="flex-1 truncate">{q.title}</span>
                            {active && <Waveform playing={p.playing} className="h-3" />}
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
