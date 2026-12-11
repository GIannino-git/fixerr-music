"use client";

import { Check, Share2 } from "lucide-react";
import { useState } from "react";

export function ShareButton({ title, path, label = "Share" }: { title: string; path: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = new URL(path, location.origin).toString();
    if (navigator.share) {
      try { await navigator.share({ title, url }); return; } catch { /* cancelled */ }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard blocked */ }
  };
  return (
    <button type="button" onClick={share} className="inline-flex items-center gap-2 border border-steel px-4 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-bone/80 transition hover:border-bone hover:text-bone">
      {copied ? <Check className="h-4 w-4 text-red" /> : <Share2 className="h-4 w-4" />}
      <span aria-live="polite">{copied ? "Link copied" : label}</span>
    </button>
  );
}
