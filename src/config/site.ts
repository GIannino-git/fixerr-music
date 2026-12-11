/**
 * Default site configuration.
 *
 * Everything here is a DEFAULT. Management overrides these values from
 * Admin → System settings (stored in the `website_settings` table). Values in
 * [square brackets] are placeholders that must be replaced with verified
 * information before launch. Never put unverified claims here.
 */

export type FeatureKey =
  | "music"
  | "videos"
  | "events"
  | "booking"
  | "studio"
  | "beats"
  | "shop"
  | "membership"
  | "exclusive"
  | "giveaways"
  | "collaborations"
  | "pressKit";

export type FeatureFlags = Record<FeatureKey, boolean> & {
  /** Paid membership tiers may only be enabled after management approves benefits and pricing. */
  paidMembership: boolean;
  /** Live payment capture. Must remain false until a provider is contracted and approved. */
  livePayments: boolean;
};

export type SocialPlatform =
  | "instagram"
  | "tiktok"
  | "youtube"
  | "spotify"
  | "appleMusic"
  | "youtubeMusic"
  | "soundcloud"
  | "audiomack"
  | "deezer"
  | "tidal";

export type SiteSettings = {
  artistName: string;
  brandName: string;
  heroHeadline: string;
  heroSubheadline: string;
  shortBio: string;
  managementEmail: string;
  bookingEmail: string;
  whatsapp: string;
  baseCountry: string;
  socials: Partial<Record<SocialPlatform, string>>;
  instagramPostUrls: string[];
  latestVideoYoutubeId: string;
  features: FeatureFlags;
  currency: {
    default: "USD" | "XCG";
    /** XCG per 1 USD. The Caribbean guilder is pegged at 1.79 to the USD; confirm before launch. */
    xcgPerUsd: number;
  };
  epk: {
    /** Only list achievements that management has verified, with a source. */
    achievements: { text: string; source: string }[];
    technicalRider: string;
    hospitalityRider: string;
    pressKitPdfUrl: string;
    managementContact: string;
  };
  /** Default search/share metadata (Admin → Website content). Empty = generated defaults. */
  seo?: { title?: string; description?: string; ogImage?: string };
  shipping: {
    localPickup: boolean;
    localPickupAddress: string;
    localDeliveryUsd: number;
    internationalShippingUsd: number;
    shipsInternationally: boolean;
  };
};

export const defaultSettings: SiteSettings = {
  artistName: "FIXERR",
  brandName: "FIXERR MUSIC",
  heroHeadline: "More than music. It's a movement.",
  heroSubheadline: "[Editable subheadline — add a verified one-line artist statement in Admin → Homepage]",
  shortBio:
    "[Placeholder biography. Replace with the official FIXERR MUSIC biography approved by management in Admin → Artist biography.]",
  managementEmail: "",
  bookingEmail: "",
  whatsapp: "",
  baseCountry: "[Country — confirm]",
  socials: {
    // The only verified public profile supplied by management:
    instagram: "https://www.instagram.com/fixerrmusic/",
  },
  instagramPostUrls: [],
  latestVideoYoutubeId: "",
  features: {
    music: true,
    videos: true,
    events: true,
    booking: true,
    studio: true,
    beats: true,
    shop: true,
    membership: true,
    exclusive: true,
    giveaways: true,
    collaborations: true,
    pressKit: true,
    paidMembership: false,
    livePayments: false,
  },
  currency: { default: "USD", xcgPerUsd: 1.79 },
  epk: {
    achievements: [],
    technicalRider: "[Technical rider pending — stage plot, input list, monitor and DJ/backline requirements.]",
    hospitalityRider: "[Hospitality rider pending — travel, accommodation, dressing room and catering requirements.]",
    pressKitPdfUrl: "",
    managementContact: "",
  },
  shipping: {
    localPickup: true,
    localPickupAddress: "[Pickup address — confirm]",
    localDeliveryUsd: 0,
    internationalShippingUsd: 0,
    shipsInternationally: false,
  },
};

export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

export type NavItem = { href: string; labelKey: string; feature?: FeatureKey };

export const primaryNav: NavItem[] = [
  { href: "/music", labelKey: "nav.music", feature: "music" },
  { href: "/videos", labelKey: "nav.videos", feature: "videos" },
  { href: "/events", labelKey: "nav.events", feature: "events" },
  { href: "/about", labelKey: "nav.about" },
  { href: "/studio", labelKey: "nav.studio", feature: "studio" },
  { href: "/beats", labelKey: "nav.beats", feature: "beats" },
  { href: "/shop", labelKey: "nav.shop", feature: "shop" },
  { href: "/membership", labelKey: "nav.membership", feature: "membership" },
];

export const secondaryNav: NavItem[] = [
  { href: "/booking", labelKey: "nav.booking", feature: "booking" },
  { href: "/collaborations", labelKey: "nav.collaborations", feature: "collaborations" },
  { href: "/exclusive", labelKey: "nav.exclusive", feature: "exclusive" },
  { href: "/giveaways", labelKey: "nav.giveaways", feature: "giveaways" },
  { href: "/press-kit", labelKey: "nav.pressKit", feature: "pressKit" },
  { href: "/contact", labelKey: "nav.contact" },
];

export const legalNav: NavItem[] = [
  { href: "/privacy", labelKey: "nav.privacy" },
  { href: "/terms", labelKey: "nav.terms" },
];
