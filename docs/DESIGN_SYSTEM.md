# FIXERR MUSIC design system

Source of truth: `src/app/globals.css` (Tailwind v4 `@theme` tokens and component classes) and the shared components in `src/components/ui/**` and `src/components/layout/**`. This file documents them. Owner: ui-ux-designer.

Last updated: 2026-12-11.

## 1. Colour tokens

| Token | Value | Use |
| --- | --- | --- |
| `ink` | `#0a0a0b` | Page background |
| `coal` | `#121214` | Raised surfaces: footer, cards, fields, banners |
| `char` | `#1a1a1d` | Second-level surface |
| `steel` | `#26262b` | Borders and dividers (decorative only, 1.31:1, never carries meaning on its own) |
| `smoke` | `#8b8b93` | Secondary text, eyebrows, placeholders |
| `bone` | `#f3f1ec` | Primary text, secondary filled button (`bg-bone text-ink`) |
| `red` | `#ff1f3d` | **Accent only**: red text, rules, borders, active states, focus ring |
| `red-deep` | `#c8102e` | Darker brand red |
| `amber` | `#d9973f` | Golden-hour accent |

### Fill tokens (contrast fix, December 2026)

White text on the bright brand red is only **3.81:1**, which fails WCAG 1.4.3 for normal text. Tailwind v4 resolves `bg-*` utilities from `--background-color-*` before `--color-*`, so `globals.css` defines:

```css
--background-color-red: #c8102e;      /* every bg-red: white text 5.88:1 */
--background-color-red-deep: #9e0b23; /* every hover:bg-red-deep: white text 8.31:1 */
```

Effect: every `bg-red text-white` fill in the codebase (buttons, tags, header "Book FIXERR", "Join free", "Add licence", play buttons, filters, the admin portal) becomes the deep red. `text-red`, `border-red`, `ring-red`, the focus ring and the logo underline stay bright `#ff1f3d`, which is legible on dark (5.20:1 on ink). Do not add a raw hex fill (for example `bg-[#ff1f3d]`) behind text; use `bg-red`.

Success fills use `bg-emerald-700` (white 5.48:1). `emerald-600` fails (3.77:1).

### Measured contrast

All ratios are computed with the WCAG 2.x relative-luminance formula. Alpha colours are composited onto the background before measuring. The script is at `scratchpad/audit/scripts/contrast.js` (session scratchpad, not in the repo).

| Foreground | Background | Ratio | Result |
| --- | --- | --- | --- |
| white | `#ff1f3d` bright red (old fill) | 3.81:1 | Fails AA text. No longer used as a text fill |
| white | `#c8102e` fill (`bg-red`) | 5.88:1 | AA |
| white | `#9e0b23` hover fill (`hover:bg-red-deep`) | 8.31:1 | AAA |
| ink | bone (secondary fill) | 17.53:1 | AAA |
| bone | ink | 17.53:1 | AAA |
| bone | coal | 16.58:1 | AAA |
| bone/80 | ink | 11.22:1 | AAA |
| bone/70 | ink | 8.72:1 | AAA |
| bone/70 | coal | 8.45:1 | AAA |
| bone/60 | ink | 6.61:1 | AA |
| smoke | ink | 5.85:1 | AA |
| smoke | coal | 5.53:1 | AA |
| smoke | char | 5.14:1 | AA |
| smoke (placeholder, was `#5d5d64` at 2.86:1) | coal | 5.53:1 | AA |
| red `#ff1f3d` (accent text) | ink | 5.20:1 | AA |
| red `#ff1f3d` (accent text) | coal | 4.91:1 | AA |
| red `#ff1f3d` (accent text) | char | 4.56:1 | AA (tight; avoid smaller than 14px on char) |
| `#c8102e` as text | ink | 3.36:1 | Fails text: never use red-deep as text on dark |
| amber-300 | ink | 13.72:1 | AAA |
| error `#ff8a8a` | coal | 8.25:1 | AAA |
| white | emerald-700 | 5.48:1 | AA |
| Past event month/venue, bone/70 inside the page's `opacity-80` list | ink | 5.87:1 | AA (was 3.61:1 and 4.09:1) |
| Focus ring red vs ink (non-text, 3:1 needed) | ink | 5.20:1 | Pass |

## 2. Typography

| Role | Class | Size / leading / tracking |
| --- | --- | --- |
| Display (Anton, uppercase) | `.display` + size | Leading `0.88` by default. It reads `var(--tw-leading, 0.88)`, so an explicit `leading-*` utility now wins (previously it was silently ignored). Multi-line display copy at 30px or less should use `leading-[0.95]`. |
| Page hero H1 | `PageHero` | `clamp(2.75rem, 11vw, 9.5rem)`, `overflow-wrap:anywhere` |
| Event H1 | events/[slug] | `clamp(2.5rem, 12vw, 6rem)` |
| Section H2 | `SectionHeading` | `text-5xl` / `md:text-7xl` |
| Eyebrow | `.eyebrow` | 0.8rem (12.8px), weight 600, tracking 0.18em, smoke. Was 0.72rem / 0.28em. Now in `@layer components`, so `text-bone/80` and other utilities can override it. |
| Body | Inter | `text-base`, `leading-relaxed` for long copy (`.prose-fx` 1.75) |
| Labels | field labels | `text-xs` semibold, tracking 0.14em, bone/80 |
| Button text | `buttonClass` | 0.78rem semibold, tracking 0.18em, uppercase |

`.display` stays unlayered on purpose: Tailwind `text-5xl` and similar set a line-height in the utilities layer, which would loosen every heading if `.display` lived in a layer.

## 3. Spacing, layout and breakpoints

- Container: `max-w-[1400px] px-5 md:px-10` (`Section`).
- Section rhythm: `py-20 md:py-28`. Heading-to-content gap: `mb-10 md:mb-14`.
- Fixed header height: `--header-h: 72px`. Player bar height: `--player-h` (0 or 76px, set by `PlayerProvider`).
- `html` has `scroll-padding-top: calc(var(--header-h) + 16px)` and `scroll-padding-bottom: calc(var(--player-h) + 16px)`, so focused and anchor-targeted elements are not hidden under the header or the player bar (WCAG 2.4.11). `body` keeps `padding-bottom: var(--player-h)`.
- Breakpoints are Tailwind defaults: `sm 640`, `md 768`, `lg 1024`, `xl 1280`. The desktop nav appears at `xl`; below that, the menu dialog is used.
- Audited widths: 320, 375, 390, 768, 1024, 1440 and 1920.
- Radius: square by design (`2px` on fields; `rounded-full` only on circular icon and play buttons).

## 4. Interaction targets

- Minimum target is 24×24 CSS px (WCAG 2.5.8). Our standard is **44px** height for primary actions and navigation rows.
- `.tap`: `inline-flex; align-items:center; min-height:2.75rem` (44px), for text links that act as actions (View all, footer links, back links, legal links).
- `.tap-sm`: `min-height:1.75rem` (28px), for inline-adjacent links where 44px would break the layout (consent "Privacy", player "View release").
- `buttonClass()` and `SubmitButton` include `min-h-11`. Header icons, cart and account are `h-11 w-11`.
- Checkboxes are 24×24 (`h-6 w-6`), and the label fills the rest of the row, so the whole row is the hit area.
- Links inside a running sentence (for example "terms" inside the checkbox label) fall under the 2.5.8 inline exception and are not enlarged.

## 5. Components

| Component | File | Notes |
| --- | --- | --- |
| `Button` / `ButtonLink` / `buttonClass` | `ui/Button.tsx` | Variants `primary` (fill token), `outline`, `ghost`. `Button` defaults to `type="button"`; pass `type="submit"` explicitly. No current callers of `<Button>`. |
| `SubmitButton` | `forms/fields.tsx` | Always `type="submit"`, shows a spinner while pending. |
| `Field` / `TextArea` / `Select` / `Checkbox` | `forms/fields.tsx` | `.field` class; errors use `role="alert"` and `aria-describedby`. |
| `.field` | `globals.css` (`@layer components`) | 44px minimum height. Focus: red border plus a 1px red ring (a 2px red edge) and a 3px translucent halo. Applies to inputs, selects and textareas, including the admin portal. Width utilities on a field (`w-48`, `md:w-64`) now take effect. |
| `Section`, `SectionHeading`, `PageHero`, `EmptyState`, `PlaceholderTag` | `ui/Section.tsx` | `EmptyState` takes `as="h2"` when it is the main message of the page. `PlaceholderTag` does not wrap or shrink. |
| `Logo` | `ui/Logo.tsx` | SVG wordmark. `textLength` pins FIXERR (110u) and MUSIC (52u, 6u gap), so the lockup is tight whichever font loads. The official logo replaces it when `media.logo` is set. |
| `useDialog` | `ui/useDialog.ts` | Shared modal behaviour, no dependency. See section 6. |
| Header | `layout/HeaderClient.tsx` | Utility cluster (language, account, cart) grouped behind a divider at md and up. The mobile menu is a dialog. |
| Footer | `layout/SiteFooter.tsx` | Explore and More lists in 2 columns below `lg`, with 44px rows. Tagline `leading-[0.95]`. |
| Consent banner | `layout/ConsentBanner.tsx` | Buttons are 44px tall. Sits above the player bar. |
| Global player | `music/GlobalPlayer.tsx` | Fixed bar (76px). The expanded view is a dialog. |

## 6. Dialog pattern (`useDialog`)

```tsx
const ref = useDialog<HTMLDivElement>({ open, onClose, returnFocusRef /* optional */ });
<div ref={ref} role="dialog" aria-modal="true" aria-label="…">…<button data-autofocus …>Close</button>…</div>
```

- On open, focus moves to `[data-autofocus]`, otherwise to the first focusable element, otherwise to the container.
- Tab and Shift+Tab cycle inside the dialog. Focus that escapes (for example by a click) is pulled back.
- Escape calls `onClose`.
- Body scroll is locked; the previous `overflow` value is restored.
- On close, focus returns to `returnFocusRef`, or to the element that was focused when the dialog opened.
- Callbacks are read through refs, so the effect runs only when `open` changes. This matters for the player, whose context object changes on every `timeupdate`.
- Every dialog must contain its own close control. The mobile menu renders its own top bar (logo and Close) at `z-[60]` above the site header.

## 7. States

| State | Pattern |
| --- | --- |
| Loading | `(site)/loading.tsx`. Cart and checkout show an `animate-pulse` coal block with `role="status"` (checkout) or `aria-label`. |
| Empty | `EmptyState` (dashed steel border, display title, smoke body, CTA row). Cart and checkout: "Your cart is empty" with "Shop merch" (primary) and "Browse beats" (outline). The checkout payment notice is hidden while the cart is empty. |
| Error | `(site)/error.tsx`: eyebrow, display H1, digest reference, "Try again" (`type="button"`) and Home. Forms use `FormStatus` (`role="alert"`). Field errors are `#ff8a8a`. |
| 404 | `app/not-found.tsx`: full site header and footer, a centred block, two CTAs and a "Popular pages" nav. |
| Sold out | Size option: dashed border, smoke text, strikethrough **and** the words "Sold out". Card: "Sold out" badge. |
| Past event | Grey tokens (bone/70) plus a "Past" badge, never opacity. |
| Placeholder | `PlaceholderTag` (amber dashed). Unverified content is never published. |

## 8. Motion

- Easing `--ease-out-expo`. Framer Motion entrances are 0.3 to 0.9s.
- `prefers-reduced-motion: reduce` sets all CSS animations and transitions to about 0, stops the grain, and every Framer animation checks `useReducedMotion()` (hero parallax, menu, player sheet).

## 9. Focus

- Global `:focus-visible`: a 2px solid red outline with a 3px offset (5.20:1 against ink).
- Fields: see `.field` above. The newsletter input group uses `focus-within:border-red` plus `ring-1`.
- Size options: `has-[:focus-visible]:outline-2`.
