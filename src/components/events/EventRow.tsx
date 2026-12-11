import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { EventItem } from "@/lib/content/types";
import { PlaceholderTag } from "@/components/ui/Section";
import { cn, isSafeHttpUrl } from "@/lib/utils";

export function EventRow({ event, past }: { event: EventItem; past?: boolean }) {
  const d = new Date(event.startsAt);
  const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en", { ...o, timeZone: "America/Curacao" }).format(d);
  return (
    <li className="group relative grid grid-cols-[auto_1fr] items-center gap-5 border-b border-steel/70 py-6 transition-colors hover:bg-coal/60 md:grid-cols-[110px_1fr_auto] md:gap-10 md:px-4">
      {/* Past rows are muted with grey tokens, never with opacity, so text keeps >= 4.5:1. */}
      <div className="text-center">
        <p className={cn("display text-5xl leading-none", past ? "text-bone/70" : "text-bone")}>{fmt({ day: "2-digit" })}</p>
        <p className={cn("mt-1 text-[0.7rem] font-semibold uppercase tracking-[0.18em]", past ? "text-bone/70" : "text-red")}>{fmt({ month: "short" })} {fmt({ year: "numeric" })}</p>
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {past && <span className="border border-steel px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-bone/80">Past</span>}
          <h3 className={cn("text-xl font-semibold md:text-2xl", past && "text-bone/85")}>
            <Link href={`/events/${event.slug}`} className="tap-sm after:absolute after:inset-0">{event.title}</Link>
          </h3>
          {event.status !== "scheduled" && <span className="bg-amber-500/20 px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-wider text-amber-200">{event.status}</span>}
          {event.isPlaceholder && <PlaceholderTag />}
        </div>
        <p className={cn("mt-1 text-sm", past ? "text-bone/70" : "text-smoke")}>{[event.venue, event.city, event.country].filter(Boolean).join(" · ")}</p>
      </div>
      <div className="relative z-10 col-span-2 flex gap-2 md:col-span-1">
        {!past && isSafeHttpUrl(event.ticketUrl) && event.status === "scheduled" ? (
          <a href={event.ticketUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center bg-red px-5 text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-white hover:bg-red-deep">Tickets</a>
        ) : null}
        <span className="inline-flex min-h-11 items-center gap-1 border border-steel px-4 text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-bone/70 group-hover:border-bone group-hover:text-bone">
          Details <ArrowUpRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </li>
  );
}
