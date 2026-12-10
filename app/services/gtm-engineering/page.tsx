import type { Metadata } from "next";
import Link from "next/link";
import ContactFooter from "@/components/ContactFooter";
import StructuredData from "@/components/StructuredData";
import { CtaPanel, FaqBlock, MediaHero, Mix, ProcessPanel, Tag, pad } from "@/components/ww/Kit";
import GtmFlow from "@/components/gtm/GtmFlow";
import PixelScene from "@/components/ww/PixelScene";
import "@/components/gtm/gtm.css";
import { absoluteUrl, breadcrumbData, pageMetadata, SITE_URL } from "@/lib/seo";

// Bespoke page: excluded from app/services/[slug]. Visual language follows
// the homepage and /locations/worldwide (components/ww/Kit).
//
// Keyword plan from Semrush (US database, 2026-12-10; the UAE database shows
// next to no volume for the topic, so the page is written for a worldwide
// reader and mentions Dubai as where the studio is):
//   gtm engineering 1.3K (7.0K global) KD 18 · gtm engineer 2.9K KD 28
//   what is gtm engineering 320 · what is a gtm engineer 320
//   what is the best gtm engineering agency for b2b saas 170
//   what does a gtm engineering agency actually do 70 · go to market engineering 50
//   clay gtm engineer 140
// The results page is guides plus an AI Overview and a video, so the page
// answers "what is GTM engineering" in one plain sentence near the top and
// carries the film as a VideoObject.
const TITLE = "GTM Engineering Agency | Go-To-Market Engineering — Darwin Corp";
const DESCRIPTION =
  "GTM engineering agency building the data pipelines, AI agents and automated workflows behind your marketing and sales, with a person approving every step.";
const PATH = "/services/gtm-engineering";

export const metadata: Metadata = pageMetadata({ absolute: TITLE }, DESCRIPTION, PATH, "/assets/gtm/og.jpg");

const BUILDS = [
  { title: "Tracking & data pipelines", body: "Clean tracking on your website and ads, and pipelines that bring CRM, sales and campaign data into one place on a schedule.", chips: ["GA4", "Server-side tracking", "ETL"] },
  { title: "Warehouse & reporting", body: "A data model both teams agree on, with dashboards that follow a lead from first visit to closed deal and revenue.", chips: ["BigQuery", "Data model", "Dashboards"] },
  { title: "Lead enrichment & scoring", body: "Every new lead enriched with company and contact data, then scored against your ideal customer profile before anyone calls.", chips: ["Clay", "Enrichment", "ICP scoring"] },
  { title: "Routing & CRM automation", body: "Leads reach the right person in seconds, with context attached, follow-up tasks created and clean handoffs from marketing to sales.", chips: ["HubSpot", "Salesforce", "Lead routing"] },
  { title: "AI agents & content workflows", body: "Agents that research accounts, draft personalised outreach and content, and queue every piece for a person to approve.", chips: ["AI agents", "Personalisation", "Approval queue"] },
  { title: "Websites & lifecycle journeys", body: "Landing pages, forms and email journeys that respond to what a visitor has already done, designed and built by the same studio.", chips: ["Landing pages", "Email journeys", "A/B tests"], href: "/services/website-development" },
];

const STEPS = [
  { title: "Audit", body: "We map your funnel, tools and data: where leads come from, where they stall, and which tasks are still done by hand." },
  { title: "Design", body: "The system on paper: sources, data model, workflows, approval points and the numbers that will show it works." },
  { title: "Build", body: "Pipelines, warehouse, workflows and agents, built in stages and tested against real data before anything goes live." },
  { title: "Launch", body: "Switched on with people in the loop. Anything that reaches a customer passes an approval step first." },
  { title: "Improve", body: "We measure, report and refine. Results flow back into the system and shape the next round of work." },
];

const WHY = [
  { title: "Design and engineering in one team.", body: "The people who build your workflows also design websites, brands and content, so the system and the customer experience it produces match." },
  { title: "A person approves what customers see.", body: "Agents research, draft and suggest; your team decides. Approval steps are designed into the system, not added after something goes wrong." },
  { title: "Built in tools you own.", body: "We work in your accounts and your stack, document every workflow and hand over a system your team can run without us." },
  { title: "Measured from day one.", body: "Every workflow is tied to a number you care about: response time, qualified leads, pipeline created or revenue influenced." },
];

const FAQ = [
  { q: "What is GTM engineering?", a: "GTM engineering, short for go-to-market engineering, is the practice of building the systems that run marketing and sales: data pipelines, a central warehouse, automated workflows and AI agents, connected through APIs. The aim is one system that helps a business attract, convert and retain customers, instead of many disconnected tools and manual tasks." },
  { q: "What does a GTM engineer do?", a: "A GTM engineer combines marketing and sales knowledge with software engineering. Day to day that means connecting tools through APIs, enriching and scoring leads, automating routing and follow-up, building AI-assisted workflows and keeping the data behind them reliable." },
  { q: "What does a GTM engineering agency actually do?", a: "A GTM engineering agency designs and builds that system for you, without you hiring a full in-house team first. We audit your funnel and tools, design the data model and workflows, build and test them, add approval steps for anything customer-facing, then measure and improve the system over time." },
  { q: "How is GTM engineering different from RevOps or marketing operations?", a: "RevOps and marketing operations usually own processes, tools and reporting. GTM engineering overlaps with both but leans on code: APIs, data pipelines and AI agents that automate the work rather than document it. Many companies have both, with GTM engineers building what operations teams run." },
  { q: "Which tools do you work with?", a: "We build in the stack you already have wherever possible: CRMs such as HubSpot and Salesforce, enrichment tools such as Clay, analytics such as Google Analytics 4 and BigQuery, automation platforms such as n8n and Make, and AI models through their APIs. Any new tool is recommended in the proposal with the reason for it." },
  { q: "Will AI send messages to our customers on its own?", a: "No. Agents research, draft and suggest, but anything that reaches a customer passes a human approval step first. Which actions need approval, and who gives it, is agreed when the system is designed." },
  { q: "Is GTM engineering only for B2B SaaS companies?", a: "It started in B2B software, but the same approach works for any business that wins customers online: service firms, property developers, e-commerce brands and agencies. The parts change; the idea of one connected, measurable system stays the same." },
  { q: "Do you work with companies outside Dubai and the UAE?", a: "Yes. Our studio is in Dubai and we work with teams worldwide, remotely, with agreed review windows across time zones." },
  { q: "How much does GTM engineering cost?", a: "It depends on how many sources, workflows and tools are involved. Every project starts with a short discovery call and receives a written proposal with a fixed scope, so you know the cost before any build begins." },
];

const CRUMBS = [{ label: "Home", href: "/" }, { label: "Services", href: "/services" }, { label: "GTM engineering", href: PATH }];

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Service",
      name: "GTM Engineering",
      alternateName: "Go-to-market engineering",
      serviceType: "GTM engineering",
      description: DESCRIPTION,
      url: `${SITE_URL}${PATH}`,
      areaServed: "Worldwide",
      provider: { "@id": `${SITE_URL}/#organization` },
      hasOfferCatalog: {
        "@type": "OfferCatalog",
        name: "GTM engineering services",
        itemListElement: BUILDS.map((b) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: b.title, description: b.body } })),
      },
    },
    {
      "@type": "VideoObject",
      name: "GTM engineering, explained in 93 seconds",
      description: "A short film from Darwin Corp on go-to-market engineering: pipelines bring data into one warehouse, AI agents build the workflows, APIs put them to work, and a person approves anything before it reaches a customer.",
      thumbnailUrl: [absoluteUrl("/assets/gtm/film.jpg"), absoluteUrl("/assets/gtm/og.jpg")],
      contentUrl: absoluteUrl("/assets/gtm/film.mp4"),
      uploadDate: "2026-12-08T15:33:00+04:00",
      duration: "PT1M33S",
      inLanguage: "en",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    { "@type": "FAQPage", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
  ],
};

export default function GtmEngineeringPage() {
  return (
    <main className="ww">
      <StructuredData data={breadcrumbData(CRUMBS)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <MediaHero
        crumbs={CRUMBS}
        tag="Services / GTM engineering"
        serif="GTM engineering."
        display="Growth, by design."
        sub="A GTM engineering agency building the data, automation and AI systems behind marketing and sales, from Dubai for teams worldwide."
        body="Go-to-market engineering combines marketing, sales, data and software engineering into one system that helps a business attract, convert and retain customers. We design it, build it and keep a person in charge of everything that reaches a customer."
        scene={<PixelScene variant="gtm" />}
        service="GTM engineering"
        secondary={{ label: "See how it works", href: "#how-it-works" }}
      />

      {/* 01 Definition — the snippet-sized answer comes first. */}
      <section className="ww-sec ww-split" data-theme="light">
        <header className="reveal-up">
          <Tag>01 / Definition</Tag>
          <Mix serif="What is" pixel="GTM engineering?" />
          <p className="ww-serif">One engineered system instead of a pile of disconnected tasks.</p>
          <figure className="gtmp-figure">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/gtm/problem.webp" alt="A wall of clocks, each showing a different time" width={640} height={800} loading="lazy" decoding="async" />
            <figcaption>Most funnels run like this wall of clocks: every tool keeps its own time.</figcaption>
          </figure>
        </header>
        <div className="ww-prose reveal-up">
          <p className="gtmp-answer">
            <strong>GTM engineering</strong> (go-to-market engineering) is the practice of building the data pipelines, automations and AI workflows that run a company&apos;s marketing and sales, so attracting, converting and retaining customers works as one system rather than a chain of manual tasks.
          </p>
          <p className="ww-lead">Behind every campaign sit dozens of separate jobs: research, content, sales follow-up, reporting, and a lot of copying between tools. Each tool keeps its own version of the truth, so nobody sees the whole funnel and good leads go cold in the gaps.</p>
          <p>A <strong>GTM engineer</strong> joins those pieces up. They bring a marketer&apos;s sense of the customer and a software engineer&apos;s skills: connecting tools through APIs, modelling data and automating the repeatable work, so people spend their time on judgement, relationships and ideas.</p>
          <p>The role grew up in B2B software, where teams use tools such as Clay, HubSpot and Salesforce to automate research, outbound and lead routing. The same thinking works for any business that wins customers online, from service firms and property developers to e-commerce brands.</p>
          <p>The marketer is evolving, from operating tools to engineering growth. We help teams make that move, and we build the systems for those who would rather not build them in-house. It sits naturally beside our <Link href="/services/website-development">website development</Link> and <Link href="/services/ai-creatives">AI creative</Link> work.</p>
        </div>
      </section>

      {/* 02 The animated system diagram. */}
      <section className="ww-sec ww-sec--bleed" id="how-it-works">
        <div className="ww-panel ww-panel--bleed" data-theme="dark">
          <span className="ww-panel__glow" aria-hidden="true" />
          <header className="ww-head ww-head--dark reveal-up">
            <div>
              <Tag>02 / How it works</Tag>
              <Mix serif="One engineered" pixel="growth system." />
            </div>
            <div className="ww-stack">
              <p className="ww-body">Six stages running in a loop. Data comes in, AI finds what matters, workflows act on it, a person approves, and every result feeds the next decision.</p>
              <p className="ww-body">Tap any stage to stop the walkthrough and read about it.</p>
            </div>
          </header>
          <GtmFlow />
        </div>
      </section>

      {/* 03 What we build */}
      <section className="ww-sec gtmp-builds" data-theme="light">
        <header className="ww-head reveal-up">
          <div>
            <Tag>03 / What we build</Tag>
            <Mix serif="What a GTM engineer" pixel="builds for you" />
          </div>
          <p className="ww-body">Every system is different, but most are made from the same parts. We scope the ones your funnel needs and leave out the ones it doesn&apos;t.</p>
        </header>
        <ul className="ww-markets">
          {BUILDS.map((b, i) => (
            <li key={b.title} className="ww-market reveal-up">
              <span className="svx-market-n">{pad(i + 1)}</span>
              <h3 className="ww-market__name">{b.title}</h3>
              <p>{b.body}</p>
              {b.href && <Link href={b.href} className="ww-link" style={{ marginTop: 14 }}>Website development <span aria-hidden="true">→</span></Link>}
              <ul className="svx-chips">{b.chips.map((c) => <li key={c}>{c}</li>)}</ul>
            </li>
          ))}
        </ul>
      </section>

      {/* 04 The film */}
      <section className="ww-sec" data-theme="light" id="film">
        <div className="gtmp-film">
          <div className="gtmp-film__player reveal-up">
            <video controls playsInline preload="none" poster="/assets/gtm/film.jpg" aria-label="GTM engineering, explained in 93 seconds">
              <source src="/assets/gtm/film.mp4" type="video/mp4" />
            </video>
          </div>
          <div className="reveal-up">
            <Tag>04 / Watch</Tag>
            <Mix serif="GTM engineering" pixel="in 93 seconds." />
            <p className="ww-serif">A short film we made to explain the idea, with sound and captions.</p>
            <ol className="gtmp-steps">
              <li><span><strong>Pipelines</strong> bring data from websites, campaigns, customers and sales into one central warehouse.</span></li>
              <li><span><strong>AI coding agents</strong> analyse that data, find opportunities and build the workflows that act on them.</span></li>
              <li><span><strong>Through APIs</strong>, those workflows create content, qualify leads and support customer journeys.</span></li>
              <li><span><strong>A person approves</strong> anything before it reaches a customer, and every result informs the next decision.</span></li>
            </ol>
            <p className="ww-body" style={{ marginTop: 18 }}>
              The film is itself one of our <Link href="/services/ai-creatives">AI creatives</Link> projects: every shot was generated and graded in our studio.
            </p>
          </div>
        </div>
      </section>

      {/* 05 Process */}
      <ProcessPanel
        tag="05 / How we work"
        serif="From a messy funnel"
        pixel="to a working system."
        intro={["Five stages with a review at each one. Nothing customer-facing goes live until your team has seen it and signed it off."]}
        steps={STEPS}
      />

      {/* 06 Why Darwin */}
      <section className="ww-sec ww-split" data-theme="light">
        <header className="reveal-up">
          <Tag>06 / Why Darwin</Tag>
          <Mix serif="Engineering with" pixel="a studio's eye." />
          <p className="ww-serif">Four disciplines, one team.</p>
          <figure className="gtmp-figure">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/gtm/disciplines.webp" alt="Four sheer fabric panels in ivory and straw yellow overlapping into one form in a sunlit stone hall" width={640} height={800} loading="lazy" decoding="async" />
            <figcaption>Marketing, sales, data and software engineering, layered into one.</figcaption>
          </figure>
        </header>
        <ol className="svx-rows reveal-up">
          {WHY.map((w, i) => <li key={w.title}><span>{pad(i + 1)}</span><h3>{w.title}</h3><p>{w.body}</p></li>)}
        </ol>
      </section>

      <FaqBlock tag="07 / Good to know" items={FAQ} />

      <CtaPanel
        track="service_cta"
        tag="Growth, by design"
        serif="Engineer your"
        pixel="next stage of growth."
        line="Start with how leads reach you today."
        body={["Tell us which tools you use, where leads come from and where things slow down. A short brief is enough to start the conversation."]}
        service="GTM engineering"
        links={[{ label: "Website development", href: "/services/website-development" }, { label: "AI creatives", href: "/services/ai-creatives" }, { label: "Our process", href: "/process" }]}
      />

      <ContactFooter hideCta />
    </main>
  );
}

