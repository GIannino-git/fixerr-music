import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { ArrowLeft, CalendarDays, MapPin, Ticket } from "lucide-react";
import { getEvent } from "@/lib/content/repo";
import { requireFeature } from "@/lib/features";
import { Countdown } from "@/components/ui/Countdown";
import { ShareButton } from "@/components/ui/ShareButton";
import { PlaceholderTag } from "@/components/ui/Section";
import { Cover } from "@/components/ui/Cover";
import { buttonClass } from "@/components/ui/Button";
import { jsonLd } from "@/lib/security/sanitize";
import { isSafeHttpUrl } from "@/lib/utils";
import { siteUrl } from "@/config/site";
import { getSiteSettings } from "@/lib/settings";
import { breadcrumbJsonLd, metaDescription, shareMetadata } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [e, s] = await Promise.all([getEvent((await params).slug), getSiteSettings()]);
  if (!e) return { title: "Event not found" };
  const date = new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "America/Curacao" }).format(new Date(e.startsAt));
  const description = metaDescription([`${e.title}: ${date}`, [e.venue, e.city, e.country].filter(Boolean).join(", "), e.description].filter(Boolean).join(". "));
  return { title: e.title, description, ...shareMetadata({ path: `/events/${e.slug}`, title: e.title, description, siteName: s.brandName, image: e.posterUrl, imageAlt: `${e.title} poster` }) };
}

export default async function EventPage({ params }: Props) {
  await requireFeature("events");
  const e = await getEvent((await params).slug);
  if (!e) notFound();
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const upcoming = new Date(e.endsAt ?? e.startsAt) > new Date();
  const when = new Intl.DateTimeFormat("en", { dateStyle: "full", timeStyle: "short", timeZone: "America/Curacao" }).format(new Date(e.startsAt));
  const ld = {
    "@context": "https://schema.org",
    "@type": "MusicEvent",
    name: e.title,
    startDate: e.startsAt,
    endDate: e.endsAt ?? undefined,
    eventStatus: e.status === "cancelled" ? "https://schema.org/EventCancelled" : e.status === "postponed" ? "https://schema.org/EventPostponed" : "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: { "@type": "Place", name: e.venue, address: { "@type": "PostalAddress", addressLocality: e.city, addressCountry: e.country } },
    performer: { "@type": "MusicGroup", name: "FIXERR" },
    image: e.posterUrl ?? undefined,
    url: `${siteUrl}/events/${e.slug}`,
    offers: isSafeHttpUrl(e.ticketUrl) ? { "@type": "Offer", url: e.ticketUrl, availability: "https://schema.org/InStock" } : undefined,
  };
  return (
    <article className="mx-auto max-w-[1400px] px-5 pb-24 pt-32 md:px-10 md:pt-40">
      <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
      <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbJsonLd([{ name: "Events", path: "/events" }, { name: e.title, path: `/events/${e.slug}` }])) }} />
      <Link href="/events" className="tap mb-6 gap-2 text-xs uppercase tracking-[0.2em] text-smoke hover:text-bone"><ArrowLeft className="h-4 w-4" aria-hidden /> All events</Link>
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)] xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="min-w-0">
          <p className="eyebrow mb-4">{upcoming ? "Upcoming" : "Previous"} performance</p>
          <h1 className="display break-words text-[clamp(2.5rem,12vw,6rem)] [overflow-wrap:anywhere] md:text-[clamp(4rem,8vw,6rem)]">{e.title}</h1>
          {e.isPlaceholder && <div className="mt-3"><PlaceholderTag /></div>}
          {e.status !== "scheduled" && <p className="mt-4 inline-block bg-amber-500/20 px-3 py-1 text-sm font-semibold uppercase text-amber-200">{e.status}</p>}
          <ul className="mt-8 space-y-3 text-bone/80">
            <li className="flex items-start gap-3"><CalendarDays className="mt-0.5 h-5 w-5 shrink-0 text-red" aria-hidden /> <span className="min-w-0">{when} (Curaçao time)</span></li>
            <li className="flex items-start gap-3"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-red" aria-hidden /> <span className="min-w-0">{[e.venue, e.city, e.country].filter(Boolean).join(", ")}</span></li>
          </ul>
          {upcoming && e.status === "scheduled" && <div className="mt-10"><Countdown to={e.startsAt} /></div>}
          <div className="mt-10 flex flex-wrap gap-3">
            {upcoming && isSafeHttpUrl(e.ticketUrl) && e.status === "scheduled" && <a href={e.ticketUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("primary")}><Ticket className="h-4 w-4" /> Get tickets</a>}
            <ShareButton title={e.title} path={`/events/${e.slug}`} />
          </div>
          <p className="mt-10 max-w-2xl leading-relaxed text-bone/75">{e.description}</p>
        </div>
        <div className="min-w-0">{e.posterUrl ? <div className="relative aspect-[4/5]"><Image src={e.posterUrl} alt={`${e.title} poster`} fill className="object-cover" sizes="420px" /></div> : <Cover title={e.title} />}</div>
      </div>
      {e.gallery.length > 0 && (
        <section className="mt-20" aria-labelledby="gal">
          <h2 id="gal" className="display mb-6 text-4xl">Gallery</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{e.gallery.map((src, i) => <div key={src} className="relative aspect-square"><Image src={src} alt={`${e.title} photo ${i + 1}`} fill sizes="25vw" className="film film-hover object-cover" /></div>)}</div>
        </section>
      )}
    </article>
  );
}
