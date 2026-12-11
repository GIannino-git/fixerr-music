import type { Permission } from "@/lib/rbac";

export type FieldType = "text" | "textarea" | "number" | "money" | "date" | "datetime" | "select" | "boolean" | "url" | "tags" | "json" | "uuid";

export type FieldDef = {
  name: string; // database column
  label: string;
  type: FieldType;
  required?: boolean;
  options?: string[];
  help?: string;
  max?: number;
  /** Number fields: allowed range (defaults 0 to 1,000,000,000; SEC-09: no negatives unless set). */
  min?: number;
  maxValue?: number;
};

export type ResourceDef = {
  key: string;
  table: string;
  label: string;
  group: "Content" | "Music & media" | "Live" | "Commerce" | "Community" | "System";
  permission: Permission;
  fields: FieldDef[];
  listColumns: string[];
  orderBy: { column: string; ascending: boolean };
  readOnly?: boolean;
  allowDelete?: boolean;
  searchColumn?: string;
};

const visibility = ["public", "free", "vip", "all_access"];

export const resources: ResourceDef[] = [
  {
    key: "releases", table: "releases", label: "Music releases", group: "Music & media", permission: "music.manage",
    orderBy: { column: "release_date", ascending: false }, listColumns: ["title", "type", "release_date", "visibility", "published"], searchColumn: "title", allowDelete: true,
    fields: [
      { name: "title", label: "Title", type: "text", required: true, max: 200 },
      { name: "slug", label: "URL slug", type: "text", required: true, help: "lowercase-with-dashes", max: 80 },
      { name: "type", label: "Type", type: "select", required: true, options: ["single", "album", "ep", "remix", "collaboration", "production", "unreleased"] },
      { name: "artist", label: "Artist", type: "text", required: true },
      { name: "featuring", label: "Featured artists", type: "tags" },
      { name: "producers", label: "Producer credits", type: "tags" },
      { name: "release_date", label: "Release date", type: "date", required: true },
      { name: "genre", label: "Genre", type: "text" },
      { name: "description", label: "Description", type: "textarea", max: 5000 },
      { name: "cover_url", label: "Artwork URL", type: "url", help: "Upload in Media library, paste public URL" },
      { name: "streaming_links", label: "Streaming links", type: "json", help: '[{"platform":"spotify","url":"https://open.spotify.com/..."}] — official links only' },
      { name: "youtube_id", label: "Official video (YouTube ID or URL)", type: "text" },
      { name: "visibility", label: "Visibility", type: "select", options: visibility, required: true },
      { name: "published", label: "Published", type: "boolean" },
    ],
  },
  {
    key: "tracks", table: "tracks", label: "Music library (tracks)", group: "Music & media", permission: "music.manage",
    orderBy: { column: "created_at", ascending: false }, listColumns: ["title", "track_number", "release_id"], searchColumn: "title", allowDelete: true,
    fields: [
      { name: "release_id", label: "Release ID", type: "uuid", required: true },
      { name: "title", label: "Title", type: "text", required: true },
      { name: "artist", label: "Artist (if different)", type: "text" },
      { name: "track_number", label: "Track number", type: "number" },
      { name: "duration_sec", label: "Duration (seconds)", type: "number" },
      { name: "preview_url", label: "Public preview audio URL", type: "url", help: "Only audio the artist has permission to distribute. Use a short preview." },
      { name: "file_path", label: "Private file path (downloads bucket)", type: "text" },
    ],
  },
  {
    key: "videos", table: "videos", label: "Video library", group: "Music & media", permission: "videos.manage",
    orderBy: { column: "published_at", ascending: false }, listColumns: ["title", "category", "published_at", "visibility", "published"], searchColumn: "title", allowDelete: true,
    fields: [
      { name: "title", label: "Title", type: "text", required: true },
      { name: "slug", label: "Slug", type: "text", required: true },
      { name: "category", label: "Category", type: "select", options: ["official", "live", "studio", "bts", "interview", "exclusive"], required: true },
      { name: "youtube_id", label: "YouTube ID or URL", type: "text" },
      { name: "video_url", label: "Uploaded video URL (authorised)", type: "url" },
      { name: "thumbnail_url", label: "Thumbnail URL", type: "url" },
      { name: "published_at", label: "Date", type: "date", required: true },
      { name: "description", label: "Description", type: "textarea" },
      { name: "visibility", label: "Visibility", type: "select", options: visibility, required: true },
      { name: "published", label: "Published", type: "boolean" },
    ],
  },
  {
    key: "events", table: "events", label: "Events", group: "Live", permission: "events.manage",
    orderBy: { column: "starts_at", ascending: false }, listColumns: ["title", "starts_at", "city", "status", "published"], searchColumn: "title", allowDelete: true,
    fields: [
      { name: "title", label: "Title", type: "text", required: true },
      { name: "slug", label: "Slug", type: "text", required: true },
      { name: "starts_at", label: "Starts (Curaçao time)", type: "datetime", required: true },
      { name: "ends_at", label: "Ends (Curaçao time)", type: "datetime" },
      { name: "venue", label: "Venue", type: "text" },
      { name: "city", label: "City", type: "text" },
      { name: "country", label: "Country", type: "text" },
      { name: "poster_url", label: "Poster URL", type: "url" },
      { name: "ticket_url", label: "Ticket link", type: "url" },
      { name: "description", label: "Description", type: "textarea" },
      { name: "status", label: "Status", type: "select", options: ["scheduled", "postponed", "cancelled"], required: true },
      { name: "gallery", label: "Gallery image URLs", type: "tags" },
      { name: "published", label: "Published", type: "boolean" },
    ],
  },
  {
    key: "services", table: "services", label: "Studio services", group: "Commerce", permission: "content.manage",
    orderBy: { column: "sort_order", ascending: true }, listColumns: ["name", "price_usd_cents", "active"], allowDelete: true,
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "slug", label: "Slug", type: "text", required: true },
      { name: "description", label: "Description", type: "textarea" },
      { name: "price_usd_cents", label: "Price (USD)", type: "money", help: "Leave empty for 'price on request'. XCG is calculated from the configured rate." },
      { name: "price_from", label: "Show as 'from' price", type: "boolean" },
      { name: "duration_label", label: "Duration", type: "text" },
      { name: "example_track_ids", label: "Audio example track IDs", type: "tags" },
      { name: "portfolio", label: "Portfolio items", type: "tags" },
      { name: "bookable", label: "Accept quotation requests", type: "boolean" },
      { name: "active", label: "Active", type: "boolean" },
      { name: "sort_order", label: "Sort order", type: "number" },
    ],
  },
  {
    key: "beats", table: "beats", label: "Beat marketplace", group: "Commerce", permission: "music.manage",
    orderBy: { column: "created_at", ascending: false }, listColumns: ["title", "bpm", "genre", "status"], searchColumn: "title", allowDelete: false,
    fields: [
      { name: "title", label: "Title", type: "text", required: true },
      { name: "slug", label: "Slug", type: "text", required: true },
      { name: "cover_url", label: "Cover URL", type: "url" },
      { name: "preview_url", label: "Tagged preview URL (public)", type: "url" },
      { name: "file_path", label: "Deliverable path (private downloads bucket)", type: "text" },
      { name: "bpm", label: "BPM", type: "number", required: true },
      { name: "musical_key", label: "Key", type: "text" },
      { name: "genre", label: "Genre", type: "text" },
      { name: "mood", label: "Mood", type: "text" },
      { name: "producer", label: "Producer", type: "text" },
      { name: "status", label: "Status", type: "select", options: ["available", "hidden", "sold_exclusive"], required: true, help: "sold_exclusive is set automatically when an exclusive licence is paid." },
    ],
  },
  {
    key: "beat_prices", table: "beat_prices", label: "Beat prices", group: "Commerce", permission: "music.manage",
    orderBy: { column: "beat_id", ascending: true }, listColumns: ["beat_id", "license_id", "price_usd_cents"], allowDelete: true,
    fields: [
      { name: "beat_id", label: "Beat ID", type: "uuid", required: true },
      { name: "license_id", label: "Licence ID", type: "uuid", required: true },
      { name: "price_usd_cents", label: "Price (USD)", type: "money", required: true },
    ],
  },
  {
    key: "beat_licenses", table: "beat_licenses", label: "Beat licences", group: "Commerce", permission: "music.manage",
    orderBy: { column: "sort_order", ascending: true }, listColumns: ["name", "key", "is_exclusive", "active"],
    fields: [
      { name: "key", label: "Key", type: "select", options: ["basic_mp3", "premium_wav", "trackout", "unlimited", "exclusive"], required: true },
      { name: "name", label: "Name", type: "text", required: true },
      { name: "deliverables", label: "Deliverables", type: "text" },
      { name: "terms", label: "Licence terms (approved)", type: "textarea" },
      { name: "is_exclusive", label: "Exclusive", type: "boolean" },
      { name: "active", label: "Active", type: "boolean" },
      { name: "sort_order", label: "Sort order", type: "number" },
    ],
  },
  {
    key: "products", table: "products", label: "Merchandise", group: "Commerce", permission: "store.manage",
    orderBy: { column: "created_at", ascending: false }, listColumns: ["name", "category", "price_usd_cents", "active"], searchColumn: "name",
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "slug", label: "Slug", type: "text", required: true },
      { name: "category", label: "Category", type: "select", options: ["tshirt", "hoodie", "cap", "accessory", "limited", "digital"], required: true },
      { name: "description", label: "Description", type: "textarea" },
      { name: "images", label: "Image URLs", type: "tags" },
      { name: "price_usd_cents", label: "Price (USD)", type: "money", required: true },
      { name: "limited_edition", label: "Limited edition", type: "boolean" },
      { name: "digital", label: "Digital product", type: "boolean" },
      { name: "file_path", label: "Digital file path (private)", type: "text" },
      { name: "active", label: "Active", type: "boolean" },
    ],
  },
  {
    key: "product_variants", table: "product_variants", label: "Product variants", group: "Commerce", permission: "store.manage",
    orderBy: { column: "product_id", ascending: true }, listColumns: ["product_id", "name", "sku"], allowDelete: true,
    fields: [
      { name: "product_id", label: "Product ID", type: "uuid", required: true },
      { name: "name", label: "Variant (size / colour)", type: "text", required: true },
      { name: "sku", label: "SKU", type: "text", required: true },
      { name: "price_usd_cents", label: "Price override (USD)", type: "money" },
    ],
  },
  {
    key: "inventory", table: "inventory", label: "Inventory", group: "Commerce", permission: "store.manage",
    orderBy: { column: "variant_id", ascending: true }, listColumns: ["variant_id", "quantity", "low_stock_threshold"],
    fields: [
      { name: "variant_id", label: "Variant ID", type: "uuid", required: true },
      { name: "quantity", label: "Quantity on hand", type: "number", required: true },
      { name: "low_stock_threshold", label: "Low-stock alert at", type: "number" },
    ],
  },
  {
    key: "discount_codes", table: "discount_codes", label: "Discount codes", group: "Commerce", permission: "store.manage",
    orderBy: { column: "created_at", ascending: false }, listColumns: ["code", "type", "value", "active", "redemptions"], allowDelete: true,
    fields: [
      { name: "code", label: "Code (UPPERCASE)", type: "text", required: true },
      { name: "type", label: "Type", type: "select", options: ["percent", "fixed"], required: true },
      { name: "value", label: "Value (percent 1–100, or USD cents)", type: "number", required: true },
      { name: "active", label: "Active", type: "boolean" },
      { name: "starts_at", label: "Starts", type: "datetime" },
      { name: "ends_at", label: "Ends", type: "datetime" },
      { name: "min_subtotal_cents", label: "Minimum subtotal (USD cents)", type: "number" },
      { name: "max_redemptions", label: "Max redemptions", type: "number" },
    ],
  },
  {
    key: "membership_plans", table: "membership_plans", label: "Membership plans", group: "Community", permission: "memberships.manage",
    orderBy: { column: "sort_order", ascending: true }, listColumns: ["key", "name", "tier", "price_cents", "approved", "active"],
    // `approved` is deliberately not editable here (separation of duties): management approves
    // benefits and pricing, and paid plans also need the paidMembership flag (settings.manage + step-up).
    fields: [
      { name: "key", label: "Key (lowercase, e.g. vip_monthly)", type: "text", required: true, max: 40 },
      { name: "tier", label: "Access tier", type: "select", options: ["free", "vip", "all_access"], required: true },
      { name: "name", label: "Name", type: "text", required: true, max: 80 },
      { name: "description", label: "Description", type: "textarea", max: 2000 },
      { name: "price_cents", label: "Price (USD)", type: "money" },
      { name: "interval", label: "Billing interval", type: "select", options: ["month", "year"] },
      { name: "active", label: "Active", type: "boolean" },
      { name: "sort_order", label: "Sort order", type: "number" },
    ],
  },
  {
    key: "membership_benefits", table: "membership_benefits", label: "Membership benefits", group: "Community", permission: "memberships.manage",
    orderBy: { column: "sort_order", ascending: true }, listColumns: ["label", "plan_id", "active"], allowDelete: true,
    fields: [
      { name: "plan_id", label: "Plan ID", type: "uuid", required: true },
      { name: "label", label: "Benefit", type: "text", required: true, max: 200 },
      { name: "description", label: "Details", type: "textarea", max: 1000 },
      { name: "active", label: "Active", type: "boolean" },
      { name: "sort_order", label: "Sort order", type: "number" },
    ],
  },
  {
    key: "exclusive_content", table: "exclusive_content", label: "Exclusive content", group: "Community", permission: "memberships.manage",
    orderBy: { column: "published_at", ascending: false }, listColumns: ["title", "kind", "required_tier", "published"], searchColumn: "title", allowDelete: true,
    fields: [
      { name: "title", label: "Title", type: "text", required: true },
      { name: "kind", label: "Kind", type: "select", options: ["video", "audio", "post", "livestream"], required: true },
      { name: "required_tier", label: "Required tier", type: "select", options: ["free", "vip", "all_access"], required: true },
      { name: "summary", label: "Public teaser", type: "textarea" },
      { name: "body", label: "Member-only body", type: "textarea" },
      { name: "media_path", label: "Media path (private member-media bucket)", type: "text" },
      { name: "published_at", label: "Date", type: "date", required: true },
      { name: "published", label: "Published", type: "boolean" },
    ],
  },
  {
    key: "giveaways", table: "giveaways", label: "Giveaways", group: "Community", permission: "giveaways.manage",
    orderBy: { column: "ends_at", ascending: false }, listColumns: ["title", "status", "ends_at", "rules_approved_at"], searchColumn: "title",
    fields: [
      { name: "title", label: "Title", type: "text", required: true },
      { name: "slug", label: "Slug", type: "text", required: true },
      { name: "prize", label: "Prize", type: "text", required: true },
      { name: "description", label: "Description", type: "textarea" },
      { name: "image_url", label: "Artwork URL", type: "url" },
      { name: "starts_at", label: "Opens", type: "datetime", required: true },
      { name: "ends_at", label: "Closes", type: "datetime", required: true },
      { name: "eligibility", label: "Eligibility rules", type: "textarea", required: true },
      { name: "requirements", label: "Entry requirements", type: "tags" },
      { name: "members_only", label: "Members only", type: "boolean" },
      { name: "status", label: "Status", type: "select", options: ["draft", "published", "closed"], required: true, help: "Publishing requires rules approval by an administrator." },
    ],
  },
  {
    key: "collaborations", table: "collaborations", label: "Collaborations", group: "Content", permission: "messages.manage",
    orderBy: { column: "sort_order", ascending: true }, listColumns: ["name", "kind", "verified", "published"], searchColumn: "name", allowDelete: true,
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "kind", label: "Type", type: "select", options: ["artist", "producer", "label", "brand", "sponsor", "media"], required: true },
      { name: "description", label: "Description", type: "textarea" },
      { name: "url", label: "Link", type: "url" },
      { name: "image_url", label: "Logo/image URL", type: "url" },
      { name: "verified", label: "Partnership verified by management", type: "boolean", help: "Unverified entries are never shown publicly." },
      { name: "published", label: "Published", type: "boolean" },
      { name: "sort_order", label: "Sort order", type: "number" },
    ],
  },
  {
    key: "sponsors", table: "sponsors", label: "Sponsors", group: "Content", permission: "messages.manage",
    orderBy: { column: "created_at", ascending: false }, listColumns: ["name", "contract_start", "contract_end", "verified"], allowDelete: true,
    fields: [
      { name: "name", label: "Sponsor", type: "text", required: true },
      { name: "logo_url", label: "Logo URL", type: "url" },
      { name: "url", label: "Website", type: "url" },
      { name: "contract_start", label: "Contract start", type: "date" },
      { name: "contract_end", label: "Contract end", type: "date" },
      { name: "notes", label: "Internal notes", type: "textarea" },
      { name: "verified", label: "Contract verified", type: "boolean" },
    ],
  },
  {
    key: "translations", table: "translations", label: "Translations", group: "System", permission: "translations.manage",
    orderBy: { column: "key", ascending: true }, listColumns: ["key", "locale", "reviewed"], searchColumn: "key", allowDelete: true,
    fields: [
      { name: "key", label: "Key (e.g. hero.listen)", type: "text", required: true },
      { name: "locale", label: "Locale", type: "select", options: ["en", "pap", "nl", "es"], required: true },
      { name: "value", label: "Translation", type: "textarea", required: true },
      { name: "reviewed", label: "Reviewed by a native speaker (publish)", type: "boolean", help: "Only reviewed translations are shown on the website." },
    ],
  },
  {
    key: "contact_messages", table: "contact_messages", label: "Contact messages", group: "Community", permission: "messages.manage",
    orderBy: { column: "created_at", ascending: false }, listColumns: ["created_at", "kind", "name", "email", "subject", "status"], searchColumn: "email",
    fields: [{ name: "status", label: "Status", type: "select", options: ["new", "read", "replied", "archived"], required: true }],
  },
  {
    key: "newsletter_subscribers", table: "newsletter_subscribers", label: "Newsletter subscribers", group: "Community", permission: "newsletter.manage",
    orderBy: { column: "created_at", ascending: false }, listColumns: ["email", "locale", "status", "created_at"], searchColumn: "email",
    fields: [{ name: "status", label: "Status", type: "select", options: ["pending", "subscribed", "unsubscribed"], required: true }],
  },
  {
    key: "customers", table: "profiles", label: "Customers", group: "Commerce", permission: "users.view", readOnly: true,
    orderBy: { column: "created_at", ascending: false }, listColumns: ["email", "display_name", "status", "created_at"], searchColumn: "email", fields: [],
  },
];

export function getResource(key: string) {
  return resources.find((r) => r.key === key) ?? null;
}
