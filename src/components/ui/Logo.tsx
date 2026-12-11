import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Typographic placeholder wordmark. Replaced automatically by the official
 * logo when `media.logo` is configured (see src/config/media.ts).
 */
export function Logo({ className, src, title = "FIXERR MUSIC" }: { className?: string; src?: string | null; title?: string }) {
  if (src) {
    return <Image src={src} alt={title} width={160} height={40} className={cn("h-7 w-auto", className)} priority />;
  }
  // One tight lockup. textLength pins both words to fixed widths, so "MUSIC"
  // sits 6 units after "FIXERR" whether Anton/Inter or a fallback font renders.
  return (
    <svg viewBox="0 0 170 44" role="img" aria-label={title} className={cn("h-7 w-auto overflow-visible", className)}>
      <title>{title}</title>
      <text x="0" y="36" fontFamily="var(--font-anton), Impact, sans-serif" fontSize="42" fill="currentColor" letterSpacing="1" textLength="110" lengthAdjust="spacingAndGlyphs">FIXERR</text>
      <rect x="0" y="40" width="40" height="3" fill="#ff1f3d" />
      <text x="116" y="36" fontFamily="var(--font-inter), sans-serif" fontWeight="700" fontSize="11" letterSpacing="3" fill="currentColor" opacity="0.75" textLength="52" lengthAdjust="spacingAndGlyphs">MUSIC</text>
    </svg>
  );
}
