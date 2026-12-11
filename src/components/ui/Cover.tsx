import Image from "next/image";
import { cn } from "@/lib/utils";

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Word-wraps `text` into at most `maxLines` lines of `width` characters, ending with an ellipsis if cut. */
function wrapTitle(text: string, width = 22, maxLines = 2): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let line = "";
  let i = 0;
  for (; i < words.length; i++) {
    const word = words[i].length > width ? `${words[i].slice(0, width - 1)}…` : words[i];
    const next = line ? `${line} ${word}` : word;
    if (next.length <= width) { line = next; continue; }
    if (lines.length + 1 === maxLines) break; // no room for another line
    lines.push(line);
    line = word;
  }
  if (i < words.length) line = line.endsWith("…") ? line : `${line.slice(0, width - 1).trimEnd()}…`;
  if (line) lines.push(line);
  return lines;
}

/**
 * Album artwork. Uses the real cover when provided; otherwise renders a
 * deterministic generative placeholder (clearly not official artwork).
 */
export function Cover({ src, title, className, sizes = "(max-width: 768px) 100vw, 400px", priority }: { src?: string | null; title: string; className?: string; sizes?: string; priority?: boolean }) {
  if (src) {
    return (
      <div className={cn("relative aspect-square overflow-hidden bg-char", className)}>
        <Image src={src} alt={`${title} artwork`} fill sizes={sizes} className="object-cover" priority={priority} />
      </div>
    );
  }
  const h = hash(title);
  const bars = Array.from({ length: 28 }, (_, i) => 8 + ((h >> (i % 24)) & 31) + ((i * 7 + h) % 23));
  const angle = h % 360;
  const variant = h % 3;
  const lines = wrapTitle(title);
  return (
    <div className={cn("relative aspect-square overflow-hidden bg-coal", className)} role="img" aria-label={`${title} — placeholder artwork`}>
      <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id={`g${h}`} gradientTransform={`rotate(${angle} .5 .5)`}>
            <stop offset="0" stopColor="#1a1a1d" />
            <stop offset="1" stopColor="#0a0a0b" />
          </linearGradient>
        </defs>
        <rect width="200" height="200" fill={`url(#g${h})`} />
        {variant === 0 && <circle cx={60 + (h % 80)} cy={70 + (h % 50)} r={38 + (h % 30)} fill="none" stroke="#ff1f3d" strokeWidth="2" />}
        {variant === 1 && <rect x={30 + (h % 40)} y={30 + (h % 40)} width="90" height="90" fill="none" stroke="#ff1f3d" strokeWidth="2" transform={`rotate(${h % 45} 100 100)`} />}
        {variant === 2 && <path d={`M0 ${120 + (h % 40)} L200 ${60 + (h % 60)}`} stroke="#ff1f3d" strokeWidth="3" />}
        <g transform={`translate(16 ${lines.length > 1 ? 140 : 150})`}>
          {bars.map((b, i) => (
            <rect key={i} x={i * 6.1} y={-b} width="3" height={b} fill={i % 5 === 0 ? "#ff1f3d" : "#f3f1ec"} opacity={i % 5 === 0 ? 1 : 0.35} />
          ))}
        </g>
        {/* Up to two lines instead of a hard 22-character cut. */}
        <text x="16" y={lines.length > 1 ? 170 : 182} fill="#f3f1ec" fontFamily="var(--font-anton), Impact, sans-serif" fontSize="15" style={{ textTransform: "uppercase" }}>
          {lines.map((l, i) => <tspan key={i} x="16" dy={i === 0 ? 0 : 17}>{l}</tspan>)}
        </text>
      </svg>
    </div>
  );
}
