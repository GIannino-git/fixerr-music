"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { CONSENT_COOKIE } from "@/lib/analytics-client";

const noopSubscribe = () => () => {};
const readHasChoice = () => document.cookie.split("; ").some((c) => c.startsWith(`${CONSENT_COOKIE}=`));

export function ConsentBanner({ labels }: { labels: { title: string; body: string; accept: string; decline: string; privacy: string } }) {
  const hasChoice = useSyncExternalStore(noopSubscribe, readHasChoice, () => true);
  const [dismissed, setDismissed] = useState(false);
  if (hasChoice || dismissed) return null;
  const choose = (value: "analytics" | "essential") => {
    const secure = location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${CONSENT_COOKIE}=${value}; Path=/; Max-Age=${60 * 60 * 24 * 180}; SameSite=Lax${secure}`;
    setDismissed(true);
  };
  return (
    <div role="dialog" aria-live="polite" aria-label={labels.title} className="fixed bottom-[calc(var(--player-h)+1rem)] left-4 right-4 z-[55] max-w-md border border-steel bg-coal/95 p-5 shadow-2xl backdrop-blur md:left-6 md:right-auto">
      <p className="text-sm font-semibold">{labels.title}</p>
      <p className="mt-2 text-xs leading-relaxed text-bone/70">
        {labels.body}{" "}
        <Link href="/privacy" className="tap-sm underline hover:text-bone">{labels.privacy}</Link>
      </p>
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={() => choose("analytics")} className="min-h-11 bg-bone px-4 py-2 text-xs font-semibold uppercase tracking-wider text-ink hover:bg-white">{labels.accept}</button>
        <button type="button" onClick={() => choose("essential")} className="min-h-11 border border-steel px-4 py-2 text-xs font-semibold uppercase tracking-wider hover:border-bone">{labels.decline}</button>
      </div>
    </div>
  );
}
