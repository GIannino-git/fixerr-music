"use client";

import { Check, Minus, Plus, ShoppingBag } from "lucide-react";
import { useState } from "react";
import type { Product } from "@/lib/content/types";
import { useCart } from "./CartProvider";
import { cn } from "@/lib/utils";

export function AddToCart({ product }: { product: Product }) {
  const cart = useCart();
  const firstAvailable = product.variants.find((v) => product.digital || v.stock > 0);
  const [variantId, setVariantId] = useState(firstAvailable?.id ?? "");
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const variant = product.variants.find((v) => v.id === variantId);
  const max = product.digital ? 1 : Math.min(20, variant?.stock ?? 0);
  const unit = variant?.priceUsdCents ?? product.priceUsdCents;

  return (
    <div className="space-y-6">
      <p className="text-3xl font-semibold">{cart.price(unit)}</p>
      {product.variants.length > 1 && (
        <fieldset>
          <legend className="eyebrow mb-3">{product.category === "digital" ? "Format" : "Size"}</legend>
          <div className="flex flex-wrap gap-2">
            {product.variants.map((v) => {
              const out = !product.digital && v.stock <= 0;
              return (
                <label key={v.id} className={cn("inline-flex min-h-11 cursor-pointer items-center gap-2 border px-4 text-sm transition has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-red", variantId === v.id ? "border-bone bg-bone text-ink" : "border-steel hover:border-bone", out && "cursor-not-allowed border-dashed text-smoke hover:border-steel")}>
                  <input type="radio" name="variant" value={v.id} checked={variantId === v.id} disabled={out} onChange={() => { setVariantId(v.id); setQty(1); }} className="sr-only" />
                  <span className={cn(out && "line-through")}>{v.name}</span>
                  {/* Sold-out state is stated in text, not only by strikethrough. */}
                  {out && <span className="text-[0.65rem] font-semibold uppercase tracking-[0.12em]">Sold out</span>}
                </label>
              );
            })}
          </div>
        </fieldset>
      )}
      {!product.digital && variant && variant.stock > 0 && variant.stock <= 5 && <p className="text-sm text-amber-300">Only {variant.stock} left</p>}
      <div className="flex flex-wrap items-center gap-3">
        {!product.digital && (
          <div className="flex items-center border border-steel">
            <button type="button" aria-label="Decrease quantity" onClick={() => setQty((q) => Math.max(1, q - 1))} className="grid h-12 w-12 place-items-center hover:text-red"><Minus className="h-4 w-4" /></button>
            <span className="w-10 text-center tabular-nums" aria-live="polite" aria-label={`Quantity ${qty}`}>{qty}</span>
            <button type="button" aria-label="Increase quantity" onClick={() => setQty((q) => Math.min(max, q + 1))} className="grid h-12 w-12 place-items-center hover:text-red"><Plus className="h-4 w-4" /></button>
          </div>
        )}
        <button
          type="button"
          disabled={!variant || max <= 0}
          onClick={() => {
            if (!variant) return;
            cart.add({ kind: "product", id: variant.id, quantity: qty, display: { name: product.name, detail: product.variants.length > 1 ? variant.name : undefined, unitUsdCents: unit, href: `/shop/${product.slug}`, digital: product.digital } });
            setAdded(true); setTimeout(() => setAdded(false), 1800);
          }}
          className={cn("inline-flex flex-1 items-center justify-center gap-2 px-8 py-4 text-[0.78rem] font-semibold uppercase tracking-[0.18em] text-white transition disabled:opacity-40", added ? "bg-emerald-700" : "bg-red hover:bg-red-deep")}
        >
          {added ? <Check className="h-4 w-4" /> : <ShoppingBag className="h-4 w-4" />}
          {!variant || max <= 0 ? "Out of stock" : added ? "Added to cart" : "Add to cart"}
        </button>
      </div>
    </div>
  );
}
