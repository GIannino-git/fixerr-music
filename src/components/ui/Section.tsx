import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function Section({ id, className, children, labelledBy }: { id?: string; className?: string; children: ReactNode; labelledBy?: string }) {
  return (
    <section id={id} aria-labelledby={labelledBy} className={cn("relative mx-auto w-full max-w-[1400px] px-5 py-20 md:px-10 md:py-28", className)}>
      {children}
    </section>
  );
}

export function SectionHeading({ eyebrow, title, id, href, linkLabel, className }: { eyebrow?: string; title: ReactNode; id?: string; href?: string; linkLabel?: string; className?: string }) {
  return (
    <div className={cn("mb-10 flex flex-wrap items-end justify-between gap-6 md:mb-14", className)}>
      <div>
        {eyebrow && <p className="eyebrow mb-3 flex items-center gap-3"><span className="h-px w-8 bg-red" aria-hidden />{eyebrow}</p>}
        <h2 id={id} className="display text-5xl md:text-7xl">{title}</h2>
      </div>
      {href && linkLabel && (
        <Link href={href} className="tap group gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-bone/70 hover:text-bone">
          {linkLabel}
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
        </Link>
      )}
    </div>
  );
}

export function PageHero({ eyebrow, title, intro, children }: { eyebrow?: string; title: ReactNode; intro?: ReactNode; children?: ReactNode }) {
  return (
    <header className="relative overflow-hidden border-b border-steel/60">
      <div aria-hidden className="pointer-events-none absolute -right-20 top-0 h-full w-1/2 bg-[radial-gradient(circle_at_70%_30%,rgba(255,31,61,0.16),transparent_60%)]" />
      <div className="relative mx-auto max-w-[1400px] px-5 pb-14 pt-36 md:px-10 md:pb-20 md:pt-44">
        {eyebrow && <p className="eyebrow mb-5 flex items-center gap-3"><span className="h-px w-8 bg-red" aria-hidden />{eyebrow}</p>}
        <h1 className="display break-words text-[clamp(2.75rem,11vw,9.5rem)] [overflow-wrap:anywhere]">{title}</h1>
        {intro && <div className="mt-6 max-w-2xl text-base leading-relaxed text-bone/70 md:text-lg">{intro}</div>}
        {children}
      </div>
    </header>
  );
}

export function PlaceholderTag({ label = "Placeholder" }: { label?: string }) {
  return (
    <span className="inline-flex shrink-0 items-center whitespace-nowrap border border-dashed border-amber-400/60 px-1.5 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-amber-300">
      {label}
    </span>
  );
}

export function EmptyState({ title, body, children, as: Tag = "p" }: { title: string; body?: string; children?: ReactNode; as?: "p" | "h2" }) {
  return (
    <div className="border border-dashed border-steel px-6 py-16 text-center">
      <Tag className="display text-3xl text-bone/90">{title}</Tag>
      {body && <p className="mx-auto mt-3 max-w-md text-sm text-smoke">{body}</p>}
      {children && <div className="mt-6">{children}</div>}
    </div>
  );
}
