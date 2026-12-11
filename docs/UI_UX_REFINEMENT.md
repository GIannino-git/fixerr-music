# UI/UX refinement: accessibility, mobile and design-system fixes

Date: 2026-12-11. Author: ui-ux-designer. Status: implemented, awaiting review by the senior-code-reviewer or the lead.

Scope: findings from the read-only baseline audit (26 routes × 7 widths). "Before" artefacts and "after" artefacts live in the session scratchpad `audit/` folder (`before/`, `after/`, `axe.json` / `axe-after.json`, `overflow.json` / `overflow-after.json`, `links.json` / `links-after.json`, `kbd.txt` / `kbd-after.txt`). They are not committed.

All measurements come from the Playwright scripts against `next dev` on :3100 in demo mode with a Chromium viewport: axe at 390 and 1440 px, overflow at all 7 widths, targets at 390 px and keyboard at 390 and 1440 px.

## Summary of measured results

| Check | Before | After |
| --- | --- | --- |
| axe violations (WCAG 2.0/2.1/2.2 A+AA, 26 routes × 2 widths + banner) | 81 nodes: 80 `color-contrast` + 1 `scrollable-region-focusable` | 1 node: `scrollable-region-focusable` on /beats (page file outside my area, see O-1) |
| Horizontal overflow (182 route×width combinations) | 4 (/ and /shop at 320: 323px; event detail at 320: 347px, and at 1024: 1032px) | 0 |
| Targets under 24px at 390 px (excluding sr-only and inline-in-text) | 449 | 33. All 33 are in page files outside my area or are links inside a sentence (2.5.8 inline exception) |
| Keyboard focus obscured (excluding the dev-only Next badge and sr-only radios) | 36 | 0 |
| Mobile menu: Tab escapes into the page | yes (15 of 30 tabs landed behind the menu) | no (cycles Close → links → language → logo → Close) |
| Mobile menu: focus after Escape | lost ("Explore" link in page) | Menu toggle |
| Expanded player: focus leaves dialog | yes (390 and 1440) | no |
| Expanded player: focus after Escape | lost ("Pause EP Track B" / "Account") | "Expand player" |
| Footer link focused under the player bar at 390 | "Booking" obscured by the player bar | none obscured |

## Finding → change → file → measurement

| # | Finding | Change | Files | Before → after |
| --- | --- | --- | --- | --- |
| 1 | White on `#ff1f3d` is 3.81:1 (80 axe nodes) | Fill tokens `--background-color-red: #c8102e` and `--background-color-red-deep: #9e0b23`. Tailwind v4 resolves `bg-*` from `--background-color-*` first, so every `bg-red` fill changes while `text-red`, `border-red` and the focus ring stay bright. Success state moved from `emerald-600` (3.77:1) to `emerald-700` (5.48:1). | `src/app/globals.css`, `shop/AddToCart.tsx`, `beats/BeatStore.tsx` | 3.81:1 → 5.88:1 (hover 8.31:1). axe contrast 80 → 0 |
| 1b | Past events: month `#ce1b33` (3.61:1) and venue `#717178` (4.09:1), caused by `opacity-80` on the list | `EventRow past` now uses bone/70 grey tokens, plus a "Past" badge. Its text passes even inside the page's `opacity-80` wrapper. | `events/EventRow.tsx` | 3.61 / 4.09 → 5.87:1 (bone/70 at 0.8). The wrapper `opacity-80` itself is in `events/page.tsx` (see O-2) |
| 2 | Mobile menu and expanded player: no focus trap, no focus return, menu not a dialog | New shared primitive `useDialog` (no dependency): initial focus, Tab/Shift+Tab cycle, pulls back escaped focus, Escape, scroll lock, focus return. The menu is now `role="dialog" aria-modal="true"` with its own top bar (logo and Close) inside the trap. The toggle has `aria-haspopup="dialog"` and gets focus back. The player dialog uses the same hook; `autoFocus` was replaced by `data-autofocus`. | `ui/useDialog.ts` (new), `layout/HeaderClient.tsx`, `music/GlobalPlayer.tsx` | See the keyboard rows above |
| 3 | Player bar last in tab order; fixed bar hides focused footer links at 390 | `html { scroll-padding-bottom: calc(var(--player-h) + 16px); scroll-padding-top: calc(var(--header-h) + 16px) }`. Added a "Skip to player" link that appears on focus only while a track is loaded; the player region has `id="player" tabIndex={-1}`. | `globals.css`, `HeaderClient.tsx`, `GlobalPlayer.tsx` | Obscured 36 → 0. Skip link verified: Enter focuses `#player`, next Tab lands on "Expand player" |
| 4a | "Sample" badge overflows 3px at 320 | Card text column `min-w-0`; `PlaceholderTag` `shrink-0 whitespace-nowrap`, tracking 0.18 → 0.12em | `shop/ProductCard.tsx`, `ui/Section.tsx` | scrollWidth 323 → 320 (/ and /shop) |
| 4b | Event H1 clipped at 320 | H1 `clamp(2.5rem,12vw,6rem)` (md: `clamp(4rem,8vw,6rem)`) with `overflow-wrap:anywhere`. Info rows `items-start` with `min-w-0` text. | `events/[slug]/page.tsx` | 347 → 320 |
| 4c | Event page overflows 8px at 1024 | Grid `lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)] xl:…_420px`, both columns `min-w-0` | `events/[slug]/page.tsx` | 1032 → 1024 |
| 5 | Targets under 24px | `.tap` (44px) and `.tap-sm` (28px) utilities. Applied to footer links (2-col 44px rows), legal links, SectionHeading "View all", event back link, auth "Forgot password?", AuthShell footer links ("Create an account", "Log in"), hero Instagram (20 → 44px), consent "Privacy" (28px) and consent buttons (44px). Checkbox 16 → 24px and the label fills the row. Buttons get `min-h-11`; header icons 40 → 44px; size options 44px. | `globals.css`, `ui/Button.tsx`, `ui/Section.tsx`, `layout/*`, `home/Hero.tsx`, `forms/fields.tsx`, `auth/*`, `events/*`, `shop/AddToCart.tsx` | 449 → 33 |
| 6 | `.field` focus was only a 1px border colour change | Red border plus a 1px red ring (a 2px red edge) and a 3px translucent halo. `.field` moved into `@layer components`. Placeholder `#5d5d64` (2.86:1) → smoke (5.53:1). Newsletter group: `focus-within:ring-1`. | `globals.css`, `forms/NewsletterForm.tsx` | After keyboard run: inputs report `outline 2px` plus `shadow` |
| 7 | /beats licence table cannot be focused by keyboard | **Not done**: the table is in `src/app/(site)/beats/page.tsx:21`, outside my area | — | Still 1 axe node (O-1) |
| 8 | `Button` without a type submits forms | `Button` defaults to `type="button"`. There are no current `<Button>` callers (grep). `error.tsx` "Try again" has `type="button"` and uses `buttonClass`. | `ui/Button.tsx`, `(site)/error.tsx` | — |
| 9 | "MUSIC" floats about 60px right of "FIXERR" | SVG `textLength` pins FIXERR to 110u and MUSIC to 52u at x=116 (6u gap); viewBox 220 → 170 | `ui/Logo.tsx` | Gap measured before: 46 SVG units (29px at h-7). After: 6u, fixed whichever font renders |
| 10 | Footer tagline lines overlap | Root cause: `.display` is unlayered, so `line-height:0.88` beat the `leading-none` utility (computed 26.4px for 30px). `.display` now uses `var(--tw-leading, 0.88)`, so `leading-*` works, and the footer uses `leading-[0.95]`. | `globals.css`, `layout/SiteFooter.tsx` | 26.4px → 28.5px line-height; no overlap in after/home-1440.png |
| 11 | 404 had no header or footer and was left-aligned | Root `not-found.tsx` renders `SiteHeader`, `<main id="main">`, a centred block, `buttonClass` CTAs, a "Popular pages" nav and `SiteFooter`. No metadata export was added or changed. | `src/app/not-found.tsx` | after/nope-*.png |
| 12 | Empty /checkout showed the payment notice and one line of text | `CheckoutForm` empty state uses `EmptyState as="h2"` with "Shop merch" and "Browse beats". The payment notice is passed as a `notice` prop and renders only when the cart has lines. The loading block has `role="status"`. | `shop/CheckoutForm.tsx`, `(site)/checkout/page.tsx` (markup only), `ui/Section.tsx` | after/checkout-*.png |
| 13 | Mobile footer lists in one long column | `grid-cols-2` below `lg`; brand and newsletter blocks `col-span-2`; 44px rows | `layout/SiteFooter.tsx` | after/home-390.png |
| 14a | Eyebrow 11.5px at 0.28em | 12.8px at 0.18em; moved to `@layer components` so colour utilities apply (for example, the hero eyebrow `text-bone/80` was silently ignored before) | `globals.css` | — |
| 14b | Language selector separate from account and cart | Grouped in one utility cluster with a divider at md and up; 44px targets; the "Book FIXERR" button is 44px | `layout/HeaderClient.tsx`, `layout/LanguageSelector.tsx` | after/*-1024.png and -1440 |
| 14c | Sold-out size shown only by strikethrough | Dashed border, smoke text and the words "Sold out" (accessible name "L Sold out") | `shop/AddToCart.tsx` | Verified on /shop/logo-tee-sample: `["S","M","LSold out"]` (textContent) |
| 14d | Placeholder cover titles hard-cut at 22 chars ("UPCOMING SHOW (PLACEHO") | Word-wrap to 2 lines with an ellipsis only when cut; bars shift up for 2 lines | `ui/Cover.tsx` | after/events_upcoming-show-placeholder-1024.png |
| — | Product names can push the card | `[overflow-wrap:anywhere]` on the card title | `shop/ProductCard.tsx` | — |

## Side effects to review

- **`.field` and `.eyebrow` now live in `@layer components`.** Utilities on those elements now take effect where they were silently overridden before. Affected callers: `BeatStore` selects (`w-48` now applies), the MFA code input (`text-2xl tracking-[0.5em]` now applies), the admin `field mt-1 w-28` inputs (now 7rem wide), and the hero eyebrow (`text-bone/80`). These are what the original authors wrote, but they change the visuals. Overflow is 0 at all widths after the change.
- **The fill-token change also applies to the admin portal** (`bg-red` buttons there become `#c8102e`). That is intended for contrast.
- **The 404 page now renders the public header and footer for every `notFound()`**, including admin routes that call it (`app/admin/**`). Per the Next docs, the root `not-found` ships with every route, so `HeaderClient` now loads on admin pages too (it already loads on every public page).
- The mobile menu dialog is now `z-[60]` and covers the site header, the consent banner (`z-55`) and the player bar (`z-50`) while open. The expanded player stays at `z-[70]`.

## Not done and why (owner action needed)

| ID | Item | Where | Recommended change |
| --- | --- | --- | --- |
| O-1 | /beats licence table not keyboard-scrollable (axe `scrollable-region-focusable`) | `src/app/(site)/beats/page.tsx:21` | `<div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Licence comparison">` |
| O-2 | `opacity-80` wrapper on the past events list | `src/app/(site)/events/page.tsx:31` | Remove `opacity-80`. `EventRow past` already mutes with tokens. Also consider `className="tap-sm"` on the inline "Next up" link (line 18) |
| O-3 | Remaining small targets | `src/app/(site)/page.tsx:148` "Explore" (8×); `studio/page.tsx:41` "Request quote →" (`block` → `tap`); `music/[slug]/page.tsx:56` "All music" and `shop/[slug]/page.tsx:43` "Shop" back links (`inline-flex` → `tap`); `exclusive/page.tsx:59` "Log in to unlock" (`inline-flex` → `tap`); `booking/page.tsx` press-kit link; `contact/page.tsx` "Booking request form"; `giveaways/page.tsx` `<summary>` (`min-h-11 py-2`) | Add the `.tap` class (44px) |
| O-4 | **Hydration error for every reduced-motion visitor** (26 of 26 routes under `prefers-reduced-motion: reduce`, 0 without) | `src/app/(site)/template.tsx` | It branches on `useReducedMotion()`, which is `null` on the server and `true` on the client. Always render the `motion.div` and pass `initial={false}` when reduced, or wrap the app in `<MotionConfig reducedMotion="user">` and drop the branch. Pre-existing (file mtime 2026-12-10). Not caused by this work. |
| O-5 | Before/after screenshots in `docs/audits/screenshots/` | `docs/audits/**` | This task directed screenshots to the scratchpad `after/` folder. Copy a curated set if the lead wants them in the repo. |
| O-6 | Design-system doc location | The role file says `docs/architecture/DESIGN_SYSTEM.md`; this task said `docs/DESIGN_SYSTEM.md` | Written at `docs/DESIGN_SYSTEM.md` as instructed. Move it if the lead prefers. |
| O-7 | Player DOM order | `src/app/layout.tsx` renders `<GlobalPlayer />` after `{children}` | Mitigated with the skip link and scroll-padding. Moving it in the DOM is the root-layout owner's decision. |
| O-8 | i18n | "Skip to player", "Past", "Sold out", the checkout empty-state copy and the 404 "Popular pages" labels are English literals, like the existing player strings | The humanization specialist can add dictionary keys. |
