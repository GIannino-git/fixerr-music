import type { Metadata } from "next";
import { PageHero, Section } from "@/components/ui/Section";
import { BookingForm } from "@/components/forms/BookingForm";
import { requireFeature } from "@/lib/features";

export const metadata: Metadata = { title: "Booking", description: "Book FIXERR for live performances, festivals, private and corporate events.", alternates: { canonical: "/booking" } };

const steps = ["Request", "Review", "Quotation", "Deposit", "Confirmed"];

export default async function BookingPage() {
  const s = await requireFeature("booking");
  return (
    <>
      <PageHero eyebrow="Booking" title="Book FIXERR" intro="Live performances, festivals, club nights, private and corporate events. Send the details and management will get back to you." />
      <Section>
        <div className="grid gap-16 lg:grid-cols-[1fr_360px]">
          <BookingForm />
          <aside className="space-y-10 lg:sticky lg:top-28 lg:self-start">
            <div>
              <p className="eyebrow mb-4">How booking works</p>
              <ol className="space-y-3">
                {steps.map((st, i) => (
                  <li key={st} className="flex items-center gap-4"><span className="grid h-8 w-8 place-items-center border border-steel text-xs tabular-nums text-red">{i + 1}</span><span className="text-sm">{st}</span></li>
                ))}
              </ol>
              <p className="mt-4 text-xs leading-relaxed text-smoke">Requests are reviewed against availability. Nothing is confirmed until you receive written confirmation after the deposit.</p>
            </div>
            {s.bookingEmail && <div><p className="eyebrow mb-2">Direct</p><a href={`mailto:${s.bookingEmail}`} className="underline">{s.bookingEmail}</a></div>}
            {s.features.pressKit && <div><p className="eyebrow mb-2">Organisers</p><a href="/press-kit" className="tap text-sm underline">Download the electronic press kit</a></div>}
          </aside>
        </div>
      </Section>
    </>
  );
}
