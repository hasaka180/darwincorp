import { getPublishedItems as getItems } from "@/lib/published-content";
import type { MetadataRoute } from "next";
import { itemType, type JournalPost } from "@/lib/cases";
import { SERVICES } from "@/lib/services";
import { SERVICE_PAGES } from "@/lib/content/services";
import { INDUSTRY_PAGES } from "@/lib/content/industries";
import { LOCATION_PAGES } from "@/lib/content/locations";
import { PRICING_PAGES, RESOURCE_PAGES } from "@/lib/content/resources";
import { JOURNAL_CATEGORIES } from "@/lib/content/journal";
import { ROLES } from "@/lib/careers";
import { TOOLS } from "@/lib/tools";

import { SITE_URL } from "@/lib/seo";

// Re-read content daily so new cases and journal posts appear without a deploy.
export const revalidate = 86400;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const roleRoutes: MetadataRoute.Sitemap = ROLES.map((role) => ({
    url: `${SITE_URL}/careers/${role.slug}`,
    lastModified: new Date(role.posted),
    changeFrequency: "weekly" as const,
    priority: 0.6,
  }));

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/services`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/business-growth-dubai`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/work`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/cases`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/journal`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE_URL}/contact`, changeFrequency: "yearly", priority: 0.7 },
    { url: `${SITE_URL}/careers`, changeFrequency: "weekly", priority: 0.6 },
    { url: `${SITE_URL}/privacy`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/terms`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/cookies`, changeFrequency: "yearly", priority: 0.3 },
  ];

  const serviceRoutes: MetadataRoute.Sitemap = [...SERVICES, ...SERVICE_PAGES].map((s) => ({
    url: `${SITE_URL}/services/${s.slug}`,
    changeFrequency: "monthly",
    priority: 0.9,
  }));

  // Content is in Appwrite; if it's unreachable the sitemap should still build
  // with the static routes rather than failing the whole page.
  let contentRoutes: MetadataRoute.Sitemap = [];
  try {
    const items = await getItems();
    contentRoutes = items.map((item) => {
      const isJournal = itemType(item) === "journal";
      const post = isJournal ? item as JournalPost : undefined;
      const date = post?.modified ?? post?.date;
      return {
        url: `${SITE_URL}/${isJournal ? "journal" : "cases"}/${item.slug}`,
        lastModified: date && Number.isFinite(Date.parse(date)) ? new Date(date) : undefined,
        changeFrequency: "monthly" as const,
        priority: 0.6,
      };
    });
  } catch {
    contentRoutes = [];
  }

  const newPaths = ["/industries", "/locations", "/pricing", "/start-a-project", "/tools",
    ...TOOLS.map(t => t.href),
    ...RESOURCE_PAGES.map(p => `/${p.slug}`),
    ...INDUSTRY_PAGES.map(p => `/industries/${p.slug}`),
    ...LOCATION_PAGES.map(p => `/locations/${p.slug}`),
    ...PRICING_PAGES.map(p => `/pricing/${p.slug}`),
    ...JOURNAL_CATEGORIES.map(p => `/journal/category/${p.slug}`),
  ];
  const addedRoutes: MetadataRoute.Sitemap = newPaths.map(path => ({ url: `${SITE_URL}${path}`, changeFrequency: "monthly", priority: 0.7 }));
  return [...new Map([...staticRoutes, ...roleRoutes, ...serviceRoutes, ...addedRoutes, ...contentRoutes].map(route => [route.url, route])).values()];
}
