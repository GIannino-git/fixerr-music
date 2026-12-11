import type { Metadata } from "next";
import Image from "next/image";
import { ExternalLink } from "lucide-react";
import { PageHero, Section, EmptyState } from "@/components/ui/Section";
import { PartnershipForm } from "@/components/forms/PartnershipForm";
import { getCollaborations } from "@/lib/content/repo";
import { requireFeature } from "@/lib/features";
import { isSafeHttpUrl } from "@/lib/utils";
import type { Collaboration } from "@/lib/content/types";

export const metadata: Metadata = { title: "Collaborations & Partnerships", description: "Artists, producers, labels, brands, sponsors and media partners.", alternates: { canonical: "/collaborations" } };

const groups: { kind: Collaboration["kind"]; label: string }[] = [
  { kind: "artist", label: "Featured artists" },
  { kind: "producer", label: "Producers" },
  { kind: "label", label: "Record labels" },
  { kind: "brand", label: "Brand collaborations" },
  { kind: "sponsor", label: "Sponsors" },
  { kind: "media", label: "Media partners" },
];

export default async function CollaborationsPage() {
  await requireFeature("collaborations");
  const collabs = await getCollaborations(); // verified + published only (enforced in query and RLS)
  return (
    <>
      <PageHero eyebrow="Network" title="Collaborations" intro="Artists, producers, labels, brands and media we work with. Only confirmed partnerships are listed." />
      <Section>
        {collabs.length === 0 ? (
          <EmptyState title="Partnerships coming soon" body="Confirmed collaborations and partners will appear here." />
        ) : (
          <div className="space-y-16">
            {groups.map((g) => {
              const items = collabs.filter((c) => c.kind === g.kind);
              if (!items.length) return null;
              return (
                <section key={g.kind} aria-labelledby={`g-${g.kind}`}>
                  <h2 id={`g-${g.kind}`} className="eyebrow mb-6">{g.label}</h2>
                  <ul className="grid gap-px border border-steel bg-steel sm:grid-cols-2 lg:grid-cols-3">
                    {items.map((c) => (
                      <li key={c.id} className="bg-ink p-7">
                        {c.imageUrl && <div className="relative mb-5 h-14 w-32"><Image src={c.imageUrl} alt={`${c.name} logo`} fill className="object-contain object-left" sizes="128px" /></div>}
                        <h3 className="display text-3xl">{c.name}</h3>
                        <p className="mt-2 text-sm text-bone/70">{c.description}</p>
                        {isSafeHttpUrl(c.url) && <a href={c.url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-1 text-xs uppercase tracking-[0.18em] text-red">Visit <ExternalLink className="h-3.5 w-3.5" /></a>}
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </Section>
      <Section className="border-t border-steel/50" aria-labelledby="inq">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <div><p className="eyebrow mb-4">Work with us</p><h2 id="inq" className="display text-5xl md:text-6xl">Partnership inquiry</h2><p className="mt-6 text-bone/70">Features, production, label deals, brand campaigns, sponsorship and media. Tell us about your proposal.</p></div>
          <PartnershipForm />
        </div>
      </Section>
    </>
  );
}
