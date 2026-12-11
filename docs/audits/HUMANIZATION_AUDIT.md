# Humanization and copyright audit

- **Run on:** 10 December 2026.
- **Agents:** humanization-specialist and copyright-compliance-specialist, as general-purpose agents adopting the role files (read-only).
- **Fixes:** applied by the lead architect.
- **Status:** `Fixed` = changed in code and checked. `Owner` = needs information or a decision from FIXERR MUSIC management. `Open` = not yet done.

## Verified facts about the artist (the only facts the site may state)

- The artist name is FIXERR and the brand is FIXERR MUSIC. The Instagram account is @fixerrmusic, but it could not be fetched from the build environment, so nothing was copied from it.
- The owner confirmed that the man in `portrait.jpg` (leaning on a grey car) is FIXERR and the owner, and that he also appears in the skyline and street photos.
- The homepage headline "More than music. It's a movement." was supplied by the owner.
- Biography, genre, background, releases, services, achievements and partnerships are **unknown**. Nothing was invented.

## A. Copy and design findings

| ID | Sev | Where | Problem | Change | Status |
| --- | --- | --- | --- | --- | --- |
| HUM-01 | High | `site.ts`, `SiteFooter.tsx`, membership page | The owner's headline is repeated site-wide as a slogan ("Join the movement") | Headline only in the hero; footer and fan-club titles made plain | Open |
| HUM-02 | High | Home, Instagram section | "the studio, the road and the stage" implies touring and studio activity | Neutral Instagram line | Open |
| HUM-03 | High | `seed.ts` studio services | Agency buzzwords; the services are unverified | Plain wording; studio module off until the owner confirms the services | Open |
| HUM-04 | High | `seed.ts`, beats page | "Produced by FIXERR" is an unverified credit | "From the FIXERR MUSIC catalogue"; producer field marked as needing confirmation | Open |
| HUM-05 | High | Home, membership | Unapproved paid-tier benefits are advertised | Show approved tiers only | Open |
| HUM-06 | High | `CheckoutForm.tsx` / `checkout.ts` | "A confirmation email has been sent" shows even when no email was sent | Message depends on the real send result | Open |
| HUM-07 | Medium | Booking page and form | Act formats (DJ set, hosting, guest verse) are assumed | Neutral booking copy; the owner confirms formats | Open |
| HUM-08 | Medium | BookingForm budget placeholder | The example amount suggests a fee level | "Amount and currency" | Open |
| HUM-09 | Medium | Collaborations | "Media we work with" / "coming soon" implies partners exist | "Listed here once announced"; empty state | Open |
| HUM-10 | Medium | Beats, studio, events empty states | Hype ("dropping soon") | Factual empty states | Open |
| HUM-11 | Medium | About, home intro | The placeholder bio shows admin instructions and square brackets to the public | Placeholder blocks hidden from the public; title "About FIXERR" | Open |
| HUM-12 | Medium | Press kit | Generic intro; placeholder credits and riders visible | Blocks hidden until real content exists | Open |
| HUM-13 | Medium | Site layout, AuthShell | Developer jargon ("Connect Supabase") shown to visitors | Visitor-friendly wording | Open |
| HUM-14–20 | Low | Studio, music, error page, eyebrows, CTAs, checkout and cart naming, register intro | Clichés, puns, repeated CTAs, an unearned "Secure checkout" claim | Rewritten (see the content style guide) | Open |
| HUM-21 | Medium | `globals.css`, home, Section, Hero, TiltCover, Reveal, numbered grids, ConsentBanner | Standard "AI landing page" kit: full-screen grain, marquee, glow blobs, red radial glows, 3D tilt, reveal-everything, 01–08 numbering, eyebrow on every heading, backdrop blur | Remove glows, marquee, tilt and grain; one motion moment (the hero); photography carries the page | Open |
| HUM-22 | Medium | `.film` class | Every photo forced to grayscale, with colour revealed on hover; this hides the owner's colour photography | Show photos as supplied | Open |

## B. Translations (all need native-speaker review)

- **Coverage:** the dictionaries cover navigation, the hero and common strings only. Most page copy, forms and legal text are English-only.
- **Papiamentu (`pap.ts`) issues found:**
  - "Inicio" is Spanish.
  - "Tokante" alone is a preposition.
  - "Reservashon" has a hotel sense.
  - **"Rifa" means raffle or lottery.** This has legal weight for giveaways.
  - "Karchi" means card, not cart.
  - "Kaba" for out of stock.
  - "version" should be "vershon".
  - The `player.*`, `newsletter.*` and `consent.*` keys are missing, so the cookie banner falls back to English.
- **Dutch (`nl.ts`) issues found:**
  - "Over", "Boekingen", "Tijdelijk" (wrong for "placeholder"), "Bezig…" and "Geen preview".
  - The newsletter and consent text drop meaning compared with the English.
- **Spanish (`es.ts`) issues found:**
  - "Mercancía", "Correo", "Entrar".
  - "Pausa" and "Reproducir" mix noun and verb.
  - "Añadir" is the Spain form; "Agregar" fits Curaçao's audience better.
  - The consent and newsletter text is shortened.
- **Rule:** non-English locales keep showing the "draft translation" notice until a native speaker marks them reviewed (`localeReviewed`).

## C. Asset licence inventory

| Asset | Status | Action | Done |
| --- | --- | --- | --- |
| `media/hero.jpg` (same file as `gallery-2.jpg`) | FIXERR and one companion; photographer unknown; 1290 px wide | Photographer licence; companion's release; original high-resolution file | Owner |
| `media/portrait.jpg` | FIXERR, confirmed by the owner. Only the EU strip and "E" of the plate are visible; the number is outside the frame (checked on a crop) | Photographer licence; FIXERR's own release | Owner |
| `media/gallery-1.jpg` | FIXERR and two others | Two releases; photographer licence | Owner |
| `media/gallery-3.jpg` (Coco House) | **Person not identified**; was published on /about and the press kit | **Unpublished**: moved to `media-hold/` on 2026-12-10 | Fixed |
| `media-hold/*` | Not cleared; git-ignored; no references in `src` | Keep unpublished | n/a |
| `media/README.md` | Was publicly served | Moved to `docs/MEDIA_GUIDE.md` | Fixed |
| `audio/demo-tone.wav` | Original synthesized tone (`scripts/generate-demo-tone.mjs`) | Demo only; never presented as a release | n/a |
| Anton, Inter fonts | OFL 1.1; licence files present | Keep the licence files | n/a |
| `app/icon.svg`, generated OG image, generative covers | Project-made | Replace with the official logo when supplied | Owner |
| Social platform glyphs | Redrawn, and recoloured on hover | Use official brand assets in monochrome, no hover recolour | Open |
| lucide-react | ISC | Listed in `ASSET_LICENSES.md` | Open |

**Embeds:**
- YouTube is click-to-load through youtube-nocookie. Good.
- Instagram iframes need a consent or click gate before use; they are inactive today.
- Spotify, SoundCloud and Apple Music are allowed in the CSP but unused, so remove them.

## D. Legal pages: all need review by a qualified Curaçao lawyer

- **Privacy:** controller, processors, transfers, retention, supervisory authority, request handling, cookie table and children are placeholders or missing.
- **Terms:** entity, liability, returns, governing law, payment terms, pricing errors and XCG rate, conduct, termination, disputes and force majeure are missing.
- **Cookie consent:** analytics only. Needs a footer "Cookie settings" link to withdraw, embed coverage and a consent record.
- **Refund, shipping, membership terms:** missing.
- **Beat licensing:** "Exclusive = full ownership transfer" conflicts with "licence". Rights, caps, credit, splits and sample warranty are missing.
- **Giveaway rules:** no official rules document. Curaçao games-of-chance and prize-promotion rules must be checked by a lawyer. The Papiamentu label "Rifa" means lottery.
- **Booking and studio:** need performance and production agreements.

## E. Information the owner must supply

1. Approved biography, genre, base, and roles (artist / producer / DJ).
2. Releases, with artwork, credits, ISRC codes, streaming links and YouTube IDs.
3. Other verified social and streaming profiles.
4. Services actually offered, with prices or "on request".
5. Membership: whether it exists, plus tiers, benefits and prices.
6. Merchandise: products, prices, stock, pickup address and delivery rules.
7. Official logo files.
8. Photographer names, licences and model releases; original high-resolution photos.
9. Verified achievements with sources; riders; management contacts.
10. Legal entity details, privacy contact, processors, payment provider, refund rules.
11. Giveaway prize, sponsor and lawyer-approved rules.
12. A subheadline, or approval to run the hero without one.
13. Native speakers for Papiamentu, Dutch and Spanish.
