import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "outline" | "ghost";
const base =
  "group relative inline-flex min-h-11 items-center justify-center gap-2 overflow-hidden px-6 py-3.5 text-[0.78rem] font-semibold uppercase tracking-[0.18em] transition-[color,background,border-color,transform] duration-300 ease-out-expo active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50";
const variants: Record<Variant, string> = {
  // bg-red resolves to the fill token (#c8102e, 5.88:1 with white); see globals.css.
  primary: "bg-red text-white hover:bg-red-deep",
  outline: "border border-bone/30 text-bone hover:border-bone hover:bg-bone hover:text-ink",
  ghost: "text-bone/80 hover:text-bone",
};

export function buttonClass(variant: Variant = "primary", className?: string) {
  return cn(base, variants[variant], className);
}

export function ButtonLink({ href, variant = "primary", className, children, external, ...rest }: { href: string; variant?: Variant; className?: string; children: ReactNode; external?: boolean } & Omit<ComponentProps<"a">, "href">) {
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={buttonClass(variant, className)} {...rest}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={buttonClass(variant, className)} {...rest}>
      {children}
    </Link>
  );
}

/** Defaults to type="button" so it never submits a form by accident; pass type="submit" explicitly. */
export function Button({ variant = "primary", className, type = "button", ...props }: ComponentProps<"button"> & { variant?: Variant }) {
  return <button type={type} className={buttonClass(variant, className)} {...props} />;
}
