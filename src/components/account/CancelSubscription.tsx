"use client";

import { useState, useTransition } from "react";
import { cancelSubscription } from "@/app/actions/account";

export function CancelSubscription({ id }: { id: string }) {
  const [confirming, setConfirming] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (msg) return <p role="status" className="text-sm text-bone/80">{msg}</p>;
  if (!confirming) return <button type="button" onClick={() => setConfirming(true)} className="text-sm text-smoke underline hover:text-bone">Cancel membership</button>;
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <span>Stop automatic renewal?</span>
      <button type="button" disabled={pending} onClick={() => start(async () => setMsg((await cancelSubscription(id)).message))} className="bg-red px-4 py-2 text-xs font-semibold uppercase text-white">Yes, cancel</button>
      <button type="button" onClick={() => setConfirming(false)} className="border border-steel px-4 py-2 text-xs uppercase">Keep</button>
    </div>
  );
}
