-- =============================================================================
-- FIXERR MUSIC: DEVELOPMENT SEED (local `supabase db reset` only)
--
--   !!! NEVER RUN THIS AGAINST STAGING OR PRODUCTION !!!
--
-- Placeholder catalogue data only. Every row is is_placeholder = true, uses
-- "[Placeholder]" in its title, and names no real people, venues, partners,
-- achievements or streaming numbers. No customer or staff accounts are created.
-- Roles and permissions are NOT seeded here: they are reference data in
-- migration 20261210000200_core_auth.sql.
-- =============================================================================

-- Placeholder rows may be "published" in local development only. The guard trigger
-- refuses this anywhere the GUC is not set (production never sets it).
set fixerr.allow_placeholder_publish = 'on';

insert into public.artists (id, slug, name, bio, is_primary, published, is_placeholder) values
  ('00000000-0000-4000-a000-000000000001', 'placeholder-artist', '[Placeholder] Artist',
   '[Placeholder biography — replace with the management-approved biography.]', true, true, true);

insert into public.releases (id, slug, title, type, artist_id, artist, release_date, genre, description, visibility, published, is_placeholder) values
  ('00000000-0000-4000-a000-000000000101', 'placeholder-single', '[Placeholder] Single', 'single',
   '00000000-0000-4000-a000-000000000001', '[Placeholder] Artist', '2026-01-15', 'Placeholder genre',
   '[Placeholder release description.]', 'public', true, true),
  ('00000000-0000-4000-a000-000000000102', 'placeholder-ep', '[Placeholder] EP', 'ep',
   '00000000-0000-4000-a000-000000000001', '[Placeholder] Artist', '2026-03-01', 'Placeholder genre',
   '[Placeholder EP description.]', 'public', true, true),
  ('00000000-0000-4000-a000-000000000103', 'placeholder-vip-session', '[Placeholder] VIP session', 'unreleased',
   '00000000-0000-4000-a000-000000000001', '[Placeholder] Artist', '2026-04-01', 'Placeholder genre',
   '[Placeholder members-only release.]', 'vip', true, true),
  ('00000000-0000-4000-a000-000000000104', 'placeholder-draft', '[Placeholder] Unpublished draft', 'single',
   '00000000-0000-4000-a000-000000000001', '[Placeholder] Artist', '2026-06-01', null, null, 'public', false, true);

insert into public.albums (release_id, label, total_discs) values
  ('00000000-0000-4000-a000-000000000102', '[Placeholder] Label', 1);

insert into public.tracks (id, release_id, title, track_number, duration_sec, preview_url, is_placeholder) values
  ('00000000-0000-4000-a000-000000000201', '00000000-0000-4000-a000-000000000101', '[Placeholder] Track A', 1, 180, null, true),
  ('00000000-0000-4000-a000-000000000202', '00000000-0000-4000-a000-000000000102', '[Placeholder] Track B', 1, 200, null, true),
  ('00000000-0000-4000-a000-000000000203', '00000000-0000-4000-a000-000000000102', '[Placeholder] Track C', 2, 210, null, true);

insert into public.track_credits (track_id, artist_id, credit_name, role) values
  ('00000000-0000-4000-a000-000000000201', '00000000-0000-4000-a000-000000000001', '[Placeholder] Artist', 'primary_artist');

insert into public.videos (slug, title, category, video_url, published_at, description, visibility, published, is_placeholder) values
  ('placeholder-video', '[Placeholder] Video', 'official', '/media/placeholder-video.mp4', '2026-02-01',
   '[Placeholder video description.]', 'public', true, true);

insert into public.events (slug, title, starts_at, ends_at, venue, city, country, description, status, published, is_placeholder) values
  ('placeholder-event', '[Placeholder] Event', '2027-02-14 21:00-04', '2027-02-15 01:00-04', '[Placeholder venue]',
   '[Placeholder city]', '[Placeholder country]', '[Placeholder event — not a real booking.]', 'scheduled', true, true);

insert into public.services (slug, name, description, price_usd_cents, price_from, duration_label, bookable, active, sort_order, is_placeholder) values
  ('placeholder-mixing', '[Placeholder] Mixing', '[Placeholder service description.]', 15000, true, '[Placeholder] per song', true, true, 10, true),
  ('placeholder-production', '[Placeholder] Production', '[Placeholder service description.]', null, false, '[Placeholder]', true, true, 20, true);

-- Beat marketplace
insert into public.beat_licenses (id, key, name, deliverables, terms, is_exclusive, active, sort_order, is_placeholder) values
  ('00000000-0000-4000-a000-000000000301', 'basic_mp3', '[Placeholder] Basic MP3', 'MP3', '[Placeholder terms — pending legal review.]', false, true, 10, true),
  ('00000000-0000-4000-a000-000000000302', 'premium_wav', '[Placeholder] Premium WAV', 'WAV + MP3', '[Placeholder terms — pending legal review.]', false, true, 20, true),
  ('00000000-0000-4000-a000-000000000305', 'exclusive', '[Placeholder] Exclusive', 'WAV + stems', '[Placeholder terms — pending legal review.]', true, true, 50, true);

insert into public.beats (id, slug, title, bpm, musical_key, genre, mood, producer, file_path, status, is_placeholder) values
  ('00000000-0000-4000-a000-000000000401', 'placeholder-beat-one', '[Placeholder] Beat One', 96, 'A minor', 'Placeholder', 'Placeholder', '[Placeholder producer]', 'beats/placeholder-beat-one.zip', 'available', true),
  ('00000000-0000-4000-a000-000000000402', 'placeholder-beat-two', '[Placeholder] Beat Two', 140, 'C minor', 'Placeholder', 'Placeholder', '[Placeholder producer]', 'beats/placeholder-beat-two.zip', 'available', true);

insert into public.beat_prices (beat_id, license_id, price_usd_cents) values
  ('00000000-0000-4000-a000-000000000401', '00000000-0000-4000-a000-000000000301', 2999),
  ('00000000-0000-4000-a000-000000000401', '00000000-0000-4000-a000-000000000302', 4999),
  ('00000000-0000-4000-a000-000000000401', '00000000-0000-4000-a000-000000000305', 49999),
  ('00000000-0000-4000-a000-000000000402', '00000000-0000-4000-a000-000000000301', 2999),
  ('00000000-0000-4000-a000-000000000402', '00000000-0000-4000-a000-000000000305', 49999);

-- Merchandise
insert into public.products (id, slug, name, category, description, images, price_usd_cents, limited_edition, digital, file_path, active, is_placeholder) values
  ('00000000-0000-4000-a000-000000000501', 'placeholder-tee', '[Placeholder] T-shirt', 'tshirt', '[Placeholder product.]', '{}', 3000, false, false, null, true, true),
  ('00000000-0000-4000-a000-000000000502', 'placeholder-sample-pack', '[Placeholder] Sample pack', 'digital', '[Placeholder digital product.]', '{}', 1500, false, true, 'products/placeholder-sample-pack.zip', true, true);

insert into public.product_variants (id, product_id, name, sku, price_usd_cents) values
  ('00000000-0000-4000-a000-000000000511', '00000000-0000-4000-a000-000000000501', 'M', 'PH-TEE-M', null),
  ('00000000-0000-4000-a000-000000000512', '00000000-0000-4000-a000-000000000501', 'L', 'PH-TEE-L', null),
  ('00000000-0000-4000-a000-000000000513', '00000000-0000-4000-a000-000000000501', 'XXL', 'PH-TEE-XXL', 3500),
  ('00000000-0000-4000-a000-000000000521', '00000000-0000-4000-a000-000000000502', 'Download', 'PH-PACK-DL', null);

insert into public.inventory (variant_id, quantity, low_stock_threshold) values
  ('00000000-0000-4000-a000-000000000511', 10, 2),
  ('00000000-0000-4000-a000-000000000512', 5, 2),
  ('00000000-0000-4000-a000-000000000513', 2, 1);

insert into public.discount_codes (code, type, value, active, max_redemptions) values
  ('PLACEHOLDER10', 'percent', 10, true, 100);

-- Memberships (pricing/benefits are placeholders; paid plans not approved)
insert into public.membership_plans (id, key, tier, name, description, price_cents, interval, approved, active, sort_order, is_placeholder) values
  ('00000000-0000-4000-a000-000000000601', 'free', 'free', '[Placeholder] Free', '[Placeholder plan description.]', 0, null, true, true, 10, true),
  ('00000000-0000-4000-a000-000000000602', 'vip', 'vip', '[Placeholder] VIP', '[Placeholder plan description.]', 500, 'month', false, true, 20, true),
  ('00000000-0000-4000-a000-000000000603', 'all_access', 'all_access', '[Placeholder] All Access', '[Placeholder plan description.]', 1500, 'month', false, true, 30, true);

insert into public.membership_benefits (plan_id, label, sort_order) values
  ('00000000-0000-4000-a000-000000000601', '[Placeholder] Members newsletter', 10),
  ('00000000-0000-4000-a000-000000000602', '[Placeholder] Early previews', 10),
  ('00000000-0000-4000-a000-000000000603', '[Placeholder] Everything in VIP plus sessions', 10);

insert into public.exclusive_content (title, kind, required_tier, summary, body, published_at, published, is_placeholder) values
  ('[Placeholder] Members post', 'post', 'free', '[Placeholder teaser]', '[Placeholder member-only body]', '2026-05-01', true, true),
  ('[Placeholder] VIP preview', 'audio', 'vip', '[Placeholder teaser]', '[Placeholder VIP body]', '2026-05-02', true, true);

insert into public.pages (slug, title, published, is_placeholder) values
  ('about', '[Placeholder] About', true, true);

insert into public.navigation_items (menu, label, href, sort_order) values
  ('header', 'Music', '/music', 10), ('header', 'Events', '/events', 20), ('header', 'Shop', '/shop', 30);

insert into public.website_settings (key, value) values
  ('page:about', '{"body": "[Placeholder about page — replace with approved copy.]", "reviewed": false}'),
  ('currency', '{"default": "USD", "xcgPerUsd": 1.79}');

reset fixerr.allow_placeholder_publish;
