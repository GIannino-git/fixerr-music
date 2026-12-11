"use client";
import { useCart } from "./CartProvider";

/** Renders a USD-cent price in the visitor's chosen currency (USD / XCG). */
export function Price({ usdCents, className }: { usdCents: number; className?: string }) {
  const { price } = useCart();
  return <span className={className}>{price(usdCents)}</span>;
}

export function CurrencyToggle() {
  const { currency, setCurrency } = useCart();
  return (
    <div className="inline-flex border border-steel text-xs font-semibold" role="group" aria-label="Currency">
      {(["USD", "XCG"] as const).map((c) => (
        <button key={c} type="button" onClick={() => setCurrency(c)} aria-pressed={currency === c} className={`px-3 py-1.5 tracking-wider ${currency === c ? "bg-bone text-ink" : "text-bone/70 hover:text-bone"}`}>{c}</button>
      ))}
    </div>
  );
}
