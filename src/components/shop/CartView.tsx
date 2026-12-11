"use client";

import Link from "next/link";
import { Minus, Plus, Trash2 } from "lucide-react";
import { useCart, lineKey } from "./CartProvider";
import { CurrencyToggle } from "./Price";
import { buttonClass } from "@/components/ui/Button";

export function CartView() {
  const cart = useCart();
  if (!cart.ready) return <div className="h-40 animate-pulse bg-coal" aria-label="Loading cart" />;
  if (cart.lines.length === 0) {
    return (
      <div className="border border-dashed border-steel px-6 py-16 text-center">
        <p className="display text-4xl">Your cart is empty</p>
        <div className="mt-6 flex justify-center gap-3"><Link href="/shop" className={buttonClass("primary")}>Shop merch</Link><Link href="/beats" className={buttonClass("outline")}>Browse beats</Link></div>
      </div>
    );
  }
  return (
    <div className="grid gap-12 lg:grid-cols-[1fr_380px]">
      <ul className="divide-y divide-steel/70 border-y border-steel/70" aria-label="Cart items">
        {cart.lines.map((l) => {
          const k = lineKey(l);
          return (
            <li key={k} className="flex flex-wrap items-center gap-4 py-5" data-testid="cart-line">
              <div className="min-w-0 flex-1">
                <Link href={l.display.href} className="font-semibold hover:text-red">{l.display.name}</Link>
                {l.display.detail && <p className="text-sm text-smoke">{l.display.detail}</p>}
                <p className="text-sm text-bone/70">{cart.price(l.display.unitUsdCents)}</p>
              </div>
              {!l.display.digital ? (
                <div className="flex items-center border border-steel">
                  <button type="button" aria-label={`Decrease quantity of ${l.display.name}`} onClick={() => cart.update(k, l.quantity - 1)} className="grid h-10 w-10 place-items-center"><Minus className="h-4 w-4" /></button>
                  <span className="w-8 text-center tabular-nums">{l.quantity}</span>
                  <button type="button" aria-label={`Increase quantity of ${l.display.name}`} onClick={() => cart.update(k, l.quantity + 1)} className="grid h-10 w-10 place-items-center"><Plus className="h-4 w-4" /></button>
                </div>
              ) : <span className="text-xs uppercase tracking-wider text-smoke">Digital</span>}
              <p className="w-28 text-right font-semibold tabular-nums">{cart.price(l.display.unitUsdCents * l.quantity)}</p>
              <button type="button" onClick={() => cart.remove(k)} aria-label={`Remove ${l.display.name}`} className="grid h-10 w-10 place-items-center text-smoke hover:text-red"><Trash2 className="h-4 w-4" /></button>
            </li>
          );
        })}
      </ul>
      <aside className="h-fit border border-steel bg-coal p-6">
        <div className="flex items-center justify-between"><p className="eyebrow">Summary</p><CurrencyToggle /></div>
        <dl className="mt-6 space-y-2 text-sm">
          <div className="flex justify-between"><dt className="text-bone/70">Subtotal</dt><dd className="font-semibold tabular-nums" data-testid="cart-subtotal">{cart.price(cart.subtotalUsdCents)}</dd></div>
          <div className="flex justify-between text-smoke"><dt>Shipping & discounts</dt><dd>At checkout</dd></div>
        </dl>
        <Link href="/checkout" className={`${buttonClass("primary")} mt-6 w-full`}>Checkout</Link>
        <p className="mt-3 text-xs text-smoke">Prices are confirmed on the server at checkout.</p>
      </aside>
    </div>
  );
}
