import type { Metadata } from "next";
import Link from "next/link";
import { PageHero, Section, EmptyState } from "@/components/ui/Section";
import { ProductCard } from "@/components/shop/ProductCard";
import { CurrencyToggle } from "@/components/shop/Price";
import { requireFeature } from "@/lib/features";
import { getProducts } from "@/lib/content/repo";
import type { Product } from "@/lib/content/types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Shop", description: "Official FIXERR MUSIC merchandise and digital products.", alternates: { canonical: "/shop" } };

const cats: { key: "all" | Product["category"]; label: string }[] = [
  { key: "all", label: "All" }, { key: "tshirt", label: "T-shirts" }, { key: "hoodie", label: "Hoodies" }, { key: "cap", label: "Caps" }, { key: "accessory", label: "Accessories" }, { key: "limited", label: "Limited" }, { key: "digital", label: "Digital" },
];

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const s = await requireFeature("shop");
  const products = await getProducts();
  const c = (await searchParams).c ?? "all";
  const shown = c === "all" ? products : c === "limited" ? products.filter((p) => p.limitedEdition) : products.filter((p) => p.category === c);
  const available = cats.filter((k) => k.key === "all" || (k.key === "limited" ? products.some((p) => p.limitedEdition) : products.some((p) => p.category === k.key)));
  return (
    <>
      <PageHero eyebrow="Official store" title="Shop" intro={`Apparel, accessories and digital releases. ${s.shipping.localPickup ? "Local pickup available. " : ""}Prices in USD or XCG.`}>
        <div className="mt-8"><CurrencyToggle /></div>
      </PageHero>
      <Section>
        <nav aria-label="Product categories" className="mb-10 flex flex-wrap gap-2">
          {available.map((k) => (
            <Link key={k.key} href={k.key === "all" ? "/shop" : `/shop?c=${k.key}`} aria-current={c === k.key ? "page" : undefined} className={cn("border px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em]", c === k.key ? "border-red bg-red text-white" : "border-steel text-bone/70 hover:border-bone")}>{k.label}</Link>
          ))}
        </nav>
        {shown.length ? <div className="grid grid-cols-2 gap-x-5 gap-y-12 lg:grid-cols-4">{shown.map((p) => <ProductCard key={p.id} product={p} />)}</div> : <EmptyState title="Nothing here yet" />}
      </Section>
    </>
  );
}
