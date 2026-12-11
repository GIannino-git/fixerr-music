import type { Metadata } from "next";
import { PageHero, Section, EmptyState } from "@/components/ui/Section";
import { BeatStore } from "@/components/beats/BeatStore";
import { CurrencyToggle } from "@/components/shop/Price";
import { requireFeature } from "@/lib/features";
import { getBeatLicenses, getBeats } from "@/lib/content/repo";

export const metadata: Metadata = { title: "Beats", description: "License beats produced by FIXERR: MP3, WAV, trackout, unlimited and exclusive licences.", alternates: { canonical: "/beats" } };

export default async function BeatsPage() {
  await requireFeature("beats");
  const [beats, licenses] = await Promise.all([getBeats(), getBeatLicenses()]);
  return (
    <>
      <PageHero eyebrow="Beat store" title="Beats" intro="Preview, pick a licence and download after payment. Exclusive licences take the beat off the market.">
        <div className="mt-8"><CurrencyToggle /></div>
      </PageHero>
      <Section>{beats.length ? <BeatStore beats={beats} licenses={licenses} /> : <EmptyState title="New beats dropping soon" />}</Section>
      <Section className="border-t border-steel/50" aria-labelledby="lic">
        <h2 id="lic" className="display mb-8 text-5xl">Licence options</h2>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-labelledby="lic">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead><tr className="border-b border-steel text-xs uppercase tracking-[0.15em] text-smoke"><th className="py-3 pr-4 font-semibold">Licence</th><th className="py-3 pr-4 font-semibold">Deliverables</th><th className="py-3 font-semibold">Terms</th></tr></thead>
            <tbody>
              {licenses.map((l) => (
                <tr key={l.id} className="border-b border-steel/60 align-top"><th scope="row" className="py-4 pr-4 font-semibold">{l.name}{l.isExclusive && <span className="ml-2 bg-red px-1.5 py-0.5 text-[0.6rem] uppercase text-white">Exclusive</span>}</th><td className="py-4 pr-4 text-bone/75">{l.deliverables}</td><td className="py-4 text-bone/60">{l.terms}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-6 text-xs text-smoke">Licence agreements are pending legal review and will be provided with every purchase. Downloads are delivered through expiring secure links in your account.</p>
      </Section>
    </>
  );
}
