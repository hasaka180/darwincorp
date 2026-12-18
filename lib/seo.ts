import type { Metadata } from "next";

/**
 * The one canonical origin for the whole site: canonical tags, og:url, the
 * sitemap, robots.txt and every JSON-LD @id are built from it.
 *
 * It is the apex because that is the host Netlify serves: since the move from
 * Vercel (Nov 2026) www.thedarwin.co 301s to thedarwin.co. The old default was
 * www, which left every canonical and sitemap URL pointing at a redirect.
 * If the primary domain is ever switched back to www in Netlify, set
 * NEXT_PUBLIC_SITE_URL to match rather than editing this line.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://thedarwin.co").replace(/\/$/, "");
export const ORGANIZATION_ID = `${SITE_URL}/#organization`;
export const absoluteUrl = (path: string) => new URL(path, `${SITE_URL}/`).href;

/**
 * Page metadata. Pass `{ absolute }` for a title that already names the brand,
 * so the layout template doesn't append " - Darwin Corp" a second time.
 */
export function pageMetadata(title: string | { absolute: string }, description: string, path: string, image = "/opengraph-image.jpg"): Metadata {
  // Social cards get the same text as <title>: the layout's template adds the
  // brand to plain titles, but it doesn't apply to og:title / twitter:title.
  const text = typeof title === "string" ? `${title} - Darwin Corp` : title.absolute;
  return {
    title, description, alternates: { canonical: path },
    openGraph: { type: "website", siteName: "Darwin Corp", locale: "en_AE", title: text, description, url: path, images: [{ url: image }] },
    twitter: { card: "summary_large_image", title: text, description, images: [image] },
  };
}
export function breadcrumbData(items: { label: string; href: string }[]) {
  return { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map((item, index) => ({
    "@type": "ListItem", position: index + 1, name: item.label, item: absoluteUrl(item.href),
  })) };
}
/**
 * JSON-LD pasted into the studio, made safe to publish. Returns the script
 * body, or null when there is nothing valid to emit.
 *
 * The case-study blocks were drafted from a template that used darwincorp.com
 * (not our domain) and left placeholders such as "[YYYY-MM-DD]" and
 * "[Fill from actual scope]". Published as-is they described a second Darwin
 * Corp on another site, and Semrush flagged them as invalid. So:
 *  - darwincorp.com URLs move to this site (/work/x becomes /cases/x), and a
 *    Darwin Organization becomes a reference to the site-wide one;
 *  - a bracketed URL is unwrapped; any other bracketed value is dropped, and a
 *    FAQ question left without an answer is dropped with it;
 *  - the output is re-serialised, so a stray "</script>" can't break the page.
 */
export function cleanStudioJsonLd(raw?: string | null): string | null {
  if (!raw || !raw.trim()) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  const foreign = /^https?:\/\/(?:www\.)?darwincorp\.com/i;
  const clean = (value: unknown): unknown => {
    if (typeof value === "string") {
      const placeholder = value.trim().match(/^\[(.*)\]$/s);
      if (placeholder) return /^https?:\/\//.test(placeholder[1]) ? placeholder[1] : undefined;
      if (!foreign.test(value)) return value;
      if (/^https?:\/\/(?:www\.)?darwincorp\.com\/?#organization$/i.test(value)) return ORGANIZATION_ID;
      return value.replace(foreign, SITE_URL).replace(`${SITE_URL}/work/`, `${SITE_URL}/cases/`);
    }
    if (Array.isArray(value)) {
      const items = value.map(clean).filter((v) => v !== undefined);
      return items.length ? items : undefined;
    }
    if (value && typeof value === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value)) {
        const c = clean(v);
        if (c !== undefined) out[k] = c;
      }
      // One definition of the studio lives in organizationData; repeating a
      // partial one here (locality only) contradicts it.
      if (out["@id"] === ORGANIZATION_ID && Object.keys(out).length > 1) return { "@id": ORGANIZATION_ID };
      if (out["@type"] === "Answer" && !out.text) return undefined;
      if (out["@type"] === "Question" && !out.acceptedAnswer) return undefined;
      if (out["@type"] === "FAQPage" && !out.mainEntity) return undefined;
      return out;
    }
    return value;
  };
  const result = clean(parsed);
  return result ? JSON.stringify(result).replace(/</g, "\\u003c") : null;
}

/** The studio address, shared by the Organization and JobPosting schemas. */
export const STUDIO_ADDRESS = {
  "@type": "PostalAddress",
  streetAddress: "6th Floor, Al Meydan Road, Nad Al Sheba 1, Nad Al Sheba",
  addressLocality: "Dubai",
  addressRegion: "Dubai",
  addressCountry: "AE",
} as const;

/**
 * How the studio describes itself everywhere: a global studio that is based in
 * Dubai, rather than a Dubai studio that also takes international work. Search
 * Console shows most of our visibility already comes from the US and UK, so
 * the site should stop telling Google we are local-only.
 */
export const SITE_DESCRIPTION =
  "Darwin Corp is a motion-driven creative studio based in Dubai, working with brands worldwide on interactive websites, brand identity and AI creative production.";

/**
 * The Google Maps listing, by its CID. Used as hasMap on the homepage
 * ProfessionalService (a Place), which plain Organization can't carry.
 */
export const MAPS_URL = "https://www.google.com/maps?cid=1099425387820048137";

/** Profiles that are the same entity as this domain, incl. the Business Profile. */
export const SAME_AS = [
  "https://www.instagram.com/thedarwin_co/",
  "https://www.facebook.com/thedarwincorp",
  "https://www.linkedin.com/company/darwinco/",
  "https://www.behance.net/darwincorp",
  // Dribbble (dribbble.com/darwin-corp) is left out until it has a shot:
  // an empty profile answers 404 to everyone signed out, crawlers included.
  // Agency directory profiles.
  "https://clutch.co/profile/darwin-corp",
  "https://www.sortlist.com/agency/darwin-corp-llcfz",
  "https://www.goodfirms.co/company/darwin-corp-llcfz",
  "https://www.designrush.com/agency/profile/darwin-corp-llcfz",
  "https://techbehemoths.com/company/darwin-corp-llcfz",
  "https://marketingdubai.ae/agencies/darwin-corp",
  // Verified Google Business Profile (Knowledge Graph id /g/11zwvrt4_b).
  "https://share.google/TFMGbkBayNXfyVpkP",
];

/** Capabilities, so the entity is understood by what it does, not just where. */
export const KNOWS_ABOUT = [
  "Interactive website design",
  "Custom web development",
  "Motion design",
  "Brand identity",
  "UI/UX design",
  "AI creative production",
  "GTM engineering",
  "Marketing automation",
  "WebGL and 3D web experiences",
];

/*
 * Rendered on every page under the same @id as the homepage's
 * ProfessionalService, so Google merges the two. It used to carry only the
 * address, leaving every page but the homepage with no service area or
 * profiles — two partial definitions of one entity.
 */
export const organizationData = {
  "@context": "https://schema.org", "@type": "Organization", "@id": ORGANIZATION_ID,
  // Raster and square: Google's logo guidelines want a format Google Images
  // indexes, at least 112px. Matches the homepage ProfessionalService.
  name: "Darwin Corp", url: SITE_URL, logo: absoluteUrl("/icon.png"),
  description: SITE_DESCRIPTION,
  email: "hello@thedarwin.co", telephone: "+971555355897",
  address: STUDIO_ADDRESS,
  areaServed: "Worldwide",
  knowsAbout: KNOWS_ABOUT,
  sameAs: SAME_AS,
};
