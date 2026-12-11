import "server-only";

/**
 * Payment provider abstraction.
 *
 * IMPORTANT (Curaçao): Do not assume Stripe is available. Confirm the business
 * registration country and the providers the business can contract with
 * (e.g. local bank e-merchant acquiring, Sentoo, PayPal) before enabling live
 * payments. Live capture is additionally gated by the `livePayments` feature
 * flag, which management must approve.
 *
 * Available now:
 *  - "manual": bank transfer / pay at pickup. The order is created as
 *    `awaiting_payment`; staff mark it paid in Admin → Orders after the funds
 *    are verified. No card data ever touches this application.
 *
 * Adapter stubs (disabled until contracted + implemented against the
 * provider's official documentation): "sentoo", "paypal", "stripe".
 */
export type ProviderKey = "manual" | "sentoo" | "paypal" | "stripe";

export type PaymentInit =
  | { type: "instructions"; reference: string; instructions: string }
  | { type: "redirect"; url: string; reference: string };

export type OrderForPayment = { id: string; number: string; totalCents: number; currency: "USD" | "XCG"; email: string };

export interface PaymentProvider {
  key: ProviderKey;
  label: string;
  isConfigured(): boolean;
  createPayment(order: OrderForPayment): Promise<PaymentInit>;
}

const manual: PaymentProvider = {
  key: "manual",
  label: "Bank transfer / pay at pickup",
  isConfigured: () => true,
  async createPayment(order) {
    const bank = process.env.MANUAL_PAYMENT_INSTRUCTIONS || "[Bank transfer instructions — set MANUAL_PAYMENT_INSTRUCTIONS]";
    return {
      type: "instructions",
      reference: order.number,
      instructions: `${bank}\nPayment reference: ${order.number}\nYour order is reserved and will be processed after payment is verified by our team.`,
    };
  },
};

function notImplemented(key: ProviderKey, label: string): PaymentProvider {
  return {
    key,
    label,
    isConfigured: () => false,
    async createPayment() {
      throw new Error(`${label} is not implemented. Implement against the provider's official API after the merchant agreement is signed.`);
    },
  };
}

const providers: Record<ProviderKey, PaymentProvider> = {
  manual,
  sentoo: notImplemented("sentoo", "Sentoo"),
  paypal: notImplemented("paypal", "PayPal"),
  stripe: notImplemented("stripe", "Stripe"),
};

export function activeProvider(livePaymentsEnabled: boolean): PaymentProvider {
  const requested = (process.env.PAYMENT_PROVIDER as ProviderKey | undefined) ?? "manual";
  if (requested !== "manual" && livePaymentsEnabled && providers[requested]?.isConfigured()) return providers[requested];
  return manual;
}
