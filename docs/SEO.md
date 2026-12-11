# SEO: metadata, structured data, sitemap and indexing

Owner: seo-performance-specialist (audit). Changes are applied by the lead architect.

## 1. One source for absolute URLs

Every absolute URL the site emits comes from `siteUrl` in `src/config/site.ts`, which reads
`NEXT_PUBLIC_SITE_URL`:

| Output | How it gets the origin |
| --- | --- |
| `<link rel="canonical">`, `og:url`, `og:image` (relative paths) | `metadataBase: new URL(siteUrl)` in `src/app/layout.tsx` |
| JSON-LD `url` / `@id` / `item` | `absoluteUrl()` in `src/lib/seo/index.ts` |
| `/sitemap.xml` entries, `Sitemap:` line in `/robots.txt` | `absoluteUrl()` |

Rules:

- **Set `NEXT_PUBLIC_SITE_URL` for every deployment** (staging and production), without a trailing
  slash, for example `https://staging.example.com`. It is a `NEXT_PUBLIC_` variable, so it is inlined at
  **build** time. Changing it requires a rebuild.
- If it is unset, `siteUrl` falls back to `http://localhost:3000`. Then:
  - `warnIfSiteUrlMissing()` logs one `[seo] NEXT_PUBLIC_SITE_URL is not set` warning per process in
    production builds and servers (visible in the `next build` log);
  - `indexingAllowed()` **refuses indexing** even when `ALLOW_INDEXING=true` (noindex meta and
    `Disallow: /`) and logs an `[seo]` error, so the site is never indexed with localhost URLs.
  - Throwing was tested and rejected: an exception in `generateMetadata` does not fail the page. The
    body still renders, and the robots `noindex` tag and canonical are dropped.
- Do not build URLs from the request `Host` header, and do not hard-code an origin. Use `absoluteUrl(path)`.
- Known second source to remove: `src/app/actions/forms.ts` builds its own origin from
  `NEXT_PUBLIC_SITE_URL` with the same fallback. It should import `siteUrl` or `absoluteUrl`.

## 2. Per-page metadata conventions

- The root layout sets `title.template` (`%s — FIXERR MUSIC`), the default description, Open Graph
  site name, `twitter:card` and the robots switch. It does **not** set a canonical, because every page
  without its own canonical would inherit it and point at the homepage.
- Indexable pages set `alternates.canonical` to their own path. The homepage sets `"/"`.
- `noindex` utility pages (cart, checkout, login, register, account/*, forgot-password, invite,
  exclusive, 404) set **no** canonical.
- Page titles do not repeat the brand; the template adds it. Release titles name the artist only when
  the lead artist is not the site artist (`"<title> by <artist>"`).
- Descriptions describe what the page does, in plain language. Aim for 110 to 160 characters on
  indexable pages. **No unverified artist facts, achievements, numbers, partnerships or testimonials.**
- Detail pages (`/music/[slug]`, `/shop/[slug]`, `/events/[slug]`) use `shareMetadata()`:
  - A page-level `openGraph` object **replaces** the root one (Next.js merges metadata shallowly), so
    `shareMetadata()` sets `siteName`, `locale`, `url` and `images` again.
  - Image: the release cover, the first product image or the event poster; otherwise the default
    1200x630 image from `src/app/opengraph-image.tsx`.
  - `og:type`: `music.album` for albums and EPs (with `music:release_date`), `music.song` for other
    releases, `website` for products and events.
- Descriptions taken from content go through `metaDescription()`, which cuts at a word boundary.

## 3. Structured data (JSON-LD)

| Where | Types |
| --- | --- |
| Every page (root layout) | `WebSite` + `MusicGroup` (`@graph`). `MusicGroup` is a schema.org `Organization` subtype and carries `@id` `<site>/#organization`. |
| `/music/[slug]` | `MusicAlbum` or `MusicRecording`, plus `BreadcrumbList` |
| `/shop/[slug]` | `Product`, plus `BreadcrumbList` |
| `/events/[slug]` | `MusicEvent`, plus `BreadcrumbList` |
| `/music`, `/events` | `ItemList` of non-placeholder items only (omitted when empty) |

Rules:

- Render with `<script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: jsonLd(data) }} />`.
  `nonce` comes from the `x-nonce` request header set by `src/proxy.ts`. `jsonLd()`
  (`src/lib/security/sanitize.ts`) escapes `<`, `>` and `&`.
- `sameAs` lists only profiles management has verified and entered in Admin settings. The only verified
  profile today is Instagram `@fixerrmusic`. Never add profiles to make the graph look fuller.
- No `aggregateRating`, `review`, `award` or similar unless management supplies verified data.

## 4. Sitemap

`src/app/sitemap.ts` (generated per request):

- Static public routes, filtered by the feature flags.
- Published, public, **non-placeholder** releases (`lastmod` = release date), events and products.
  In demo mode every item is a placeholder, so only the static routes appear. That is expected.
- Never listed: `/admin`, `/account`, `/cart`, `/checkout`, `/login`, `/register`, `/invite`,
  `/exclusive`, `/forgot-password`, `/api`.

## 5. Indexing switch (pre-launch: OFF)

One environment variable controls both outputs:

| `ALLOW_INDEXING` | `<meta name="robots">` (root layout) | `/robots.txt` |
| --- | --- | --- |
| unset / anything but `true` (current) | `noindex, nofollow` | `User-Agent: *` / `Disallow: /` |
| `true` **and** `NEXT_PUBLIC_SITE_URL` set (launch only) | `index, follow` (pages that set `noindex` stay noindex) | allow `/`, disallow private paths, `Sitemap:` line |

Both go through `indexingAllowed()` in `src/lib/seo/index.ts` and are read at request time
(`robots.ts` is `force-dynamic`; before this change robots.txt was prerendered at build), so the two
cannot disagree. **They must
be lifted together.** Lifting only one blocks indexing (`Disallow` stops crawling) or lets crawlers
fetch pages that still say `noindex`.

`/admin/**` and `/account/**` also send `X-Robots-Tag: noindex, nofollow` from `next.config.ts`,
independently of this switch.

## 6. Launch checklist (owner approval required)

Do not start until the owner has approved the public launch in writing.

1. [ ] Owner approval recorded in `DECISIONS.md` (date and approver).
2. [ ] `NEXT_PUBLIC_SITE_URL` set to the final `https://` origin in the production environment, then a
       fresh build. Check `/` for `<link rel="canonical" href="https://…">`.
3. [ ] Content source is `supabase` (not `demo`); no placeholder content is published
       (`isPlaceholder` rows, `[bracketed]` copy, sample products).
4. [ ] Biography, socials (`sameAs`), release, event and product data verified by management.
5. [ ] Default share image reviewed (`src/app/opengraph-image.tsx`). Note: the `seo.ogImage` setting exists in
       `SiteSettings` but no code reads it yet.
6. [ ] Photo and model releases on file for every published photo of a person.
7. [ ] Privacy policy and terms finalised (the drafts contain `[placeholders]`).
8. [ ] Set `ALLOW_INDEXING=true` and redeploy.
9. [ ] Verify on production:
       - `curl -s https://<domain>/robots.txt` shows `Allow: /` and the `Sitemap:` line;
       - `curl -s https://<domain>/ | grep robots` shows `index, follow`;
       - `/cart`, `/login`, `/account` still show `noindex`;
       - `/sitemap.xml` lists only real, published URLs on the production origin.
10. [ ] Validate JSON-LD for `/`, one release, one event and one product with the Rich Results Test and
        the Schema Markup Validator.
11. [ ] Submit the sitemap in Google Search Console and Bing Webmaster Tools (owner's accounts).
12. [ ] Record the launch in `DECISIONS.md` and `PROJECT_STATUS.md`.

Rollback: unset `ALLOW_INDEXING` (or set it to anything but `true`) and redeploy. Both switches turn
off together.
