export type Visibility = "public" | "free" | "vip" | "all_access";
export type ReleaseType = "single" | "album" | "ep" | "remix" | "collaboration" | "production" | "unreleased";

export type StreamingLink = { platform: string; url: string };

export type Track = {
  id: string;
  title: string;
  artist: string;
  releaseSlug: string;
  coverUrl?: string | null;
  /** Public preview audio. Only host audio the artist has permission to distribute. */
  previewUrl?: string | null;
  durationSec?: number | null;
  trackNumber?: number | null;
};

export type Release = {
  id: string;
  slug: string;
  title: string;
  type: ReleaseType;
  artist: string;
  featuring: string[];
  producers: string[];
  releaseDate: string;
  genre: string;
  description: string;
  coverUrl?: string | null;
  streamingLinks: StreamingLink[];
  youtubeId?: string | null;
  visibility: Visibility;
  isPlaceholder?: boolean;
  tracks: Track[];
};

export type VideoCategory = "official" | "live" | "studio" | "bts" | "interview" | "exclusive";
export type Video = {
  id: string;
  slug: string;
  title: string;
  category: VideoCategory;
  youtubeId?: string | null;
  videoUrl?: string | null;
  thumbnailUrl?: string | null;
  publishedAt: string;
  description: string;
  visibility: Visibility;
  isPlaceholder?: boolean;
};

export type EventItem = {
  id: string;
  slug: string;
  title: string;
  startsAt: string;
  endsAt?: string | null;
  venue: string;
  city: string;
  country: string;
  posterUrl?: string | null;
  ticketUrl?: string | null;
  description: string;
  status: "scheduled" | "cancelled" | "postponed";
  gallery: string[];
  isPlaceholder?: boolean;
};

export type Service = {
  id: string;
  slug: string;
  name: string;
  description: string;
  priceUsdCents?: number | null;
  priceFrom: boolean;
  durationLabel: string;
  exampleTrackIds: string[];
  portfolio: string[];
  bookable: boolean;
  active: boolean;
  isPlaceholder?: boolean;
};

export type BeatLicense = {
  id: string;
  key: "basic_mp3" | "premium_wav" | "trackout" | "unlimited" | "exclusive";
  name: string;
  deliverables: string;
  terms: string;
  isExclusive: boolean;
  active: boolean;
};

export type Beat = {
  id: string;
  slug: string;
  title: string;
  coverUrl?: string | null;
  previewUrl?: string | null;
  bpm: number;
  musicalKey: string;
  genre: string;
  mood: string;
  producer: string;
  status: "available" | "sold_exclusive" | "hidden";
  prices: { licenseId: string; priceUsdCents: number }[];
  isPlaceholder?: boolean;
};

export type ProductVariant = { id: string; name: string; sku: string; stock: number; priceUsdCents?: number | null };
export type Product = {
  id: string;
  slug: string;
  name: string;
  category: "tshirt" | "hoodie" | "cap" | "accessory" | "limited" | "digital";
  description: string;
  images: string[];
  priceUsdCents: number;
  variants: ProductVariant[];
  limitedEdition: boolean;
  digital: boolean;
  active: boolean;
  isPlaceholder?: boolean;
};

export type MembershipTier = {
  id: "free" | "vip" | "all_access";
  name: string;
  priceUsdCents: number;
  interval: "month" | "year";
  benefits: string[];
  /** Paid tiers stay unavailable until management approves benefits & pricing. */
  approved: boolean;
};

export type ExclusiveContent = {
  id: string;
  title: string;
  kind: "video" | "audio" | "post" | "livestream";
  requiredTier: "free" | "vip" | "all_access";
  summary: string;
  publishedAt: string;
};

export type Giveaway = {
  id: string;
  slug: string;
  title: string;
  prize: string;
  description: string;
  imageUrl?: string | null;
  startsAt: string;
  endsAt: string;
  eligibility: string;
  requirements: string[];
  rulesApprovedAt?: string | null;
  status: "draft" | "published" | "closed" | "winner_announced";
  winnerDisplayName?: string | null;
  membersOnly: boolean;
  isPlaceholder?: boolean;
};

export type Collaboration = {
  id: string;
  name: string;
  kind: "artist" | "producer" | "label" | "brand" | "sponsor" | "media";
  description: string;
  url?: string | null;
  imageUrl?: string | null;
  /** Only verified partnerships are published. */
  verified: boolean;
};
