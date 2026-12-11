import type { Metadata } from "next";
import Image from "next/image";
import { Gift, Trophy } from "lucide-react";
import { PageHero, Section, EmptyState, PlaceholderTag } from "@/components/ui/Section";
import { Countdown } from "@/components/ui/Countdown";
import { GiveawayEntryForm } from "@/components/forms/GiveawayEntryForm";
import { requireFeature } from "@/lib/features";
import { getGiveaways } from "@/lib/content/repo";
import { giveawayState } from "@/lib/giveaway";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Giveaways", description: "Official FIXERR MUSIC giveaways with prize, eligibility, entry requirements and closing dates. No purchase necessary; one entry per person.", alternates: { canonical: "/giveaways" } };

export default async function GiveawaysPage() {
  await requireFeature("giveaways");
  // Only giveaways with management-approved rules are returned (query + RLS).
  const giveaways = (await getGiveaways()).filter((g) => giveawayState(g) !== "not_approved");
  return (
    <>
      <PageHero eyebrow="Win" title="Giveaways" intro="Official giveaways only. No purchase necessary. One entry per person." />
      <Section>
        {giveaways.length === 0 ? <EmptyState title="No active giveaways" body="Follow us or join the newsletter to hear about the next one." /> : (
          <ul className="space-y-16">
            {giveaways.map((g) => {
              const state = giveawayState(g);
              return (
                <li key={g.id} id={g.slug} className="grid gap-10 border-t border-steel pt-12 lg:grid-cols-[400px_1fr]">
                  <div className="relative aspect-square overflow-hidden bg-coal">
                    {g.imageUrl ? <Image src={g.imageUrl} alt={g.title} fill sizes="400px" className="object-cover" /> : <div className="grid h-full place-items-center"><Gift className="h-20 w-20 text-red" aria-hidden /></div>}
                  </div>
                  <div>
                    <p className="eyebrow mb-3">{state === "open" ? "Open now" : state === "upcoming" ? "Opens soon" : state === "winner_announced" ? "Winner announced" : "Closed"}</p>
                    <h2 className="display text-5xl md:text-6xl">{g.title}</h2>
                    {g.isPlaceholder && <div className="mt-3"><PlaceholderTag /></div>}
                    <p className="mt-4 text-lg"><span className="text-smoke">Prize:</span> {g.prize}</p>
                    <p className="mt-4 max-w-2xl text-bone/70">{g.description}</p>
                    <p className="mt-4 text-sm text-smoke">{formatDate(g.startsAt)} – {formatDate(g.endsAt)}</p>
                    {g.requirements.length > 0 && <ul className="mt-4 list-inside list-disc text-sm text-bone/70">{g.requirements.map((r) => <li key={r}>{r}</li>)}</ul>}
                    <details className="mt-4 text-sm text-bone/70"><summary className="cursor-pointer py-2.5 text-bone">Eligibility &amp; official rules</summary><p className="mt-2">{g.eligibility}</p><p className="mt-2 text-xs text-smoke">Winners are selected at random using a cryptographically secure method after the closing date, contacted by email, and announced here. Entries are only used to run this giveaway.</p></details>
                    <div className="mt-8">
                      {state === "open" && <><div className="mb-8"><Countdown to={g.endsAt} label="Closes in" /></div><GiveawayEntryForm slug={g.slug} eligibility={g.eligibility} /></>}
                      {state === "upcoming" && <Countdown to={g.startsAt} label="Opens in" />}
                      {state === "winner_announced" && g.winnerDisplayName && <p className="flex items-center gap-3 text-xl"><Trophy className="h-6 w-6 text-amber" /> Winner: <strong>{g.winnerDisplayName}</strong></p>}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Section>
    </>
  );
}
