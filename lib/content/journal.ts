import type { JournalPost } from "@/lib/cases";
import { DEFAULT_ANSWERS, PRICES, SITE_TYPES, aed, estimate, formatRange } from "@/lib/tools/website-cost";
import guides from "./guides.json";

export const JOURNAL_CATEGORIES = [
  { slug: "brand-intelligence", title: "Brand intelligence", description: "Independent observations on brand strategy, visual language and digital experiences." },
  { slug: "website-design", title: "Website design", description: "Practical guides to planning, commissioning and improving a business website." },
  { slug: "branding", title: "Branding", description: "Identity, positioning and the decisions that make a brand consistent and recognisable." },
  { slug: "design-technology", title: "Design & technology", description: "A business perspective on development, content systems, motion and creative tools." },
];

// Studio categories are free text and can contain multiple topics separated by "/".
// Leave general news in the main journal if it doesn't fit a topic.
export function journalTopic(post: JournalPost) {
  const tags = post.category?.toLowerCase().split("/").map(tag => tag.trim()) ?? [];
  const has = (...names: string[]) => names.some(name => tags.includes(name));
  if (has("web design", "website design") || post.slug === "free-website-vs-agency-dubai") return "website-design";
  if (has("branding", "brand strategy", "personal brands")) return "branding";
  if (has("brand intelligence", "marketing", "digital culture", "creator economy") || post.slug === "darwin-corp-origin-story") return "brand-intelligence";
  if (has("design & technology", "creative technology", "ai & technology", "technology", "design")) return "design-technology";
}

const redesign = estimate({ ...DEFAULT_ANSWERS, project: "redesign", type: "business", pages: 12, copy: true });
const costGuides: Record<string, { excerpt: string; intro: string }> = {
  "website-design-cost-dubai": {
    excerpt: `Darwin’s Dubai website estimates start at ${aed(SITE_TYPES.starter.price.low)}. Compare a starter site, a business website and an online shop, then calculate your own budget.`,
    intro: `Here’s what we typically budget for website design and development at our Dubai studio.

- **Starter website, ${formatRange(SITE_TYPES.starter.price)}.** Up to five pages for a business that needs to explain its offer and take enquiries. An editable CMS adds ${aed(PRICES.cms)}.
- **Business website, ${formatRange(SITE_TYPES.business.price)}.** Ten to fifteen pages with a CMS so your team can publish services and projects.
- **Online shop, ${formatRange(SITE_TYPES.ecommerce.price)}.** Up to 100 products with a CMS. We quote larger catalogues separately.

These are Darwin estimates. The [website cost calculator](/tools/website-cost-calculator) lets you add Arabic, booking or copywriting and see how each choice changes the total.`,
  },
  "website-redesign-cost": {
    excerpt: `See how a 12-page website redesign in Dubai goes from ${formatRange(SITE_TYPES.business.price)} for the build to ${formatRange(redesign.total)} with new copy.`,
    intro: `For a 12-page business website with a CMS, Darwin estimates **${formatRange(SITE_TYPES.business.price)}** for a rebuild using your approved copy. Rewriting all 12 pages at ${aed(PRICES.copyPerPage)} per page adds ${aed(PRICES.copyPerPage * 12)}, bringing the estimate to **${formatRange(redesign.total)}**.

That example assumes one language and no new booking system. Use the [redesign calculator](/tools/website-cost-calculator) to compare options. We review content migration, redirects and existing integrations separately before quoting.`,
  },
  "brand-identity-cost-dubai": {
    excerpt: `Darwin’s logo essentials start at ${aed(PRICES.branding.essentials.price.low)}. See what a full identity includes and how to budget for a rollout in Dubai.`,
    intro: `At Darwin, **logo essentials start at ${aed(PRICES.branding.essentials.price.low)}**. You get a logo, colours, fonts and a one-page guide. This works when your positioning is clear and you need a consistent mark for a few uses.

**A full brand identity typically costs ${formatRange(PRICES.branding.full.price)}**. It includes strategy, a logo system, guidelines and key layouts. For example, if your team needs to brief several designers, those guidelines show how to use the identity across different formats. List any packaging, signage or website work separately so the quote covers the rollout you need.`,
  },
};

export const EDITORIAL_POSTS: JournalPost[] = guides.map(guide => ({
  type: "journal", slug: guide.slug, title: guide.title, excerpt: costGuides[guide.slug]?.excerpt ?? guide.excerpt,
  category: JOURNAL_CATEGORIES.find(c => c.slug === guide.category)!.title,
  date: "2026-09-22",
  modified: costGuides[guide.slug] ? "2026-12-12" : undefined,
  cover: ({ branding: "/video/brand-identity.png", "brand-intelligence": "/assets/motion/botanical.webp", "design-technology": "/video/ai-generative.jpg", "website-design": "/video/website.jpg" } as Record<string, string>)[guide.category],
  body: [costGuides[guide.slug]?.intro, guide.body].filter(Boolean).join("\n\n"),
}));

export function journalLinks(post: JournalPost) {
  const topic = journalTopic(post);
  const guide = guides.find(g => g.slug === post.slug);
  const links = guide?.related.map(([label, href]) => ({ label, href })) ?? [];
  if (topic === "website-design") {
    if (!guide) links.push({ label: "Website design and development in Dubai", href: "/services/website-development" });
    if (!post.body?.includes("/tools/website-cost-calculator")) {
      links.push({ label: "Calculate your website budget", href: "/tools/website-cost-calculator" });
    }
    links.push({ label: "See the Nadz Home Healthcare website project", href: "/cases/nadz-home-healthcare" });
  } else if (topic === "branding") {
    links.push({ label: "Explore the Nexera Robotics identity", href: "/cases/nexera-robotics" });
  }
  if (topic === "website-design" || topic === "branding") {
    links.push({ label: "Send us your project brief", href: "/start-a-project" });
  }
  return links;
}

// Newest first by posted date. The date is free text in the studio, so parse it
// rather than compare strings; posts without a readable date go last.
const postedAt = (p: Pick<JournalPost, "date">) => { const t = Date.parse(p.date ?? ""); return Number.isNaN(t) ? -Infinity : t; };
export const byPostedDate = (a: Pick<JournalPost, "date">, b: Pick<JournalPost, "date">) => postedAt(b) - postedAt(a);
