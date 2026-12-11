import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { jsonLd } from "@/lib/security/sanitize";
import { itemListJsonLd } from "@/lib/seo";
import { PageHero, Section, EmptyState } from "@/components/ui/Section";
import { EventRow } from "@/components/events/EventRow";
import { Countdown } from "@/components/ui/Countdown";
import { getEvents, splitEvents } from "@/lib/content/repo";
import { requireFeature } from "@/lib/features";

export const metadata: Metadata = { title: "Events", description: "Upcoming and previous FIXERR MUSIC performances, with dates in Curaçao time, venues and ticket links where tickets are on sale.", alternates: { canonical: "/events" } };

export default async function EventsPage() {
  const s = await requireFeature("events");
  const { upcoming, past } = splitEvents(await getEvents());
  const next = upcoming.find((e) => e.status === "scheduled");
  // Structured data lists verified (non-placeholder) upcoming events only.
  const list = itemListJsonLd(upcoming.filter((ev) => !ev.isPlaceholder).map((ev) => ({ name: ev.title, path: `/events/${ev.slug}` })));
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <>
      {list && <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: jsonLd(list) }} />}
      <PageHero eyebrow="Live" title="Events" intro="Performances, festivals and appearances.">
        {next && <div className="mt-10"><p className="mb-4 text-sm text-bone/70">Next up: <Link className="text-bone underline" href={`/events/${next.slug}`}>{next.title}</Link></p><Countdown to={next.startsAt} /></div>}
      </PageHero>
      <Section aria-labelledby="up">
        <h2 id="up" className="display mb-8 text-5xl">Upcoming</h2>
        {upcoming.length ? <ul className="border-t border-steel/70">{upcoming.map((e) => <EventRow key={e.id} event={e} />)}</ul> : (
          <EmptyState title="No shows announced" body="New dates are announced here and in the newsletter first.">
            {s.features.booking && <Link href="/booking" className="text-red underline">Book FIXERR for your event</Link>}
          </EmptyState>
        )}
      </Section>
      {past.length > 0 && (
        <Section aria-labelledby="past" className="border-t border-steel/50">
          <h2 id="past" className="display mb-8 text-5xl text-bone/70">Previous</h2>
          <ul className="border-t border-steel/70 opacity-80">{past.map((e) => <EventRow key={e.id} event={e} past />)}</ul>
        </Section>
      )}
    </>
  );
}
