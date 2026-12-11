"use client";

import { useActionState, type ReactNode } from "react";
import type { AdminState } from "@/app/admin/actions";

/**
 * Small form wrapper for admin server actions. Shows the action's real result:
 * success only when the server returned ok: true.
 */
export function ActionForm({ action, children, submitLabel, tone = "default", confirm }: {
  action: (prev: AdminState, formData: FormData) => Promise<AdminState>;
  children?: ReactNode;
  submitLabel: string;
  tone?: "default" | "danger";
  confirm?: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form
      action={formAction}
      onSubmit={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}
      className="space-y-3"
    >
      {children}
      <button type="submit" disabled={pending} className={tone === "danger" ? "border border-red px-4 py-2 text-sm text-red hover:bg-red hover:text-white disabled:opacity-50" : "bg-bone px-4 py-2 text-sm font-semibold text-ink hover:bg-white disabled:opacity-50"}>
        {pending ? "Working…" : submitLabel}
      </button>
      {state && <p role={state.ok ? "status" : "alert"} className={`break-words text-sm ${state.ok ? "text-emerald-300" : "text-[#ff8a8a]"}`}>{state.message}</p>}
    </form>
  );
}

export function StepUpNotice({ next }: { next: string }) {
  return (
    <p className="text-xs text-smoke">
      Sensitive changes need an authenticator code from the last 10 minutes.{" "}
      <a className="text-red underline" href={`/login/mfa?next=${encodeURIComponent(next)}`}>Confirm now</a>
    </p>
  );
}
