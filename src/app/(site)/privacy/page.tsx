import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { getPageContent } from "@/lib/content/repo";

export const metadata: Metadata = { title: "Privacy Policy", description: "How FIXERR MUSIC collects, uses and protects personal data from accounts, orders, bookings, giveaways, the newsletter and analytics cookies.", alternates: { canonical: "/privacy" } };

const DRAFT = `## Who we are
[Legal entity name, registration number and address — to be confirmed] ("FIXERR MUSIC", "we") operates this website. Contact: [privacy contact email].

## What we collect
- Account data: name, email, password (stored hashed by our authentication provider), membership tier.
- Booking, contact, quotation and partnership requests: the details you enter in the form.
- Orders: name, email, phone, delivery address, items purchased, payment status. We never receive or store full card numbers.
- Giveaway entries: name, email, country.
- Newsletter: email address and language, with your confirmation (double opt-in).
- Technical data: a salted hash of your IP address for security and rate limiting.
- Analytics: only if you allow analytics cookies — pages viewed, previews played, videos started.

## Why we use it (legal bases)
To provide the services you request (contract), to secure the website (legitimate interest), to send newsletters (consent), to meet legal obligations such as tax records, and for analytics (consent).

## Cookies
Essential cookies keep you logged in, remember your language, cart and cookie choice. Analytics cookies are only set if you click "Allow analytics". You can change your choice by clearing cookies for this site.

## Processors
[List to be confirmed: Supabase (database, authentication, storage), Vercel (hosting), Resend (email), payment provider, YouTube (video embeds, privacy-enhanced mode).] Some processors may store data outside Curaçao.

## Retention
Contact and booking requests: [24 months]. Orders and invoices: as required by law [e.g. 10 years for tax records]. Giveaway entries: until [6 months] after the giveaway ends. Analytics events: [13 months]. Newsletter: until you unsubscribe.

## Your rights
You may request access, correction, deletion, restriction or a copy of your data, withdraw consent at any time, and lodge a complaint with the competent supervisory authority. Email [privacy contact email].

## Children
This website is not directed at children under [16]. Giveaways may have age requirements stated in their rules.

## Changes
We will post any changes on this page.`;

export default async function PrivacyPage() {
  const c = await getPageContent("privacy");
  return <LegalPage title="Privacy policy" body={c?.body ?? DRAFT} reviewed={Boolean(c?.reviewed)} updated={c ? "see document" : "draft"} />;
}
