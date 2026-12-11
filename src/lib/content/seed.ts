/**
 * DEMO PLACEHOLDER CONTENT.
 *
 * Used only when Supabase is not configured (local preview / automated tests).
 * Every record is flagged `isPlaceholder` and rendered with a visible
 * "Placeholder" tag. None of it describes real FIXERR MUSIC releases, events,
 * partners or achievements. Replace through the admin dashboard once Supabase
 * is connected.
 */
import type { BeatLicense, Beat, Collaboration, EventItem, ExclusiveContent, Giveaway, MembershipTier, Product, Release, Service, Video } from "./types";

const DEMO_AUDIO = "/audio/demo-tone.wav"; // generated test tone, see ASSET_LICENSES.md

function daysFromNow(n: number, hour = 21): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + n);
  d.setUTCHours(hour + 4, 0, 0, 0); // Curaçao is UTC-4
  return d.toISOString();
}

export const demoReleases: Release[] = [
  {
    id: "rel-1",
    slug: "placeholder-single-01",
    title: "Placeholder Single 01",
    type: "single",
    artist: "FIXERR",
    featuring: [],
    producers: ["[Producer credit]"],
    releaseDate: "2026-01-01",
    genre: "[Genre]",
    description: "Placeholder release. Replace the title, artwork, credits, audio preview and streaming links in Admin → Music releases.",
    coverUrl: null,
    streamingLinks: [],
    youtubeId: null,
    visibility: "public",
    isPlaceholder: true,
    tracks: [{ id: "trk-1", title: "Placeholder Single 01", artist: "FIXERR", releaseSlug: "placeholder-single-01", previewUrl: DEMO_AUDIO, durationSec: 6, trackNumber: 1 }],
  },
  {
    id: "rel-2",
    slug: "placeholder-ep",
    title: "Placeholder EP",
    type: "ep",
    artist: "FIXERR",
    featuring: ["[Featured artist]"],
    producers: ["[Producer credit]"],
    releaseDate: "2025-06-01",
    genre: "[Genre]",
    description: "Placeholder EP used to preview the discography layout.",
    coverUrl: null,
    streamingLinks: [],
    youtubeId: null,
    visibility: "public",
    isPlaceholder: true,
    tracks: [
      { id: "trk-2", title: "EP Track A", artist: "FIXERR", releaseSlug: "placeholder-ep", previewUrl: DEMO_AUDIO, durationSec: 6, trackNumber: 1 },
      { id: "trk-3", title: "EP Track B", artist: "FIXERR", releaseSlug: "placeholder-ep", previewUrl: DEMO_AUDIO, durationSec: 6, trackNumber: 2 },
      { id: "trk-4", title: "EP Track C", artist: "FIXERR", releaseSlug: "placeholder-ep", previewUrl: null, durationSec: null, trackNumber: 3 },
    ],
  },
  {
    id: "rel-3",
    slug: "placeholder-remix",
    title: "Placeholder Remix",
    type: "remix",
    artist: "FIXERR",
    featuring: [],
    producers: ["[Producer credit]"],
    releaseDate: "2024-11-15",
    genre: "[Genre]",
    description: "Placeholder remix entry.",
    coverUrl: null,
    streamingLinks: [],
    youtubeId: null,
    visibility: "public",
    isPlaceholder: true,
    tracks: [{ id: "trk-5", title: "Placeholder Remix", artist: "FIXERR", releaseSlug: "placeholder-remix", previewUrl: DEMO_AUDIO, durationSec: 6, trackNumber: 1 }],
  },
  {
    id: "rel-4",
    slug: "unreleased-preview",
    title: "Unreleased Preview",
    type: "unreleased",
    artist: "FIXERR",
    featuring: [],
    producers: [],
    releaseDate: "2026-12-31",
    genre: "[Genre]",
    description: "Members-only placeholder. Unreleased audio is served only to authorised All Access members.",
    coverUrl: null,
    streamingLinks: [],
    youtubeId: null,
    visibility: "all_access",
    isPlaceholder: true,
    tracks: [],
  },
];

export const demoVideos: Video[] = [
  { id: "vid-1", slug: "official-video-placeholder", title: "Official Video (Placeholder)", category: "official", youtubeId: null, publishedAt: "2026-01-01", description: "Add the official YouTube video ID in Admin → Videos.", visibility: "public", isPlaceholder: true },
  { id: "vid-2", slug: "live-performance-placeholder", title: "Live Performance (Placeholder)", category: "live", youtubeId: null, publishedAt: "2025-10-01", description: "Live performance placeholder.", visibility: "public", isPlaceholder: true },
  { id: "vid-3", slug: "studio-session-placeholder", title: "Studio Session (Placeholder)", category: "studio", youtubeId: null, publishedAt: "2025-08-01", description: "Studio session placeholder.", visibility: "public", isPlaceholder: true },
  { id: "vid-4", slug: "behind-the-scenes-placeholder", title: "Behind the Scenes (Placeholder)", category: "bts", youtubeId: null, publishedAt: "2025-05-01", description: "Behind-the-scenes placeholder.", visibility: "public", isPlaceholder: true },
  { id: "vid-5", slug: "vip-exclusive-placeholder", title: "VIP Exclusive (Placeholder)", category: "exclusive", youtubeId: null, publishedAt: "2025-04-01", description: "Visible to VIP members only.", visibility: "vip", isPlaceholder: true },
];

export const demoEvents: EventItem[] = [
  { id: "evt-1", slug: "upcoming-show-placeholder", title: "Upcoming Show (Placeholder)", startsAt: daysFromNow(30), venue: "[Venue]", city: "[City]", country: "[Country]", ticketUrl: null, description: "Placeholder event — publish real performances in Admin → Events.", status: "scheduled", gallery: [], isPlaceholder: true },
  { id: "evt-2", slug: "festival-placeholder", title: "Festival Slot (Placeholder)", startsAt: daysFromNow(75), venue: "[Venue]", city: "[City]", country: "[Country]", ticketUrl: null, description: "Placeholder festival appearance.", status: "scheduled", gallery: [], isPlaceholder: true },
  { id: "evt-3", slug: "past-show-placeholder", title: "Past Show (Placeholder)", startsAt: daysFromNow(-60), venue: "[Venue]", city: "[City]", country: "[Country]", ticketUrl: null, description: "Placeholder past performance.", status: "scheduled", gallery: [], isPlaceholder: true },
];

export const demoServices: Service[] = [
  ["beat-production", "Beat production", "Custom beats built around your sound."],
  ["recording-sessions", "Recording sessions", "Tracking sessions for vocals and instruments."],
  ["mixing", "Mixing", "Balanced, radio-ready mixes."],
  ["mastering", "Mastering", "Final loudness and polish for streaming."],
  ["songwriting", "Songwriting", "Topline and lyric writing collaboration."],
  ["vocal-production", "Vocal production", "Comping, tuning and vocal direction."],
  ["custom-instrumentals", "Custom instrumentals", "Bespoke instrumentals for artists and media."],
  ["arrangement", "Music arrangement", "Structure and arrangement for your song."],
  ["artist-development", "Artist development", "Creative direction and release planning."],
  ["commercial-production", "Commercial music production", "Music for brands, ads and content."],
].map(([slug, name, description], i) => ({
  id: `svc-${i + 1}`,
  slug,
  name,
  description: `${description} [Placeholder description — confirm scope with management.]`,
  priceUsdCents: null,
  priceFrom: true,
  durationLabel: "[Duration TBC]",
  exampleTrackIds: [],
  portfolio: [],
  bookable: true,
  active: true,
  isPlaceholder: true,
}));

export const demoBeatLicenses: BeatLicense[] = [
  { id: "lic-basic", key: "basic_mp3", name: "Basic MP3", deliverables: "Tagged-free MP3", terms: "[Licence terms pending legal review]", isExclusive: false, active: true },
  { id: "lic-premium", key: "premium_wav", name: "Premium WAV", deliverables: "MP3 + WAV", terms: "[Licence terms pending legal review]", isExclusive: false, active: true },
  { id: "lic-trackout", key: "trackout", name: "Trackout", deliverables: "MP3 + WAV + stems", terms: "[Licence terms pending legal review]", isExclusive: false, active: true },
  { id: "lic-unlimited", key: "unlimited", name: "Unlimited", deliverables: "MP3 + WAV + stems, unlimited streams", terms: "[Licence terms pending legal review]", isExclusive: false, active: true },
  { id: "lic-exclusive", key: "exclusive", name: "Exclusive", deliverables: "Full ownership transfer per agreement", terms: "[Exclusive licence terms pending legal review]", isExclusive: true, active: true },
];

export const demoBeats: Beat[] = [
  { id: "beat-1", slug: "placeholder-beat-one", title: "Placeholder Beat One", bpm: 96, musicalKey: "A minor", genre: "[Genre]", mood: "Dark", producer: "FIXERR", status: "available", previewUrl: DEMO_AUDIO, prices: [ { licenseId: "lic-basic", priceUsdCents: 2900 }, { licenseId: "lic-premium", priceUsdCents: 4900 }, { licenseId: "lic-trackout", priceUsdCents: 9900 }, { licenseId: "lic-unlimited", priceUsdCents: 19900 }, { licenseId: "lic-exclusive", priceUsdCents: 99900 } ], isPlaceholder: true },
  { id: "beat-2", slug: "placeholder-beat-two", title: "Placeholder Beat Two", bpm: 140, musicalKey: "F# minor", genre: "[Genre]", mood: "Energetic", producer: "FIXERR", status: "available", previewUrl: DEMO_AUDIO, prices: [ { licenseId: "lic-basic", priceUsdCents: 2900 }, { licenseId: "lic-premium", priceUsdCents: 4900 }, { licenseId: "lic-exclusive", priceUsdCents: 79900 } ], isPlaceholder: true },
  { id: "beat-3", slug: "placeholder-beat-sold", title: "Placeholder Beat (Sold Exclusive)", bpm: 88, musicalKey: "C major", genre: "[Genre]", mood: "Smooth", producer: "FIXERR", status: "sold_exclusive", previewUrl: DEMO_AUDIO, prices: [ { licenseId: "lic-basic", priceUsdCents: 2900 } ], isPlaceholder: true },
];

export const demoProducts: Product[] = [
  { id: "prd-1", slug: "logo-tee-sample", name: "Logo Tee (Sample)", category: "tshirt", description: "Sample product for previewing the store. Sample price — set real pricing in Admin → Merchandise.", images: [], priceUsdCents: 3000, limitedEdition: false, digital: false, active: true, isPlaceholder: true,
    variants: [ { id: "var-1", name: "S", sku: "TEE-S", stock: 5 }, { id: "var-2", name: "M", sku: "TEE-M", stock: 5 }, { id: "var-3", name: "L", sku: "TEE-L", stock: 0 } ] },
  { id: "prd-2", slug: "hoodie-sample", name: "Hoodie (Sample)", category: "hoodie", description: "Sample hoodie listing.", images: [], priceUsdCents: 6000, limitedEdition: false, digital: false, active: true, isPlaceholder: true,
    variants: [ { id: "var-4", name: "M", sku: "HOOD-M", stock: 3 }, { id: "var-5", name: "L", sku: "HOOD-L", stock: 3 } ] },
  { id: "prd-3", slug: "cap-sample", name: "Cap (Sample)", category: "cap", description: "Sample cap listing.", images: [], priceUsdCents: 2500, limitedEdition: true, digital: false, active: true, isPlaceholder: true,
    variants: [ { id: "var-6", name: "One size", sku: "CAP-OS", stock: 10 } ] },
  { id: "prd-4", slug: "digital-single-sample", name: "Digital Download (Sample)", category: "digital", description: "Sample digital product. Files are delivered through expiring signed links after payment.", images: [], priceUsdCents: 199, limitedEdition: false, digital: true, active: true, isPlaceholder: true,
    variants: [ { id: "var-7", name: "MP3 + WAV", sku: "DIG-1", stock: 9999 } ] },
];

export const demoTiers: MembershipTier[] = [
  { id: "free", name: "Free", priceUsdCents: 0, interval: "month", benefits: ["Newsletter", "Music announcements", "Public updates"], approved: true },
  { id: "vip", name: "VIP", priceUsdCents: 0, interval: "month", benefits: ["Exclusive videos", "Early music previews", "Behind-the-scenes content", "Merchandise discounts"], approved: false },
  { id: "all_access", name: "All Access", priceUsdCents: 0, interval: "month", benefits: ["Authorised unreleased music", "Private livestreams", "Exclusive studio sessions", "Priority event access where available", "Member-only giveaways"], approved: false },
];

export const demoExclusive: ExclusiveContent[] = [
  { id: "exc-1", title: "Welcome note (Placeholder)", kind: "post", requiredTier: "free", summary: "Free member welcome post.", publishedAt: "2026-01-01" },
  { id: "exc-2", title: "Studio diary (Placeholder)", kind: "video", requiredTier: "vip", summary: "VIP behind-the-scenes video.", publishedAt: "2026-01-01" },
  { id: "exc-3", title: "Unreleased demo (Placeholder)", kind: "audio", requiredTier: "all_access", summary: "All Access unreleased preview.", publishedAt: "2026-01-01" },
];

export const demoGiveaways: Giveaway[] = [
  { id: "gw-1", slug: "sample-giveaway", title: "Sample Giveaway", prize: "[Prize description]", description: "Preview of the giveaway module. Real giveaways are published only after management approves the rules.", startsAt: daysFromNow(-1), endsAt: daysFromNow(14), eligibility: "[Eligibility rules pending approval]", requirements: ["Valid email address", "One entry per person"], rulesApprovedAt: "2026-01-01T00:00:00Z", status: "published", membersOnly: false, isPlaceholder: true },
];

export const demoCollaborations: Collaboration[] = [];
