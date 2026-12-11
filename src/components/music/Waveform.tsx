import { cn } from "@/lib/utils";

export function Waveform({ playing = true, bars = 4, className }: { playing?: boolean; bars?: number; className?: string }) {
  return (
    <span className={cn("wave inline-flex h-4 items-end", className)} data-paused={!playing} aria-hidden="true">
      {Array.from({ length: bars }, (_, i) => (
        <span key={i} style={{ animationDelay: `${(i * 0.17) % 0.9}s` }} />
      ))}
    </span>
  );
}
