import type { Metadata } from "next";
import Link from "next/link";
import { Lock, PlayCircle, Radio, FileText, Music2 } from "lucide-react";
import { PageHero, Section, EmptyState } from "@/components/ui/Section";
import { RichText } from "@/components/ui/RichText";
import { buttonClass } from "@/components/ui/Button";
import { requireFeature } from "@/lib/features";
import { getExclusiveContentIndex } from "@/lib/content/repo";
import { getCurrentUser } from "@/lib/auth";
import { hasTierAccess } from "@/lib/membership";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Exclusive", description: "Member-only videos, previews and sessions.", robots: { index: false } };

const icons = { video: PlayCircle, audio: Music2, post: FileText, livestream: Radio };
const tierNames = { free: "Free members", vip: "VIP", all_access: "All Access" };

export default async function ExclusivePage() {
  await requireFeature("exclusive");
  const [index, user] = await Promise.all([getExclusiveContentIndex(), getCurrentUser()]);
  const tier = user?.tier ?? "none";
  const unlockedIds = index.filter((c) => hasTierAccess(tier, c.requiredTier)).map((c) => c.id);

  // Protected bodies are fetched server-side under RLS (has_tier check in the database).
  let bodies: Record<string, { body: string; hasMedia: boolean }> = {};
  const supabase = await createSupabaseServerClient();
  if (supabase && user && unlockedIds.length) {
    const { data } = await supabase.from("exclusive_content").select("id, body, media_path").in("id", unlockedIds);
    bodies = Object.fromEntries((data ?? []).map((r) => [r.id as string, { body: (r.body as string) ?? "", hasMedia: Boolean(r.media_path) }]));
  }

  return (
    <>
      <PageHero eyebrow="Members" title="Exclusive" intro={user ? `Signed in as ${user.displayName}. Your tier: ${tier === "none" ? "—" : tierNames[tier as keyof typeof tierNames] ?? tier}.` : "Log in to unlock content for your membership tier."}>
        {!user && <div className="mt-8 flex gap-3"><Link href="/login?next=/exclusive" className={buttonClass("primary")}>Log in</Link><Link href="/membership" className={buttonClass("outline")}>Membership tiers</Link></div>}
      </PageHero>
      <Section>
        {index.length === 0 ? <EmptyState title="Nothing here yet" /> : (
          <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {index.map((c) => {
              const Icon = icons[c.kind];
              const open = user && unlockedIds.includes(c.id);
              const content = bodies[c.id];
              return (
                <li key={c.id} className="flex flex-col border border-steel p-6" data-testid="exclusive-item" data-locked={!open}>
                  <div className="flex items-center justify-between"><Icon className="h-6 w-6 text-red" aria-hidden /><span className="text-[0.65rem] uppercase tracking-[0.18em] text-smoke">{tierNames[c.requiredTier]}</span></div>
                  <h2 className="mt-5 text-xl font-semibold">{c.title}</h2>
                  <p className="mt-1 text-xs text-smoke">{formatDate(c.publishedAt)}</p>
                  <p className="mt-3 text-sm text-bone/70">{c.summary}</p>
                  <div className="mt-auto pt-6">
                    {open ? (
                      <>
                        {content?.body && <RichText text={content.body} className="prose-fx text-sm" />}
                        {content?.hasMedia && <a href={`/api/exclusive/${c.id}/media`} className={buttonClass("outline")}>Open {c.kind}</a>}
                        {!content && <p className="text-xs text-smoke">Unlocked.</p>}
                      </>
                    ) : (
                      <Link href={user ? "/membership" : "/login?next=/exclusive"} className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-bone/70 hover:text-bone"><Lock className="h-4 w-4" /> {user ? "Upgrade to unlock" : "Log in to unlock"}</Link>
                    )}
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
