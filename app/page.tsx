import Hero from "@/components/Hero";
import StatusWidget from "@/components/StatusWidget";
import StudioSection from "@/components/StudioSection";
import FeaturedWork, { type FeaturedItem } from "@/components/FeaturedWork";
import CoreServices from "@/components/CoreServices";
import WhatWeDo from "@/components/WhatWeDo";
import About from "@/components/About";
import Testimonials from "@/components/Testimonials";
import BestOfWeek from "@/components/BestOfWeek";
import ContactFooter from "@/components/ContactFooter";
import { getPublishedItems as getItems } from "@/lib/published-content";
import { itemType, type CaseStudy, type JournalPost } from "@/lib/cases";
import { byPostedDate, journalTopic } from "@/lib/content/journal";
import { SERVICES } from "@/lib/services";
import { KNOWS_ABOUT, MAPS_URL, ORGANIZATION_ID, SAME_AS, SITE_DESCRIPTION, SITE_URL, STUDIO_ADDRESS } from "@/lib/seo";

export const revalidate = 86400;


/**
 * Organization schema for the homepage. Gives Google an explicit site name,
 * logo and service list rather than leaving it to infer them, which is what
 * feeds the brand result in search.
 */
const ORG_LD = {
  "@context": "https://schema.org",
  "@type": "ProfessionalService",
  "@id": ORGANIZATION_ID,
  name: "Darwin Corp",
  url: SITE_URL,
  logo: `${SITE_URL}/icon.png`,
  image: `${SITE_URL}/opengraph-image.jpg`,
  description: SITE_DESCRIPTION,
  email: "hello@thedarwin.co",
  telephone: "+971555355897",
  // Same address as the site-wide Organization; two different addresses under
  // one @id read as conflicting facts about the business.
  address: STUDIO_ADDRESS,
  hasMap: MAPS_URL,
  areaServed: "Worldwide",
  knowsAbout: KNOWS_ABOUT,
  // Shared with the site-wide Organization schema so the two can't drift.
  sameAs: SAME_AS,
  hasOfferCatalog: {
    "@type": "OfferCatalog",
    name: "Services",
    itemListElement: SERVICES.map((s) => ({
      "@type": "Offer",
      itemOffered: {
        "@type": "Service",
        name: s.title,
        description: s.summary,
        url: `${SITE_URL}/services/${s.slug}`,
      },
    })),
  },
};

/**
 * Names the square Darwin card as the page's main image. Without it Google
 * picks its own search thumbnail from the <img> tags and landed on a client
 * logo from the logo wall; the wide og:image loses its title to the square
 * crop.
 */
const PAGE_LD = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  "@id": `${SITE_URL}/#webpage`,
  url: SITE_URL,
  name: "Creative Agency in Dubai | Branding & Web Design — Darwin Corp",
  about: { "@id": ORGANIZATION_ID },
  primaryImageOfPage: {
    "@type": "ImageObject",
    url: `${SITE_URL}/assets/darwin_thumb.webp`,
    width: 431,
    height: 431,
  },
};

export default async function Home() {
  const all = await getItems();
  // Only our own projects. Filtering on "sections" alone also caught type
  // 'case' — the studies we write about other studios' work — which then
  // filled a slot in a grid headed "Featured Work".
  const cases = all.filter((i): i is CaseStudy => itemType(i) === "work");
  // Featured items take the prominent slots; fill the rest to keep the grid full.
  const ordered = [...cases.filter((c) => c.featured), ...cases.filter((c) => !c.featured)];
  const journal = all.filter((item): item is JournalPost => item.type === "journal");
  // A newly featured web guide can take the lead slot when it is newer than the cost guide.
  const websiteGuide = journal
    .filter(post => post.slug === "website-design-cost-dubai" || (post.featured && journalTopic(post) === "website-design"))
    .sort(byPostedDate)[0];
  const posts = [
    websiteGuide,
    journal.find(post => post.slug === "brand-identity-cost-dubai"),
  ].filter((post): post is JournalPost => !!post);

  const featuredItems: FeaturedItem[] = ordered.slice(0, 6).map((c) => ({
    title: c.title,
    slug: c.slug,
    tags: c.services ?? [],
    cover: c.cover,
    accent: c.accent,
  }));

  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(ORG_LD) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(PAGE_LD) }}
      />
      <Hero />
      <StudioSection />
      <FeaturedWork items={featuredItems} />
      <CoreServices />
      <WhatWeDo />
      <About />
      <Testimonials />
      <BestOfWeek posts={posts} />
      <ContactFooter />
      <StatusWidget />
    </main>
  );
}
