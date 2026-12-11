import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PageHero, Section, PlaceholderTag } from "@/components/ui/Section";
import { RichText } from "@/components/ui/RichText";
import { getSiteSettings } from "@/lib/settings";
import { getMedia } from "@/lib/media";
import { getPageContent } from "@/lib/content/repo";
import { buttonClass } from "@/components/ui/Button";

export const metadata: Metadata = { title: "About", description: "The official biography of FIXERR, the artist behind FIXERR MUSIC, with links to the booking request form and the electronic press kit.", alternates: { canonical: "/about" } };

const PLACEHOLDER_BIO = `[Official biography pending.]

This section is reserved for the official FIXERR MUSIC biography: origins, sound, influences, milestones and current projects. Management can edit it in Admin → Website content → "page:about".

Only verified facts should be published here. Achievements, streaming figures, awards and collaborations must be confirmed before they appear on the site.`;

export default async function AboutPage() {
  const [s, media, content] = await Promise.all([getSiteSettings(), getMedia(), getPageContent("about")]);
  const body = content?.body ?? PLACEHOLDER_BIO;
  return (
    <>
      <PageHero eyebrow="Biography" title={<>The story of <span className="text-red">{s.artistName}</span></>} />
      <Section>
        <div className="grid gap-14 lg:grid-cols-[0.9fr_1.1fr] lg:gap-24">
          <div className="space-y-4 lg:sticky lg:top-28 lg:self-start">
            <div className="relative aspect-[4/5] overflow-hidden bg-coal">
              {media.portrait ? (
                <Image src={media.portrait} alt={`${s.artistName} portrait`} fill priority sizes="(max-width: 1024px) 100vw, 40vw" className="film film-hover object-cover object-[62%_40%]" />
              ) : (
                <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_30%_20%,rgba(217,151,63,0.25),transparent_55%)]"><PlaceholderTag label="Portrait pending" /></div>
              )}
            </div>
            {media.gallery.length > 1 && (
              <div className="grid grid-cols-3 gap-3">
                {media.gallery.slice(0, 3).map((g) => <div key={g.src} className="relative aspect-square overflow-hidden"><Image src={g.src} alt={g.alt} fill sizes="15vw" className="film film-hover object-cover" /></div>)}
              </div>
            )}
          </div>
          <div>
            {!content && <div className="mb-6"><PlaceholderTag label="Biography pending" /></div>}
            <RichText text={body} />
            <div className="mt-12 flex flex-wrap gap-3">
              {s.features.booking && <Link href="/booking" className={buttonClass("primary")}>Book FIXERR</Link>}
              {s.features.pressKit && <Link href="/press-kit" className={buttonClass("outline")}>Press kit</Link>}
            </div>
          </div>
        </div>
      </Section>
    </>
  );
}
