import { ExternalLink } from "lucide-react";
import type { StreamingLink } from "@/lib/content/types";
import { isSafeHttpUrl } from "@/lib/utils";
import { platformName } from "@/lib/music";

export function StreamingLinks({ links, emptyText = "Streaming links will be added when the release is live." }: { links: StreamingLink[]; emptyText?: string }) {
  const safe = links.filter((l) => isSafeHttpUrl(l.url));
  if (safe.length === 0) return <p className="text-sm text-smoke">{emptyText}</p>;
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Listen on">
      {safe.map((l) => (
        <li key={l.platform + l.url}>
          <a href={l.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 border border-steel px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.15em] text-bone/80 transition hover:border-red hover:text-bone">
            {platformName(l.platform)} <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </a>
        </li>
      ))}
    </ul>
  );
}
