import type { MetadataRoute } from "next";
import { absoluteUrl, indexingAllowed } from "@/lib/seo";

// Read ALLOW_INDEXING at request time, like the robots <meta> in the root layout.
// Without this, robots.txt is prerendered at build and can disagree with the meta tag.
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  // Indexing stays OFF until management explicitly approves the public launch (ALLOW_INDEXING=true).
  // The robots <meta> in src/app/layout.tsx uses the same switch; see docs/SEO.md.
  if (!indexingAllowed()) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/account", "/api/", "/cart", "/checkout", "/login", "/register", "/exclusive", "/invite", "/forgot-password"] }],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
