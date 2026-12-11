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
