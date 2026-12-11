import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { ArrowLeft, Store, Truck } from "lucide-react";
import { getProduct } from "@/lib/content/repo";
import { requireFeature } from "@/lib/features";
import { AddToCart } from "@/components/shop/AddToCart";
import { CurrencyToggle } from "@/components/shop/Price";
import { Cover } from "@/components/ui/Cover";
import { PlaceholderTag } from "@/components/ui/Section";
import { jsonLd } from "@/lib/security/sanitize";
import { siteUrl } from "@/config/site";
import { getSiteSettings } from "@/lib/settings";
import { breadcrumbJsonLd, metaDescription, shareMetadata } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [p, s] = await Promise.all([getProduct((await params).slug), getSiteSettings()]);
  if (!p) return { title: "Product not found" };
  const description = metaDescription(p.description);
  return {
    title: p.name,
    description,
    ...shareMetadata({ path: `/shop/${p.slug}`, title: p.name, description, siteName: s.brandName, image: p.images[0], imageAlt: p.name }),
  };
}

export default async function ProductPage({ params }: Props) {
  const s = await requireFeature("shop");
  const p = await getProduct((await params).slug);
  if (!p) notFound();
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const inStock = p.digital || p.variants.some((v) => v.stock > 0);
  const ld = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.description,
    image: p.images,
    sku: p.variants[0]?.sku,
    brand: { "@type": "Brand", name: s.brandName },
    offers: { "@type": "Offer", url: `${siteUrl}/shop/${p.slug}`, priceCurrency: "USD", price: (p.priceUsdCents / 100).toFixed(2), availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" },
  };
  return (
    <article className="mx-auto max-w-[1400px] px-5 pb-24 pt-32 md:px-10 md:pt-40">
      <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
      <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbJsonLd([{ name: "Shop", path: "/shop" }, { name: p.name, path: `/shop/${p.slug}` }])) }} />
      <Link href="/shop" className="mb-10 inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-smoke hover:text-bone"><ArrowLeft className="h-4 w-4" /> Shop</Link>
      <div className="grid gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-20">
        <div className="grid gap-3">
          {p.images.length ? p.images.map((src, i) => <div key={src} className="relative aspect-[4/5] overflow-hidden bg-coal"><Image src={src} alt={`${p.name} image ${i + 1}`} fill priority={i === 0} sizes="(max-width: 1024px) 100vw, 55vw" className="object-cover" /></div>) : <Cover title={p.name} priority />}
        </div>
        <div className="lg:sticky lg:top-28 lg:self-start">
          <div className="flex items-center justify-between gap-4"><p className="eyebrow">{p.limitedEdition ? "Limited edition" : p.digital ? "Digital" : "Merch"}</p><CurrencyToggle /></div>
          <h1 className="display mt-4 text-6xl md:text-7xl">{p.name}</h1>
          {p.isPlaceholder && <div className="mt-3"><PlaceholderTag label="Sample product" /></div>}
          <p className="mt-6 leading-relaxed text-bone/75">{p.description}</p>
          <div className="mt-8"><AddToCart product={p} /></div>
          <ul className="mt-10 space-y-3 border-t border-steel pt-6 text-sm text-bone/70">
            {p.digital ? <li>Delivered as a secure, time-limited download in your account after payment is confirmed.</li> : (
              <>
                {s.shipping.localPickup && <li className="flex gap-3"><Store className="h-5 w-5 shrink-0 text-red" /> Local pickup available.</li>}
                <li className="flex gap-3"><Truck className="h-5 w-5 shrink-0 text-red" /> {s.shipping.shipsInternationally ? "Local delivery and international shipping available." : "Local delivery available. International shipping on request."}</li>
              </>
            )}
          </ul>
        </div>
      </div>
    </article>
  );
}
