# Provider research: payments, email, hosting, monitoring, social login

Date: 11 December 2026. Method: live web search (official pages where possible). Direct page loads were blocked by the session network, so claims rest on search excerpts of the cited pages. Labels: **VERIFIED** (official page excerpt), **VENDOR CLAIM**, **UNKNOWN**, **INTERNAL RECORD** (Hucor records). Re-check every price and eligibility claim in writing before any money changes hands.

## Currency

- VERIFIED: the Caribbean guilder (XCG) replaced the ANG on 31 March 2025. [Central Bank FAQ](https://exch.centralbank.cw/functions/banknotes-coins/caribbean-guilder/frequently-asked-questions)
- UNKNOWN: whether the peg is still 1.79 XCG per USD on a central bank page. The site keeps the rate as an admin setting (`currency.xcgPerUsd`).

## 1. Online payments for a Curaçao business

| Provider | Curaçao business eligible | Notes | Fees | Source |
|---|---|---|---|---|
| Stripe | **No** (VERIFIED) | Curaçao is listed as not supported; Stripe Managed Payments is not available there either | n/a | [Stripe support](https://support.stripe.com/questions/stripe-availability-for-outlying-territories-of-supported-countries) |
| PayPal | UNKNOWN | No Curaçao seller page found. A 2021 local article says receiving was not available | UNKNOWN | [PayPal onboarding docs](https://developer.paypal.com/docs/platforms/seller-onboarding/) |
| Adyen | UNKNOWN | Minimum invoice applies; full KYB | Interchange++ plus a fee | [Adyen pricing](https://www.adyen.com/pricing) |
| **Sentoo** | **Yes** (VENDOR CLAIM) | Local bank-to-bank payments (MCB, Banco di Caribe and others); hosted checkout, payment links, QR codes, Shopify and WooCommerce plugins. Status URL callback exists; **signature scheme not documented** | 1%, capped at $1.50; +0.75% for e-commerce (VENDOR CLAIM; pricing pages are dated) | [sentoo.io/pricing](https://sentoo.io/pricing), [docs](https://docs.sentoo.io/ud/transactions) |
| MCB e-commerce | Yes (VERIFIED) | Card acquiring through First Data; needs a third-party gateway (Sentoo or CX Pay) | Not published | [MCB e-commerce](https://www.mcb-bank.com/business/products/e-commerce) |
| Banco di Caribe | Yes, through Sentoo (VERIFIED, 2022) | | Not published | [Curaçao Chronicle](https://www.curacaochronicle.com/post/local/banco-di-caribe-partners-with-sentoo-to-offer-direct-debit-online-payments) |
| CX Pay | Curaçao gateway (press) | Built on Cybersource | UNKNOWN | [Curaçao Chronicle](https://www.curacaochronicle.com/post/local/cx-pay-bv-partners-with-cybersource-for-growth) |
| Paddle (merchant of record) | UNKNOWN for sellers | Digital goods only (no merch or bookings); the seller list names the defunct "Netherlands Antilles" | 5% + $0.50 | [Paddle countries](https://developer.paddle.com/concepts/sell/supported-countries-locales) |
| Lemon Squeezy | **Do not use** (VERIFIED) | Sign-ups closed 16 Nov 2026; processing ends 31 Mar 2027 | n/a | [Lemon Squeezy FAQ](https://docs.lemonsqueezy.com/migration/faq) |
| 2Checkout / Verifone | UNKNOWN | | 3.5% + $0.35, +2% cross-border | [2Checkout pricing](https://www.2checkout.com/pricing/) |

**INTERNAL RECORD:** Hucor already uses Sentoo online payments. A Hucor helpdesk ticket from August 2026 shows Pizza Hut's call centre taking customer payments through "Sentoo online". Hucor therefore has an existing working relationship with Sentoo.

**Recommendation:**
- Launch with manual bank transfer or pickup, which is the only active provider in the code. Keep `livePayments` off.
- The first online method to evaluate is **Sentoo**. Before any build, get written confirmation from Sentoo of:
  - the webhook signature scheme, or else confirm every payment through a server-side status query;
  - the refund API;
  - the settlement currency (XCG and/or USD).
- Add card payments later through an MCB or Banco di Caribe e-merchant account and a gateway.

**Reasons not to take online payments at launch:**
- No mainstream processor is confirmed for a Curaçao business.
- Bank acquiring fees are not published.
- Card payments bring chargeback and PCI exposure.
- Manual payment has no fees at this volume.

## 2. Transactional email (under 3,000 emails a month)

| Service | Free tier | Paid | Delivery webhooks | Source |
|---|---|---|---|---|
| **Resend** (already in code) | 3,000/month **and 100/day cap** | Pro $20/month (50k, no daily cap) | Signed (Svix) | [Resend pricing](https://resend.com/pricing) |
| Postmark | 100/month | $15/month for 10k | Yes; signing UNKNOWN | [Postmark pricing](https://postmarkapp.com/pricing) |
| Amazon SES | No free tier for new accounts since 21 Jul 2026 (AWS credits instead) | $0.10 per 1,000 | Through SNS/EventBridge | [SES pricing](https://aws.amazon.com/ses/pricing/) |
| Brevo | 300/day | From about $9/month | Basic auth or token, not HMAC | [Brevo webhooks](https://developers.brevo.com/docs/secured-webhooks) |

**Recommendation:** keep Resend. Move to Pro ($20/month) before real traffic, because the 100/day cap could silently drop order and booking confirmations. Publish SPF, DKIM and DMARC records.

## 3. Hosting

| Option | Price | Commercial use | Next.js 16 support | Source |
|---|---|---|---|---|
| Vercel Hobby | $0 | **Not allowed** (VERIFIED, terms: personal or non-commercial) | Full | [Vercel terms](https://vercel.com/legal/terms) |
| **Vercel Pro** | $20/month per deploying seat, $20 usage credit included | Yes | Full (reference platform); region iad1 | [Vercel Pro](https://vercel.com/docs/plans/pro-plan) |
| Netlify | Free (hard cap), Personal $9, Pro $20 | Yes (VENDOR CLAIM) | Through OpenNext adapter | [Netlify Next.js](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/) |
| Cloudflare Workers | $5/month minimum | Yes | **Risk:** Node proxy.ts not yet supported per Cloudflare docs | [OpenNext Cloudflare](https://opennext.js.org/cloudflare) |
| VPS + Coolify | About $12/month (DigitalOcean 2 GB) + backups | Yes | Full via `next start`; patching and backups fall on the business | [Coolify](https://coolify.io/docs/start-with-self-hosted) |
| Supabase Free | $0 | n/a | **Pauses after inactivity; no automatic backups** (VERIFIED) | [Supabase pausing](https://supabase.com/kb/faqs/platform/free-project-pausing) |
| **Supabase Pro** | $25/month | n/a | Never paused; daily backups kept 7 days; PITR add-on from $100/month; custom domain $10/month | [Supabase pricing](https://supabase.com/pricing) |

**Recommendation:** Vercel Pro (1 seat) plus Supabase Pro in us-east-1, next to Vercel's iad1 region. The Supabase Free plan is unsuitable for customer data. Latency from Curaçao is UNKNOWN; measure it before launch.

## 4. Monitoring

- Sentry Developer: free, 5,000 errors/month, 1 user (VERIFIED). Team plan $26–29/month. [Sentry pricing](https://sentry.io/pricing/)
- UptimeRobot Free: 50 monitors at 5-minute checks (VENDOR CLAIM). [UptimeRobot pricing](https://uptimerobot.com/pricing/)

## 5. Social login

- **Google:** no fee. Basic scopes need no sensitive-scope review. Brand verification takes about 2–3 business days, and the consent screen needs privacy and terms links. [Google consent screen](https://developers.google.com/workspace/guides/configure-oauth-consent)
- **Apple:** Apple Developer Program at $99/year. The web client secret must be rotated at least every 6 months or sign-in breaks. [Supabase Apple guide](https://supabase.com/docs/guides/auth/social-login/auth-apple)

## Estimated monthly cost (USD)

Excludes the domain, per-transaction payment fees, overages and tax.

| Item | Minimal launch | Recommended | Growth |
|---|---|---|---|
| Hosting | Vercel Pro $20 | Vercel Pro $20 | Vercel Pro, 2 seats, $40 |
| Database | Supabase Pro $25 | Supabase Pro $25 + custom domain $10 | + PITR $100 + larger compute (UNKNOWN) |
| Email | Resend Free $0 | Resend Pro $20 | Resend Pro $20 |
| Monitoring | $0 | $0 | Sentry Team $29 + uptime about $12 |
| Apple sign-in | $0 | $8.25 | $8.25 |
| **Total** | **about $45** | **about $83** | **about $244, plus compute** |
