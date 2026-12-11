"use client";

import Link from "next/link";
import { useActionState } from "react";
import { acceptInvitation } from "@/app/actions/invitations";

export function AcceptInvitation({ token }: { token: string }) {
  const [state, action, pending] = useActionState(acceptInvitation, null);
  if (state?.ok) {
    return (
      <div role="status" className="space-y-4">
        <p className="text-emerald-300">{state.message}</p>
        <Link href="/admin" className="inline-block bg-bone px-4 py-2 font-semibold text-ink">Open admin portal</Link>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <button type="submit" disabled={pending} className="bg-bone px-4 py-2 font-semibold text-ink disabled:opacity-50">{pending ? "Accepting…" : "Accept invitation"}</button>
      {state && !state.ok && <p role="alert" className="text-sm text-[#ff8a8a]">{state.message}</p>}
    </form>
  );
}
