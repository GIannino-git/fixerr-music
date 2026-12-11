"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { track as trackAnalytics } from "@/lib/analytics-client";

export type PlayerTrack = {
  id: string;
  title: string;
  artist: string;
  coverUrl?: string | null;
  previewUrl: string;
  href?: string;
};

type Repeat = "off" | "all" | "one";

type PlayerState = {
  queue: PlayerTrack[];
  order: number[]; // play order (indices into queue)
  pos: number; // position within order
  current: PlayerTrack | null;
  playing: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: Repeat;
  expanded: boolean;
  error: string | null;
};

type PlayerApi = PlayerState & {
  playQueue: (tracks: PlayerTrack[], startIndex?: number) => void;
  toggle: () => void;
  next: () => void;
  previous: () => void;
  seek: (seconds: number) => void;
  setVolume: (v: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setExpanded: (v: boolean) => void;
  jumpTo: (orderPos: number) => void;
  isCurrent: (id: string) => boolean;
};

const PlayerContext = createContext<PlayerApi | null>(null);

export function usePlayer(): PlayerApi {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error("usePlayer must be used inside <PlayerProvider>");
  return ctx;
}

function shuffledOrder(length: number, first: number): number[] {
  const rest = Array.from({ length }, (_, i) => i).filter((i) => i !== first);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return [first, ...rest];
}

function readSavedVolume(): number {
  if (typeof window === "undefined") return 0.85;
  try {
    const raw = localStorage.getItem("fx_volume");
    const v = raw === null ? NaN : Number(raw);
    return Number.isFinite(v) && v >= 0 && v <= 1 ? v : 0.85;
  } catch {
    return 0.85;
  }
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playedRef = useRef<Set<string>>(new Set());
  const [state, setState] = useState<PlayerState>(() => ({
    queue: [], order: [], pos: 0, current: null, playing: false, currentTime: 0, duration: 0,
    // The player UI only renders after a user starts playback, so reading the saved
    // volume during the first client render cannot cause a hydration mismatch.
    volume: readSavedVolume(), muted: false, shuffle: false, repeat: "off", expanded: false, error: null,
  }));
  const stateRef = useRef(state);
  useEffect(() => { stateRef.current = state; }, [state]);


  useEffect(() => {
    const a = audioRef.current;
    if (a) { a.volume = state.volume; a.muted = state.muted; }
    localStorage.setItem("fx_volume", String(state.volume));
  }, [state.volume, state.muted]);

  // Reserve space for the player bar once something is loaded.
  const hasTrack = state.current !== null;
  useEffect(() => {
    document.documentElement.style.setProperty("--player-h", hasTrack ? "76px" : "0px");
  }, [hasTrack]);

  const load = useCallback((t: PlayerTrack) => {
    const a = audioRef.current;
    if (!a) return;
    a.src = t.previewUrl;
    a.currentTime = 0;
    // play() is always invoked from a user gesture chain (no autoplay).
    a.play().catch(() => setState((s) => ({ ...s, playing: false, error: "Playback could not start." })));
    if (!playedRef.current.has(t.id)) {
      playedRef.current.add(t.id);
      trackAnalytics("track_play", { trackId: t.id });
    }
  }, []);

  const playAt = useCallback((queue: PlayerTrack[], order: number[], pos: number) => {
    const t = queue[order[pos]];
    if (!t) return;
    setState((s) => ({ ...s, queue, order, pos, current: t, playing: true, currentTime: 0, duration: 0, error: null }));
    load(t);
  }, [load]);

  const playQueue = useCallback((tracks: PlayerTrack[], startIndex = 0) => {
    const playable = tracks.filter((t) => Boolean(t.previewUrl));
    if (playable.length === 0) return;
    const start = Math.max(0, playable.findIndex((t) => t.id === tracks[startIndex]?.id));
    const s = stateRef.current;
    if (s.current && s.current.id === playable[start].id && audioRef.current) {
      // Same track: toggle instead of restarting.
      if (audioRef.current.paused) audioRef.current.play().catch(() => undefined); else audioRef.current.pause();
      return;
    }
    const order = s.shuffle ? shuffledOrder(playable.length, start) : playable.map((_, i) => i);
    playAt(playable, order, s.shuffle ? 0 : start);
  }, [playAt]);

  const toggle = useCallback(() => {
    const a = audioRef.current;
    if (!a || !stateRef.current.current) return;
    if (a.paused) a.play().catch(() => undefined); else a.pause();
  }, []);

  const next = useCallback(() => {
    const s = stateRef.current;
    if (!s.current) return;
    if (s.pos + 1 < s.order.length) playAt(s.queue, s.order, s.pos + 1);
    else if (s.repeat === "all") playAt(s.queue, s.order, 0);
    else { audioRef.current?.pause(); }
  }, [playAt]);

  const previous = useCallback(() => {
    const s = stateRef.current;
    const a = audioRef.current;
    if (!s.current || !a) return;
    if (a.currentTime > 3 || s.pos === 0) { a.currentTime = 0; return; }
    playAt(s.queue, s.order, s.pos - 1);
  }, [playAt]);

  const onEnded = useCallback(() => {
    const s = stateRef.current;
    if (s.repeat === "one" && audioRef.current) { audioRef.current.currentTime = 0; audioRef.current.play().catch(() => undefined); return; }
    next();
  }, [next]);

  const currentId = state.current?.id ?? null;
  const api = useMemo<PlayerApi>(() => ({
    ...state,
    playQueue,
    toggle,
    next,
    previous,
    seek: (sec) => { if (audioRef.current && Number.isFinite(sec)) audioRef.current.currentTime = sec; },
    setVolume: (v) => setState((s) => ({ ...s, volume: Math.min(1, Math.max(0, v)), muted: v === 0 ? s.muted : false })),
    toggleMute: () => setState((s) => ({ ...s, muted: !s.muted })),
    toggleShuffle: () => setState((s) => {
      if (!s.current) return { ...s, shuffle: !s.shuffle };
      const currentIdx = s.order[s.pos];
      const order = !s.shuffle ? shuffledOrder(s.queue.length, currentIdx) : s.queue.map((_, i) => i);
      return { ...s, shuffle: !s.shuffle, order, pos: order.indexOf(currentIdx) };
    }),
    cycleRepeat: () => setState((s) => ({ ...s, repeat: s.repeat === "off" ? "all" : s.repeat === "all" ? "one" : "off" })),
    setExpanded: (v) => setState((s) => ({ ...s, expanded: v })),
    jumpTo: (p) => { const s = stateRef.current; playAt(s.queue, s.order, p); },
    isCurrent: (id) => currentId === id,
  }), [state, currentId, playQueue, toggle, next, previous, playAt]);

  return (
    <PlayerContext value={api}>
      {children}
      <audio
        ref={audioRef}
        preload="none"
        onPlay={() => setState((s) => ({ ...s, playing: true }))}
        onPause={() => setState((s) => ({ ...s, playing: false }))}
        onTimeUpdate={(e) => { const t = e.currentTarget.currentTime; setState((s) => (Math.abs(s.currentTime - t) > 0.2 ? { ...s, currentTime: t } : s)); }}
        onLoadedMetadata={(e) => { const d = e.currentTarget.duration; setState((s) => ({ ...s, duration: Number.isFinite(d) ? d : 0 })); }}
        onEnded={onEnded}
        onError={() => setState((s) => (s.current ? { ...s, playing: false, error: "This preview could not be loaded." } : s))}
        data-testid="global-audio"
        hidden
      />
    </PlayerContext>
  );
}
