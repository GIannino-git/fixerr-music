"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Currency } from "@/lib/pricing";
import { formatPrice } from "@/lib/pricing";

export type CartLine = {
  kind: "product" | "beat";
  /** variant id for products, beat id for beats */
  id: string;
  licenseId?: string;
  quantity: number;
  /** Display-only snapshot. The server re-prices every line at checkout. */
  display: { name: string; detail?: string; unitUsdCents: number; href: string; digital: boolean };
};

type CartApi = {
  lines: CartLine[];
  count: number;
  subtotalUsdCents: number;
  currency: Currency;
  xcgPerUsd: number;
  ready: boolean;
  setCurrency: (c: Currency) => void;
  add: (line: CartLine) => void;
  update: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  price: (usdCents: number) => string;
};

export const lineKey = (l: Pick<CartLine, "kind" | "id" | "licenseId">) => `${l.kind}:${l.id}:${l.licenseId ?? ""}`;

const CartContext = createContext<CartApi | null>(null);
export function useCart() {
  const c = useContext(CartContext);
  if (!c) throw new Error("useCart must be used inside <CartProvider>");
  return c;
}

const STORAGE = "fx_cart_v1";

export function CartProvider({ children, xcgPerUsd, defaultCurrency }: { children: ReactNode; xcgPerUsd: number; defaultCurrency: Currency }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [currency, setCurrencyState] = useState<Currency>(defaultCurrency);
  const [ready, setReady] = useState(false);

  // Restore the saved cart after hydration. The server always renders an empty cart, so this
  // must run after mount; reading it during render would cause a hydration mismatch.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE);
      if (raw) {
        const parsed = JSON.parse(raw) as CartLine[];
        // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore from localStorage after hydration
        if (Array.isArray(parsed)) setLines(parsed.filter((l) => l && typeof l.id === "string" && Number.isInteger(l.quantity)).slice(0, 50));
      }
      const c = localStorage.getItem("fx_currency");
       
      if (c === "USD" || c === "XCG") setCurrencyState(c);
    } catch { /* corrupted storage — start empty */ }
     
    setReady(true);
  }, []);

  useEffect(() => { if (ready) localStorage.setItem(STORAGE, JSON.stringify(lines)); }, [lines, ready]);

  const add = useCallback((line: CartLine) => {
    setLines((ls) => {
      const k = lineKey(line);
      const existing = ls.find((l) => lineKey(l) === k);
      if (existing) {
        if (line.display.digital) return ls; // digital items / licences: one per cart
        return ls.map((l) => (lineKey(l) === k ? { ...l, quantity: Math.min(20, l.quantity + line.quantity) } : l));
      }
      return [...ls, line];
    });
  }, []);

  const api = useMemo<CartApi>(() => ({
    lines,
    ready,
    count: lines.reduce((s, l) => s + l.quantity, 0),
    subtotalUsdCents: lines.reduce((s, l) => s + l.display.unitUsdCents * l.quantity, 0),
    currency,
    xcgPerUsd,
    setCurrency: (c) => { setCurrencyState(c); localStorage.setItem("fx_currency", c); },
    add,
    update: (key, q) => setLines((ls) => ls.map((l) => (lineKey(l) === key ? { ...l, quantity: Math.max(1, Math.min(20, q)) } : l))),
    remove: (key) => setLines((ls) => ls.filter((l) => lineKey(l) !== key)),
    clear: () => setLines([]),
    price: (c) => formatPrice(c, currency, xcgPerUsd),
  }), [lines, ready, currency, xcgPerUsd, add]);

  return <CartContext value={api}>{children}</CartContext>;
}
