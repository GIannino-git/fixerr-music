"use client";

import { useSyncExternalStore } from "react";

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

// One shared 1-second clock for every countdown on the page.
let clock = 0;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;
function subscribeClock(cb: () => void) {
  listeners.add(cb);
  if (!timer) {
    clock = Date.now();
    timer = setInterval(() => { clock = Date.now(); listeners.forEach((l) => l()); }, 1000);
  }
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0 && timer) { clearInterval(timer); timer = null; }
  };
}
const getClock = () => clock || Date.now();
const getServerClock = (): number | null => null;

export function Countdown({ to, label = "Starts in" }: { to: string; label?: string }) {
  const target = new Date(to).getTime();
  const now = useSyncExternalStore(subscribeClock, getClock, getServerClock);
  if (now === null) return <div className="h-16" aria-hidden />;
  if (target <= now) return null;
  const p = parts(target - now);
  const units: [number, string][] = [[p.d, "Days"], [p.h, "Hrs"], [p.m, "Min"], [p.s, "Sec"]];
  return (
    <div role="timer" aria-label={`${label} ${p.d} days ${p.h} hours ${p.m} minutes`}>
      <p className="eyebrow mb-2">{label}</p>
      <div className="flex gap-3">
        {units.map(([v, l]) => (
          <div key={l} className="min-w-14 border border-steel bg-coal px-3 py-2 text-center">
            <span className="display block text-3xl tabular-nums" aria-hidden>{String(v).padStart(2, "0")}</span>
            <span className="text-[0.6rem] uppercase tracking-[0.2em] text-smoke" aria-hidden>{l}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
