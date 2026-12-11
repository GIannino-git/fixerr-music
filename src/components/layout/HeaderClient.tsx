"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { useReducedMotionSafe } from "@/components/ui/useReducedMotionSafe";
import { Menu, ShoppingBag, User, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/ui/Logo";
import { useDialog } from "@/components/ui/useDialog";
import { LanguageSelector } from "./LanguageSelector";
import { useCart } from "@/components/shop/CartProvider";
import { usePlayer } from "@/components/music/PlayerProvider";
import { cn } from "@/lib/utils";
import type { Locale } from "@/lib/i18n/config";

type Item = { href: string; label: string };

/** Separate component so only this link (not the whole header) re-renders on player time updates. */
function SkipToPlayer() {
  const hasPlayer = usePlayer().current !== null;
  if (!hasPlayer) return null;
  return <a href="#player" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-red focus:px-4 focus:py-2 focus:text-white">Skip to player</a>;
}

export function HeaderClient({ primary, secondary, locale, labels, accountHref, shopEnabled, logoSrc, bookHref }: { primary: Item[]; secondary: Item[]; locale: Locale; labels: { menu: string; close: string; account: string; cart: string; book: string; skip: string }; accountHref: string; shopEnabled: boolean; logoSrc: string | null; bookHref: string | null }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const reduce = useReducedMotionSafe();
  const cart = useCart();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  // Close the mobile menu on navigation (state adjusted during render, per React docs).
  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) { setMenuPath(pathname); setOpen(false); }
  const toggleRef = useRef<HTMLButtonElement>(null);
  // Focus trap, Escape, scroll lock and focus return to the toggle (shared primitive).
  const menuRef = useDialog<HTMLDivElement>({ open, onClose: () => setOpen(false), returnFocusRef: toggleRef });

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-red focus:px-4 focus:py-2 focus:text-white">{labels.skip}</a>
      {/* The player bar is last in DOM order (root layout); this lets keyboard users reach it directly. */}
      <SkipToPlayer />
      <header className={cn("fixed inset-x-0 top-0 z-50 transition-[background,border-color,backdrop-filter] duration-500", scrolled || open ? "border-b border-steel/60 bg-ink/85 backdrop-blur-xl" : "border-b border-transparent bg-gradient-to-b from-ink/70 to-transparent")}>
        <div className="mx-auto flex h-[72px] max-w-[1400px] items-center justify-between gap-6 px-5 md:px-10">
          <Link href="/" className="relative z-10 shrink-0 text-bone" aria-label="FIXERR MUSIC home">
            <Logo src={logoSrc} />
          </Link>
          <nav aria-label="Primary" className="hidden xl:block">
            <ul className="flex items-center gap-7">
              {primary.map((i) => (
                <li key={i.href}>
                  <Link href={i.href} aria-current={isActive(i.href) ? "page" : undefined} className={cn("relative text-[0.72rem] font-semibold uppercase tracking-[0.2em] transition-colors hover:text-bone", isActive(i.href) ? "text-bone" : "text-bone/65")}>
                    {i.label}
                    {isActive(i.href) && <span className="absolute -bottom-2 left-0 h-0.5 w-full bg-red" aria-hidden />}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex items-center gap-2 md:gap-4">
            {/* Utility cluster: language, account and cart grouped as one unit. */}
            <div className="flex items-center md:border-l md:border-steel/70 md:pl-3">
              <LanguageSelector current={locale} className="hidden h-11 items-center gap-1.5 px-2 text-xs text-bone/70 md:inline-flex" />
              <Link href={accountHref} className="grid h-11 w-11 place-items-center text-bone/80 hover:text-bone" aria-label={labels.account}><User className="h-5 w-5" /></Link>
              {shopEnabled && (
                <Link href="/cart" className="relative grid h-11 w-11 place-items-center text-bone/80 hover:text-bone" aria-label={`${labels.cart} (${cart.count})`}>
                  <ShoppingBag className="h-5 w-5" />
                  {cart.count > 0 && <span className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-red px-1 text-[0.6rem] font-bold text-white" data-testid="cart-count">{cart.count}</span>}
                </Link>
              )}
            </div>
            {bookHref && <Link href={bookHref} className="hidden min-h-11 items-center bg-red px-5 text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-white transition hover:bg-red-deep lg:inline-flex">{labels.book}</Link>}
            <button ref={toggleRef} type="button" onClick={() => setOpen(true)} className="grid h-11 w-11 place-items-center xl:hidden" aria-expanded={open} aria-controls="mobile-menu" aria-haspopup="dialog" aria-label={labels.menu}>
              <Menu className="h-6 w-6" aria-hidden />
            </button>
          </div>
        </div>
      </header>
      <AnimatePresence>
        {open && (
          <motion.div ref={menuRef} id="mobile-menu" role="dialog" aria-modal="true" aria-label={labels.menu} className="fixed inset-0 z-[60] overflow-y-auto overscroll-contain bg-ink xl:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.3 }}>
            {/* The dialog carries its own top bar so the close control is inside the focus trap. */}
            <div className="sticky top-0 z-10 border-b border-steel/60 bg-ink/95 backdrop-blur-xl">
              <div className="mx-auto flex h-[72px] max-w-[1400px] items-center justify-between gap-6 px-5 md:px-10">
                <Link href="/" className="shrink-0 text-bone" aria-label="FIXERR MUSIC home" onClick={() => setOpen(false)}>
                  <Logo src={logoSrc} />
                </Link>
                <button type="button" data-autofocus onClick={() => setOpen(false)} className="grid h-11 w-11 place-items-center" aria-label={labels.close}>
                  <X className="h-6 w-6" aria-hidden />
                </button>
              </div>
            </div>
            <nav aria-label="Mobile" className="px-6 pb-16 pt-8">
              <ul className="space-y-1">
                {primary.map((i, n) => (
                  <motion.li key={i.href} initial={reduce ? false : { opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: reduce ? 0 : 0.04 * n }}>
                    <Link href={i.href} aria-current={isActive(i.href) ? "page" : undefined} className={cn("display block py-1.5 text-5xl", isActive(i.href) ? "text-red" : "text-bone")}>{i.label}</Link>
                  </motion.li>
                ))}
              </ul>
              <ul className="mt-10 grid grid-cols-2 gap-x-3 border-t border-steel pt-6">
                {secondary.map((i) => (
                  <li key={i.href}><Link href={i.href} aria-current={isActive(i.href) ? "page" : undefined} className="tap w-full text-sm uppercase tracking-[0.15em] text-bone/70 hover:text-bone">{i.label}</Link></li>
                ))}
              </ul>
              <div className="mt-8 border-t border-steel pt-4"><LanguageSelector current={locale} className="inline-flex min-h-11 items-center gap-2 text-sm text-bone/70" /></div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
