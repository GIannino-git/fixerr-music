import type { Metadata } from "next";
import { PageHero, Section } from "@/components/ui/Section";
import { CartView } from "@/components/shop/CartView";

export const metadata: Metadata = { title: "Cart", description: "Review the items in your FIXERR MUSIC cart, change quantities and see prices in USD or XCG before you continue to checkout.", robots: { index: false } };

export default function CartPage() {
  return (
    <>
      <PageHero eyebrow="Your bag" title="Cart" />
      <Section><CartView /></Section>
    </>
  );
}
