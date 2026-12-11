import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { getPageContent } from "@/lib/content/repo";

export const metadata: Metadata = { title: "Terms & Conditions", description: "Terms for using the FIXERR MUSIC website: accounts, merchandise orders, beat licences, booking requests, studio services, fan club and giveaways.", alternates: { canonical: "/terms" } };

const DRAFT = `## 1. About these terms
These terms apply to the use of this website and to purchases, bookings, memberships, giveaways and licences offered by [legal entity name] ("FIXERR MUSIC").

## 2. Accounts
You are responsible for keeping your login details secure. We may suspend accounts used for fraud or abuse.

## 3. Merchandise orders
Prices are shown in USD with an indicative XCG conversion at the rate shown at checkout. An order is accepted when payment is confirmed. Stock is reserved for [7] days pending payment. Local pickup and delivery options are shown at checkout. Returns: [policy to be defined — e.g. unworn items within 14 days]. Digital products cannot be returned once downloaded, except where required by law.

## 4. Beat licences
Each licence grants the rights described in the licence agreement provided with the purchase. Non-exclusive licences may be sold to multiple buyers. When an exclusive licence is sold, the beat is withdrawn from sale. [Effect on previously sold non-exclusive licences — to be defined in the licence agreement.] Credit to the producer is required as stated in the agreement.

## 5. Booking requests
Submitting a booking request does not create a booking. A booking is confirmed only when a written quotation has been accepted and the deposit has been received. Cancellation terms are stated in the quotation.

## 6. Studio services
Quotations are valid for [30] days. Deliverables, revisions and ownership are defined per quotation.

## 7. Fan club memberships
Paid memberships renew automatically each period until cancelled. You can cancel at any time in your account; access continues until the end of the paid period. [Refund policy to be defined.] Member content is for personal use only and may not be redistributed.

## 8. Giveaways
Each giveaway has official rules (eligibility, dates, prize, selection method). No purchase is necessary. One entry per person. Winners are selected at random.

## 9. Intellectual property
All music, video, images, logos and text on this website are owned by or licensed to FIXERR MUSIC. You may not copy, distribute or reuse them without permission.

## 10. Liability
[To be drafted by counsel.]

## 11. Governing law
These terms are governed by the laws of [Curaçao — to be confirmed by counsel].`;

export default async function TermsPage() {
  const c = await getPageContent("terms");
  return <LegalPage title="Terms & conditions" body={c?.body ?? DRAFT} reviewed={Boolean(c?.reviewed)} updated={c ? "see document" : "draft"} />;
}
