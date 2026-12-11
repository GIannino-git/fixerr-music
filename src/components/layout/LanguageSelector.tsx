"use client";

import { Globe } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLocale } from "@/lib/i18n/actions";
import { localeNames, locales, localeReviewed, type Locale } from "@/lib/i18n/config";

export function LanguageSelector({ current, className }: { current: Locale; className?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <label className={className ?? "inline-flex items-center gap-1.5 text-xs text-bone/70"}>
      <Globe className="h-4 w-4" aria-hidden />
      <span className="sr-only">Language</span>
      <select
        value={current}
        disabled={pending}
        onChange={(e) => start(async () => { await setLocale(e.target.value); router.refresh(); })}
        className="min-h-11 cursor-pointer appearance-none bg-transparent pr-1 uppercase tracking-wider text-bone/80 hover:text-bone"
        data-testid="language-select"
      >
        {locales.map((l) => (
          <option key={l} value={l} className="bg-coal text-bone">
            {localeNames[l]}{localeReviewed[l] ? "" : " (draft)"}
          </option>
        ))}
      </select>
    </label>
  );
}
