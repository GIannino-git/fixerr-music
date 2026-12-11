import type { Metadata } from "next";
import { PageHero, Section } from "@/components/ui/Section";
import { CheckoutForm } from "@/components/shop/CheckoutForm";
import { getSiteSettings } from "@/lib/settings";
import { getCurrentUser } from "@/lib/auth";
import { activeProvider } from "@/lib/payments";

export const metadata: Metadata = { title: "Checkout", description: "Enter your contact and delivery details to place a FIXERR MUSIC order. Payment instructions are shown once the order is placed.", robots: { index: false } };

export default async function CheckoutPage() {
  const [s, user] = await Promise.all([getSiteSettings(), getCurrentUser()]);
  const provider = activeProvider(s.features.livePayments);
  return (
    <>
      <PageHero eyebrow="Secure checkout" title="Checkout" />
      <Section>
        <CheckoutForm
          notice={!s.features.livePayments ? (
            <p className="mb-8 border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm text-amber-100" role="note">
              Online card payments are not active. Orders are reserved and paid by <strong>{provider.label.toLowerCase()}</strong>; you&apos;ll receive instructions after placing the order.
            </p>
          ) : undefined}
          defaults={{ name: user?.displayName ?? "", email: user?.email ?? "" }}
          loggedIn={Boolean(user)}
          shipping={{ localPickup: s.shipping.localPickup, pickupAddress: s.shipping.localPickupAddress, localDeliveryUsdCents: Math.round(s.shipping.localDeliveryUsd * 100), international: s.shipping.shipsInternationally, internationalUsdCents: Math.round(s.shipping.internationalShippingUsd * 100) }}
        />
      </Section>
    </>
  );
}
