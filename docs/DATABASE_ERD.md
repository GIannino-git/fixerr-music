# Database ERD

Mermaid `erDiagram` per domain. The diagrams show only the key columns; [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) lists the rest.

## Auth, users, RBAC

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "id"
  PROFILES ||--o{ USER_ROLES : has
  ROLES ||--o{ USER_ROLES : granted
  ROLES ||--o{ ROLE_PERMISSIONS : includes
  PERMISSIONS ||--o{ ROLE_PERMISSIONS : in
  PROFILES ||--o| USER_PREFERENCES : has
  PROFILES ||--o{ USER_CONSENTS : records
  PROFILES ||--o{ USER_ADDRESSES : owns
  PROFILES ||--o{ ACCOUNT_STATUS_HISTORY : logs
  ROLES ||--o{ STAFF_INVITATIONS : offers
  PROFILES ||--o{ STAFF_INVITATIONS : invites
  PROFILES {
    uuid id PK
    text email
    text display_name
    text status
    text locale
  }
  ROLES { text key PK
    bool is_staff
    int rank }
  PERMISSIONS { text key PK }
  USER_ROLES { uuid user_id PK
    text role_key PK
    uuid granted_by }
  STAFF_INVITATIONS { uuid id PK
    text email
    text role_key FK
    text token_hash UK }
  AUDIT_LOGS { bigint id PK
    uuid actor_id "no FK"
    text action
    text entity }
```

## Memberships

```mermaid
erDiagram
  MEMBERSHIP_PLANS ||--o{ MEMBERSHIP_BENEFITS : lists
  MEMBERSHIP_PLANS ||--o{ SUBSCRIPTIONS : "subscribed via"
  PROFILES ||--o{ SUBSCRIPTIONS : holds
  EXCLUSIVE_CONTENT ||--o{ CONTENT_ACCESS : grants
  PROFILES ||--o{ CONTENT_ACCESS : receives
  SUBSCRIPTIONS ||--o{ PAYMENTS : "paid by"
  MEMBERSHIP_PLANS { uuid id PK
    text key UK
    text tier
    bigint price_cents }
  SUBSCRIPTIONS { uuid id PK
    uuid user_id FK
    uuid plan_id FK
    text tier
    text status }
  EXCLUSIVE_CONTENT { uuid id PK
    text required_tier
    text media_path }
```

## Music and media

```mermaid
erDiagram
  ARTISTS ||--o{ RELEASES : "primary artist"
  RELEASES ||--o| ALBUMS : extends
  RELEASES ||--o{ TRACKS : contains
  TRACKS ||--o{ TRACK_CREDITS : credits
  ARTISTS ||--o{ TRACK_CREDITS : credited
  PLAYLISTS ||--o{ PLAYLIST_TRACKS : orders
  TRACKS ||--o{ PLAYLIST_TRACKS : in
  RELEASES ||--o{ VIDEOS : "related"
  RELEASES ||--o{ STREAMING_LINKS : links
  TRACKS ||--o{ STREAMING_LINKS : links
  ARTISTS ||--o{ STREAMING_LINKS : links
  PROFILES ||--o{ MEDIA_ASSETS : uploads
  RELEASES { uuid id PK
    text slug UK
    text visibility
    bool published }
  TRACKS { uuid id PK
    uuid release_id FK
    text file_path }
```

## Events and bookings

```mermaid
erDiagram
  EVENTS ||--o{ EVENT_MEDIA : shows
  MEDIA_ASSETS ||--o{ EVENT_MEDIA : used
  SERVICES ||--o{ BOOKINGS : requested
  PROFILES ||--o{ BOOKINGS : makes
  BOOKINGS ||--o{ BOOKING_STATUS_HISTORY : logs
  BOOKINGS ||--o{ BOOKING_NOTES : "staff notes"
  BOOKINGS ||--o{ QUOTATIONS : quoted
  BOOKINGS ||--o{ BOOKING_AVAILABILITY : blocks
  EVENTS ||--o{ BOOKING_AVAILABILITY : blocks
  BOOKINGS { uuid id PK
    uuid user_id FK
    text status
    date event_date
    bigint quoted_amount_usd_cents }
  QUOTATIONS { uuid id PK
    text number UK
    text status
    bigint total_cents }
```

## E-commerce and beat marketplace

```mermaid
erDiagram
  PRODUCT_CATEGORIES ||--o{ PRODUCTS : "category (slug)"
  PRODUCTS ||--o{ PRODUCT_VARIANTS : has
  PRODUCT_VARIANTS ||--|| INVENTORY : stock
  PRODUCT_VARIANTS ||--o{ INVENTORY_MOVEMENTS : ledger
  ORDERS ||--o{ INVENTORY_MOVEMENTS : causes
  BEATS ||--o{ BEAT_PRICES : priced
  BEAT_LICENSES ||--o{ BEAT_PRICES : at
  PROFILES ||--o{ CARTS : owns
  CARTS ||--o{ CART_ITEMS : holds
  PROFILES ||--o{ ORDERS : places
  DISCOUNT_CODES ||--o{ ORDERS : applied
  ORDERS ||--o{ ORDER_ITEMS : contains
  ORDERS ||--o{ PAYMENTS : "paid by"
  ORDERS ||--o{ REFUNDS : refunded
  PAYMENTS ||--o{ REFUNDS : against
  ORDERS ||--o{ SHIPMENTS : shipped
  ORDER_ITEMS ||--o| BEAT_PURCHASES : licenses
  BEATS ||--o{ BEAT_PURCHASES : sold
  ORDER_ITEMS ||--o| DIGITAL_DOWNLOADS : entitles
  ORDERS { uuid id PK
    text number UK
    text status
    bigint total_usd_cents
    bigint total_cents
    char currency }
  PAYMENTS { uuid id PK
    text provider_event_id UK
    bigint amount_cents }
  BEAT_PURCHASES { uuid id PK
    uuid beat_id FK
    bool is_exclusive
    text status "unique per beat when exclusive and pending/active" }
```

## Marketing and site administration

```mermaid
erDiagram
  GIVEAWAYS ||--o{ GIVEAWAY_ENTRIES : receives
  GIVEAWAY_ENTRIES ||--o| GIVEAWAY_WINNERS : wins
  GIVEAWAYS ||--o{ GIVEAWAY_AUDIT : logs
  PROFILES ||--o{ GIVEAWAY_ENTRIES : enters
  PROFILES ||--o{ NEWSLETTER_SUBSCRIBERS : "optional link"
  PAGES ||--o{ PAGE_SECTIONS : composed
  NAVIGATION_ITEMS ||--o{ NAVIGATION_ITEMS : parent
  PROFILES ||--o{ NOTIFICATIONS : receives
  PROFILES ||--o{ WEBSITE_SETTINGS : "updated_by"
  CONTACT_MESSAGES { uuid id PK
    text kind
    text status }
  SPONSORS { uuid id PK }
  COLLABORATIONS { uuid id PK
    bool verified
    bool published }
  WEBSITE_SETTINGS { text key PK
    jsonb value
    bool is_public "generated" }
  ANALYTICS_EVENTS { bigint id PK
    text type
    text visitor_hash }
  RATE_LIMITS { text key PK }
```

## Phase C additions (migrations 20261212000100–000700)

`deleted_at` (soft delete) was added to releases, tracks, videos, events, services, products, product_variants, sponsors, collaborations, exclusive_content, media_assets, pages, page_sections, membership_benefits, beat_prices, discount_codes and beats. It is not repeated in every diagram.

```mermaid
erDiagram
  PROFILES ||--o{ PAGES : "published_by"
  PAGES ||--o{ PAGE_SECTIONS : composed
  PROFILES ||--o{ CONTENT_REVISIONS : "created_by"
  PAGES ||..o{ CONTENT_REVISIONS : "entity = pages (no FK)"
  PAGE_SECTIONS ||..o{ CONTENT_REVISIONS : "entity = page_sections (no FK)"
  NAVIGATION_ITEMS ||..o{ CONTENT_REVISIONS : "entity = navigation_items (no FK)"
  WEBSITE_SETTINGS ||..o{ CONTENT_REVISIONS : "entity = website_settings, CMS keys (no FK)"
  PROFILES ||--o{ SUBSCRIPTION_REQUESTS : requests
  PROFILES ||--o{ SUBSCRIPTION_REQUESTS : "decided_by"
  MEMBERSHIP_PLANS ||--o{ SUBSCRIPTION_REQUESTS : "for plan"
  SUBSCRIPTIONS ||--o| SUBSCRIPTION_REQUESTS : "fulfils"
  SUBSCRIPTIONS ||--o{ PAYMENTS : "manual.received"
  PAGES { uuid id PK
    text slug "unique where deleted_at is null"
    text status "draft | published"
    timestamptz publish_at "embargo"
    timestamptz published_at
    jsonb published_snapshot "what visitors see"
    uuid published_by FK
    timestamptz deleted_at }
  CONTENT_REVISIONS { uuid id PK
    text entity
    text entity_id "uuid or settings key"
    int version "unique per entity + entity_id; last 50 kept"
    jsonb snapshot
    uuid created_by FK
    text note }
  SUBSCRIPTION_REQUESTS { uuid id PK
    uuid user_id FK
    uuid plan_id FK
    text status "pending | approved | rejected"
    uuid decided_by FK
    uuid subscription_id FK }
  EMAIL_DELIVERIES { uuid id PK
    text template
    text to_hash "sha256(lower(email))"
    text to_masked
    text status "queued | sent | failed | bounced | suppressed"
    int attempts
    timestamptz next_attempt_at
    text related_entity "no FK"
    text related_id
    text idempotency_key "unique" }
  APP_ERRORS { bigint id PK
    text level
    text scope
    text code
    text message "redacted"
    text request_id
    text user_id_hash }
  MEDIA_ASSETS { uuid id PK
    text title
    text_array tags
    int width
    int height
    text thumbnail_path
    text checksum_sha256
    timestamptz replaced_at
    tsvector search "generated, GIN"
    timestamptz deleted_at }
  ORDERS { uuid id PK
    uuid client_request_id "unique where not null" }
  PAYMENTS { uuid id PK
    text provider "unique with provider_event_id"
    text provider_event_id }
  NEWSLETTER_SUBSCRIBERS { uuid id PK
    text confirm_token "legacy, nullable"
    text confirm_token_hash "unique"
    text unsubscribe_token_hash "unique"
    timestamptz unsubscribed_at }
  USER_PREFERENCES { uuid user_id PK
    bool email_membership_updates }
```
