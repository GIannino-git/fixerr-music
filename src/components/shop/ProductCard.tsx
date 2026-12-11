import Link from "next/link";
import Image from "next/image";
import type { Product } from "@/lib/content/types";
import { Price } from "./Price";
import { PlaceholderTag } from "@/components/ui/Section";
import { Cover } from "@/components/ui/Cover";

export function ProductCard({ product }: { product: Product }) {
  const soldOut = !product.digital && product.variants.every((v) => v.stock <= 0);
  return (
    <article className="group relative">
      <Link href={`/shop/${product.slug}`} className="block">
        <div className="relative aspect-[4/5] overflow-hidden bg-coal">
          {product.images[0] ? (
            <Image src={product.images[0]} alt={product.name} fill sizes="(max-width: 768px) 50vw, 25vw" className="object-cover transition duration-700 group-hover:scale-105" />
          ) : (
            <Cover title={product.name} className="absolute inset-0 h-full w-full transition duration-700 group-hover:scale-105" />
          )}
          <div className="absolute left-3 top-3 flex flex-wrap gap-2">
            {product.limitedEdition && <span className="bg-red px-2 py-1 text-[0.6rem] font-bold uppercase tracking-[0.18em] text-white">Limited</span>}
            {soldOut && <span className="bg-ink/80 px-2 py-1 text-[0.6rem] font-bold uppercase tracking-[0.18em]">Sold out</span>}
          </div>
        </div>
        <div className="mt-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-semibold [overflow-wrap:anywhere]">{product.name}</h3>
            <Price usdCents={product.priceUsdCents} className="text-sm text-bone/70" />
          </div>
          {product.isPlaceholder && <PlaceholderTag label="Sample" />}
        </div>
      </Link>
    </article>
  );
}
