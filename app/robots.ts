import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Crawlers need access to paid landing pages to read their noindex tag.
        disallow: ["/studio", "/api/"],
      },
      {
        // Client logos kept surfacing as the homepage's search thumbnail.
        // Their alt text stays readable in the HTML; only image indexing is
        // blocked. A named group replaces "*" for that crawler, so the paths
        // above are repeated here.
        userAgent: "Googlebot-Image",
        allow: "/",
        disallow: ["/studio", "/api/", "/assets/logos/"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
