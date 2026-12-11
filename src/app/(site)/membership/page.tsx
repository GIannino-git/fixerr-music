import type { Metadata } from "next";
import Link from "next/link";
import { Check, Crown } from "lucide-react";
import { PageHero, Section } from "@/components/ui/Section";
import { buttonClass } from "@/components/ui/Button";
import { Price } from "@/components/shop/Price";
import { requireFeature } from "@/lib/features";
import { getMembershipTiers } from "@/lib/content/repo";
import { getCurrentUser } from "@/lib/auth";
import { tierRank } from "@/lib/membership";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Fan Club", description: "Join the FIXERR fan club: free, VIP and All Access tiers.", alternates: { canonical: "/membership" } };

export default async function MembershipPage() {
  const s = await requireFeature("membership");
  const [tiers, user] = await Promise.all([getMembershipTiers(), getCurrentUser()]);
  return (
    <>
      <PageHero eyebrow="Fan club" title={<>Join the <span className="text-red">movement</span></>} intro="Get closer to the music: announcements, early previews, behind-the-scenes and member-only drops." />
      <Section>
        <ul className="grid gap-5 lg:grid-cols-3">
          {tiers.map((t) => {
            const paid = t.id !== "free";
            const available = !paid || (s.features.paidMembership && t.approved && t.priceUsdCents > 0);
            const current = user && tierRank[user.tier] === tierRank[t.id];
            return (
              <li key={t.id} className={cn("relative flex flex-col border p-8", t.id === "vip" ? "border-red bg-coal" : "border-steel")}>
                {t.id === "all_access" && <Crown className="absolute right-6 top-6 h-6 w-6 text-amber" aria-hidden />}
                <p className="eyebrow">{paid ? "Paid tier" : "Free"}</p>
                <h2 className="display mt-3 text-5xl">{t.name}</h2>
                <p className="mt-4 text-2xl font-semibold">
                  {!paid ? "Free" : available ? <><Price usdCents={t.priceUsdCents} /><span className="text-sm font-normal text-smoke"> / {t.interval}</span></> : <span className="text-base text-smoke">Pricing to be announced</span>}
                </p>
                <ul className="mt-6 flex-1 space-y-3 text-sm">
                  {t.benefits.map((b) => <li key={b} className="flex gap-3"><Check className="h-4 w-4 shrink-0 text-red" aria-hidden />{b}</li>)}
                </ul>
                <div className="mt-8">
                  {current ? <p className="text-sm font-semibold text-emerald-300">Your current tier</p>
                    : !paid ? <Link href={user ? "/account" : "/register"} className={`${buttonClass("primary")} w-full`}>{user ? "Go to account" : "Join free"}</Link>
                    : available ? <Link href={user ? `/account?subscribe=${t.id}` : `/register?next=/membership`} className={`${buttonClass("primary")} w-full`}>Become {t.name}</Link>
                    : <span className={`${buttonClass("outline")} w-full cursor-default opacity-60`} aria-disabled="true">Coming soon</span>}
                </div>
              </li>
            );
          })}
        </ul>
        {!s.features.paidMembership && <p className="mt-8 text-sm text-smoke">Paid tiers will open once benefits and pricing are finalised. Join free now to be notified first.</p>}
        <p className="mt-3 text-xs text-smoke">Paid memberships renew automatically and can be cancelled at any time from your account; access continues until the end of the paid period. See the <Link href="/terms" className="underline">terms</Link>.</p>
      </Section>
    </>
  );
}
