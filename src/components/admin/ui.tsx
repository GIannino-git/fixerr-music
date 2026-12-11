import type { ReactNode } from "react";

export function AdminHeader({ title, intro, actions }: { title: string; intro?: string; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-steel pb-6">
      <div><h1 className="display text-4xl md:text-5xl">{title}</h1>{intro && <p className="mt-2 max-w-2xl text-sm text-smoke">{intro}</p>}</div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="border border-steel bg-coal p-5">
      <p className="eyebrow text-[0.6rem]">{label}</p>
      <p className="mt-2 text-3xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-smoke">{hint}</p>}
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn" | "ok"; children: ReactNode }) {
  const c = tone === "warn" ? "border-amber-400/40 bg-amber-400/10 text-amber-100" : tone === "ok" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-100" : "border-steel bg-coal text-bone/80";
  return <div role="note" className={`mb-6 border px-4 py-3 text-sm ${c}`}>{children}</div>;
}
