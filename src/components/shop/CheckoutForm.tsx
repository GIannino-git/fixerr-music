"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { useWatch } from "react-hook-form";
import { CheckCircle2 } from "lucide-react";
import { checkoutSchema } from "@/lib/validation/schemas";
import { placeOrder, type OrderResult } from "@/app/actions/checkout";
import { Checkbox, Field, FormStatus, Honeypot, SubmitButton, TextArea, useServerForm } from "@/components/forms/fields";
import { useCart } from "./CartProvider";
import { CurrencyToggle } from "./Price";
import type { ActionResult } from "@/lib/action-result";
import { buttonClass } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/Section";

type Shipping = { localPickup: boolean; pickupAddress: string; localDeliveryUsdCents: number; international: boolean; internationalUsdCents: number };

/** `notice` (e.g. the payment-method note) is only shown once the cart has items. */
export function CheckoutForm({ defaults, loggedIn, shipping, notice }: { defaults: { name: string; email: string }; loggedIn: boolean; shipping: Shipping; notice?: ReactNode }) {
  const cart = useCart();
  const [done, setDone] = useState<OrderResult | null>(null);
  const action = async (values: unknown): Promise<ActionResult> => {
    const res = await placeOrder(values);
    if (res.ok && res.data) { setDone(res.data); cart.clear(); }
    return res;
  };
  const { form, result, onSubmit } = useServerForm(checkoutSchema, action, {
    name: defaults.name, email: defaults.email, phone: "", fulfillment: shipping.localPickup ? "pickup" : "local_delivery", address: "", discountCode: "", currency: cart.currency, website: "", lines: [],
  } as never);
  const fulfillment = useWatch({ control: form.control, name: "fulfillment" as never }) as string;

  // Keep hidden fields in sync with cart + currency.
  useEffect(() => {
    form.setValue("lines" as never, cart.lines.map((l) => ({ kind: l.kind, id: l.id, licenseId: l.licenseId, quantity: l.quantity })) as never);
    form.setValue("currency" as never, cart.currency as never);
  }, [cart.lines, cart.currency, form]);

  if (done) {
    return (
      <div className="mx-auto max-w-2xl border border-steel bg-coal p-8" role="status">
        <CheckCircle2 className="h-10 w-10 text-emerald-400" />
        <h2 className="display mt-4 text-5xl">Order received</h2>
        <p className="mt-2 text-bone/70">Order number <strong className="text-bone" data-testid="order-number">{done.orderNumber}</strong> · Total {done.totalLabel}</p>
        {done.payment.type === "instructions" ? <pre className="mt-6 whitespace-pre-wrap border-l-2 border-red pl-4 font-sans text-sm text-bone/80">{done.payment.instructions}</pre> : <a href={done.payment.url} className={`${buttonClass("primary")} mt-6`}>Continue to payment</a>}
        <p className="mt-6 text-sm text-smoke">
          {/* HUM-06: only claim an email was sent when the provider accepted it. */}
          {done.emailSent ? "A confirmation email is on its way" : "We could not send a confirmation email, so please keep your order number"}
          {loggedIn ? ". The order is also visible in your account." : "."}
        </p>
      </div>
    );
  }
  if (!cart.ready) return <div className="h-40 animate-pulse bg-coal" role="status" aria-label="Loading checkout" />;
  if (cart.lines.length === 0) {
    return (
      <EmptyState as="h2" title="Your cart is empty" body="Add merch or a beat licence to your cart, then come back here to place the order.">
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/shop" className={buttonClass("primary")}>Shop merch</Link>
          <Link href="/beats" className={buttonClass("outline")}>Browse beats</Link>
        </div>
      </EmptyState>
    );
  }

  const needsShipping = cart.lines.some((l) => !l.display.digital);
  const hasDigital = cart.lines.some((l) => l.display.digital);

  return (
    <>
    {notice}
    <form onSubmit={onSubmit} noValidate className="relative grid gap-12 lg:grid-cols-[1fr_400px]" aria-label="Checkout">
      <Honeypot form={form} />
      <div className="space-y-6">
        {hasDigital && !loggedIn && <p className="border border-steel bg-coal p-4 text-sm">Digital downloads and beat licences are delivered to your account. <Link href="/login?next=/checkout" className="text-red underline">Log in</Link> or <Link href="/register" className="text-red underline">create an account</Link> first.</p>}
        <fieldset className="grid gap-5 md:grid-cols-2">
          <legend className="eyebrow mb-4">Contact</legend>
          <Field form={form} name="name" label="Full name" required autoComplete="name" />
          <Field form={form} name="email" label="Email" type="email" required autoComplete="email" />
          <Field form={form} name="phone" label="Phone / WhatsApp" type="tel" autoComplete="tel" />
        </fieldset>
        {needsShipping && (
          <fieldset>
            <legend className="eyebrow mb-4 pt-2">Delivery</legend>
            <div className="grid gap-3">
              {shipping.localPickup && <label className="flex cursor-pointer items-start gap-3 border border-steel p-4 has-[:checked]:border-red"><input type="radio" value="pickup" className="mt-1 accent-[#ff1f3d]" {...form.register("fulfillment" as never)} /><span><span className="font-semibold">Local pickup</span><span className="block text-sm text-smoke">{shipping.pickupAddress} · Free</span></span></label>}
              <label className="flex cursor-pointer items-start gap-3 border border-steel p-4 has-[:checked]:border-red"><input type="radio" value="local_delivery" className="mt-1 accent-[#ff1f3d]" {...form.register("fulfillment" as never)} /><span><span className="font-semibold">Local delivery</span><span className="block text-sm text-smoke">{shipping.localDeliveryUsdCents ? cart.price(shipping.localDeliveryUsdCents) : "Free / confirmed by our team"}</span></span></label>
              {shipping.international && <label className="flex cursor-pointer items-start gap-3 border border-steel p-4 has-[:checked]:border-red"><input type="radio" value="international" className="mt-1 accent-[#ff1f3d]" {...form.register("fulfillment" as never)} /><span><span className="font-semibold">International shipping</span><span className="block text-sm text-smoke">{cart.price(shipping.internationalUsdCents)}</span></span></label>}
            </div>
            {fulfillment !== "pickup" && <TextArea form={form} name="address" label="Delivery address" required rows={3} className="mt-5" />}
          </fieldset>
        )}
        <Field form={form} name="discountCode" label="Discount code" />
        <Checkbox form={form} name="acceptTerms">I accept the <Link href="/terms" className="underline" target="_blank">terms and conditions</Link>{hasDigital ? " and the applicable licence terms" : ""}.</Checkbox>
        {(form.formState.errors as Record<string, { message?: string }>).lines?.message && <p role="alert" className="text-sm text-[#ff8a8a]">{(form.formState.errors as Record<string, { message?: string }>).lines?.message}</p>}
        <FormStatus result={result} />
      </div>
      <aside className="h-fit border border-steel bg-coal p-6 lg:sticky lg:top-28">
        <div className="flex items-center justify-between"><p className="eyebrow">Order</p><CurrencyToggle /></div>
        <ul className="mt-5 space-y-3 text-sm">
          {cart.lines.map((l) => <li key={`${l.kind}${l.id}${l.licenseId}`} className="flex justify-between gap-3"><span>{l.quantity} × {l.display.name}{l.display.detail ? ` — ${l.display.detail}` : ""}</span><span className="tabular-nums">{cart.price(l.display.unitUsdCents * l.quantity)}</span></li>)}
        </ul>
        <div className="mt-5 flex justify-between border-t border-steel pt-4 font-semibold"><span>Subtotal</span><span className="tabular-nums">{cart.price(cart.subtotalUsdCents)}</span></div>
        <p className="mt-1 text-xs text-smoke">Shipping and discounts are calculated securely when you place the order.</p>
        <SubmitButton pending={form.formState.isSubmitting} className="mt-6 w-full">Place order</SubmitButton>
      </aside>
    </form>
    </>
  );
}
