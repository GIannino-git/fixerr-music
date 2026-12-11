import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { buttonClass } from "@/components/ui/Button";
import { getMedia } from "@/lib/media";

// Same shell as the public site (header, main landmark, footer) so a lost
// visitor keeps full navigation.
export const metadata: Metadata = {
  title: { absolute: "Page not found — FIXERR MUSIC" },
  description: "This page does not exist or is not available right now.",
};

const quickLinks = [
  { href: "/music", label: "Music" },
  { href: "/videos", label: "Videos" },
  { href: "/events", label: "Events" },
  { href: "/shop", label: "Shop" },
  { href: "/contact", label: "Contact" },
];

export default async function NotFound() {
  const media = await getMedia();
  return (
    <>
      <SiteHeader media={media} />
      <main id="main" tabIndex={-1} className="focus:outline-none">
        <div className="mx-auto flex min-h-[75vh] max-w-3xl flex-col items-center justify-center px-6 pb-20 pt-32 text-center">
          <p className="eyebrow mb-4">404</p>
          <h1 className="display text-[clamp(3.5rem,14vw,10rem)]">Track <span className="text-outline">not</span> found</h1>
          <p className="mt-4 max-w-md text-bone/70">This page doesn&apos;t exist or isn&apos;t available right now.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/" className={buttonClass("primary")}>Back home</Link>
            <Link href="/music" className={buttonClass("outline")}>Browse music</Link>
          </div>
          <nav aria-label="Popular pages" className="mt-10">
            <ul className="flex flex-wrap justify-center gap-x-6 text-xs font-semibold uppercase tracking-[0.18em] text-bone/70">
              {quickLinks.map((l) => <li key={l.href}><Link href={l.href} className="tap hover:text-bone">{l.label}</Link></li>)}
            </ul>
          </nav>
        </div>
      </main>
      <SiteFooter logoSrc={media.logo} />
    </>
  );
}
