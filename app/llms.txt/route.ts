import { TOOLS } from "@/lib/tools";
import { SERVICES } from "@/lib/services";
import { SERVICE_PAGES } from "@/lib/content/services";
import { INDUSTRY_PAGES } from "@/lib/content/industries";
import { LOCATION_PAGES } from "@/lib/content/locations";
import { PRICING_PAGES } from "@/lib/content/resources";
import { SITE_DESCRIPTION, SITE_URL } from "@/lib/seo";

/**
 * /llms.txt (llmstxt.org): a plain summary of who the studio is and which
 * pages matter, for AI assistants and answer engines. Built from the same
 * content as the pages so it can't drift from them.
 */
export const dynamic = "force-static";

const line = (title: string, path: string, about?: string) =>
  `- [${title}](${SITE_URL}${path})${about ? `: ${about}` : ""}`;

export function GET() {
  const body = [
    "# Darwin Corp",
    "",
    `> ${SITE_DESCRIPTION}`,
    "",
    "Studio: 6th Floor, Al Meydan Road, Nad Al Sheba 1, Dubai, UAE. Email hello@thedarwin.co, phone and WhatsApp +971 55 535 5897.",
    "Darwin Corp quotes each project from a written brief. To enquire, use the project brief form or the contact page below.",
    "",
    "## Enquire",
    line("Start a project", "/start-a-project", "share scope, budget and timeline for a proposal"),
    line("Contact", "/contact"),
    "",
    "## Services",
    ...SERVICES.map((s) => line(s.title, `/services/${s.slug}`, s.summary)),
    ...SERVICE_PAGES.map((p) => line(p.title, `/services/${p.slug}`, p.description)),
    "",
    "## Pricing",
    line("Pricing overview", "/pricing"),
    ...PRICING_PAGES.map((p) => line(p.title, `/pricing/${p.slug}`, p.description)),
    "",
    "## Free calculators",
    ...TOOLS.map(tool => line(tool.label, tool.href, tool.description)),
    "Compatible browser assistants can use darwin_website_estimate (AED) and darwin_ai_payback (USD) for read-only calculations. Neither submits a form.",
    "",
    "## Work",
    line("Portfolio", "/work", "selected branding and website projects"),
    line("Case studies", "/cases"),
    "",
    "## Industries",
    ...INDUSTRY_PAGES.map((p) => line(p.title, `/industries/${p.slug}`)),
    "",
    "## Locations",
    ...LOCATION_PAGES.map((p) => line(p.title, `/locations/${p.slug}`)),
    "",
    "## About",
    line("About the studio", "/about"),
    line("Process", "/process"),
    line("FAQ", "/faq"),
    "",
  ].join("\n");

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
