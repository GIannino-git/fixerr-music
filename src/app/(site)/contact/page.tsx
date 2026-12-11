import type { Metadata } from "next";
import Link from "next/link";
import { PageHero, Section } from "@/components/ui/Section";
import { ContactForm } from "@/components/forms/ContactForm";
import { getSiteSettings } from "@/lib/settings";
import { SocialIcon, platformLabels } from "@/components/ui/SocialIcon";
import { isSafeHttpUrl } from "@/lib/utils";
import type { SocialPlatform } from "@/config/site";

export const metadata: Metadata = { title: "Contact", description: "Contact FIXERR MUSIC management with general questions, press enquiries and fan messages. Requests for shows go through the booking form.", alternates: { canonical: "/contact" } };

export default async function ContactPage() {
  const s = await getSiteSettings();
  const socials = Object.entries(s.socials).filter(([, u]) => isSafeHttpUrl(u)) as [SocialPlatform, string][];
  const wa = s.whatsapp.replace(/[^0-9]/g, "");
  return (
    <>
      <PageHero eyebrow="Contact" title="Get in touch" intro="General questions, press and fan messages. For shows and events, please use the booking form." />
      <Section>
        <div className="grid gap-16 lg:grid-cols-[1.2fr_0.8fr]">
          <ContactForm />
          <aside className="space-y-8">
            {s.features.booking && <div><p className="eyebrow mb-2">Bookings</p><Link href="/booking" className="tap text-lg underline">Booking request form</Link></div>}
            {s.managementEmail && <div><p className="eyebrow mb-2">Management</p><a className="text-lg underline" href={`mailto:${s.managementEmail}`}>{s.managementEmail}</a></div>}
            {wa && <div><p className="eyebrow mb-2">WhatsApp</p><a className="text-lg underline" href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer">{s.whatsapp}</a></div>}
            {socials.length > 0 && (
              <div><p className="eyebrow mb-3">Social</p><ul className="flex flex-wrap gap-3">{socials.map(([p, u]) => <li key={p}><a href={u} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 border border-steel px-4 py-2.5 text-sm hover:border-red"><SocialIcon platform={p} className="h-4 w-4" />{platformLabels[p]}</a></li>)}</ul></div>
            )}
          </aside>
        </div>
      </Section>
    </>
  );
}
