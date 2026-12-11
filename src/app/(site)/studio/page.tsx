import type { Metadata } from "next";
import { Clock } from "lucide-react";
import { PageHero, Section, EmptyState, PlaceholderTag } from "@/components/ui/Section";
import { QuoteForm } from "@/components/forms/QuoteForm";
import { Price, CurrencyToggle } from "@/components/shop/Price";
import { PlayButton } from "@/components/music/PlayButton";
import { requireFeature } from "@/lib/features";
import { getReleases, getServices } from "@/lib/content/repo";
import { toPlayerTracks } from "@/lib/music";

export const metadata: Metadata = { title: "Studio & Production", description: "Beat production, recording, mixing, mastering, songwriting and more.", alternates: { canonical: "/studio" } };

export default async function StudioPage() {
  await requireFeature("studio");
  const [services, releases] = await Promise.all([getServices(), getReleases()]);
  const allTracks = releases.filter((r) => r.visibility === "public").flatMap((r) => toPlayerTracks(r.tracks, r));
  return (
    <>
      <PageHero eyebrow="Studio" title="Production services" intro="From the first idea to the final master. Pricing in USD or XCG; every project starts with a quotation.">
        <div className="mt-8"><CurrencyToggle /></div>
      </PageHero>
      <Section>
        {services.length === 0 ? <EmptyState title="Services coming soon" /> : (
          <ul className="divide-y divide-steel/70 border-y border-steel/70">
            {services.map((svc, i) => {
              const examples = allTracks.filter((t) => svc.exampleTrackIds.includes(t.id));
              return (
                <li key={svc.id} id={svc.slug} className="grid scroll-mt-28 gap-6 py-10 md:grid-cols-[80px_1fr_260px] md:gap-10">
                  <span className="display text-4xl text-red">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <div className="flex flex-wrap items-center gap-3"><h2 className="display text-4xl md:text-5xl">{svc.name}</h2>{svc.isPlaceholder && <PlaceholderTag />}</div>
                    <p className="mt-3 max-w-2xl text-bone/70">{svc.description}</p>
                    {examples.length > 0 && (
                      <div className="mt-5"><p className="eyebrow mb-2">Audio examples</p><ul className="flex flex-wrap gap-3">{examples.map((t, j) => <li key={t.id} className="flex items-center gap-2 border border-steel py-1 pl-1 pr-4"><PlayButton tracks={examples} index={j} size="sm" /><span className="text-sm">{t.title}</span></li>)}</ul></div>
                    )}
                    {svc.portfolio.length > 0 && <p className="mt-4 text-sm text-smoke">Portfolio: {svc.portfolio.join(" · ")}</p>}
                  </div>
                  <div className="md:text-right">
                    <p className="text-2xl font-semibold">{svc.priceUsdCents != null ? <>{svc.priceFrom && <span className="text-sm font-normal text-smoke">from </span>}<Price usdCents={svc.priceUsdCents} /></> : <span className="text-base text-smoke">Price on request</span>}</p>
                    <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-smoke"><Clock className="h-4 w-4" /> {svc.durationLabel}</p>
                    {svc.bookable && <a href="#quote" className="mt-4 block text-xs font-semibold uppercase tracking-[0.18em] text-red hover:underline">Request quote →</a>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Section>
      <Section id="quote" className="scroll-mt-20 border-t border-steel/50" aria-labelledby="quote-h">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <div><p className="eyebrow mb-4">Start a project</p><h2 id="quote-h" className="display text-5xl md:text-6xl">Request a quotation</h2><p className="mt-6 text-bone/70">Tell us what you need. We reply with availability, scope and a written quotation in USD or XCG.</p></div>
          <QuoteForm services={services.filter((s) => s.bookable).map((s) => ({ value: s.name, label: s.name }))} />
        </div>
      </Section>
    </>
  );
}
