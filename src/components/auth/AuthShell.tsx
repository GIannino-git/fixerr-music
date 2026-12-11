import type { ReactNode } from "react";
import { isSupabaseConfigured } from "@/lib/env";

export function AuthShell({ title, intro, children, footer }: { title: string; intro?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="mx-auto grid min-h-[85vh] max-w-md content-center px-5 pb-20 pt-36">
      <h1 className="display text-6xl">{title}</h1>
      {intro && <p className="mt-3 text-bone/70">{intro}</p>}
      {!isSupabaseConfigured() && <p className="mt-6 border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm text-amber-100" role="note">Accounts are not active in this preview: Supabase authentication has not been configured yet.</p>}
      <div className="mt-8">{children}</div>
      {/* Links passed in the footer get a 44px-tall hit area without changing the page markup. */}
      {footer && <div className="mt-6 text-sm text-smoke [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center">{footer}</div>}
    </div>
  );
}
