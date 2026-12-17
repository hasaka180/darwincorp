import Link from "next/link";
import ContactFooter from "@/components/ContactFooter";
import StructuredData from "@/components/StructuredData";
import { PageBreadcrumbs } from "@/components/ExplorePage";
import AiProfitCalculator from "@/components/tools/AiProfitCalculator";
import { PROCESS, SCENARIOS, TOOLS, usd } from "@/lib/tools/ai-profit";
import { absoluteUrl, breadcrumbData, pageMetadata, SITE_URL } from "@/lib/seo";
import styles from "@/components/ExplorePage.module.css";

const PATH = "/tools/ai-profit-calculator";
const TITLE = "AI ROI Calculator for Small Businesses";
const DESCRIPTION = "Will AI pay for itself in your business? Estimate the profit from answering missed enquiries, following up quotes and automating admin, and how fast it pays back. Free, no sign-up.";

export const metadata = pageMetadata(TITLE, DESCRIPTION, PATH);

const pct = (n: number) => `${Math.round(n * 100)}%`;
const { cautious, expected, optimistic } = SCENARIOS;
const range = (k: keyof typeof TOOLS) => `${usd(TOOLS[k].build.low)}–${usd(TOOLS[k].build.high)}`;

// Answers quote the live assumptions, so they never drift from the calculator.
const FAQS = [
  { q: "How does the calculator work?", a: `It looks at three places established businesses lose money: enquiries that are missed or answered too late, quotes that are sent and never followed up, and hours spent on repetitive admin. For missed enquiries it assumes an assistant brings ${pct(cautious.recover)} (cautious), ${pct(expected.recover)} (expected) or ${pct(optimistic.recover)} (optimistic) of them back into your normal sales process, then applies your own conversion rate, average sale and margin.` },
  { q: "Why gross profit and not revenue?", a: "Because extra revenue isn't extra money in your pocket. A sale only adds what is left after the cost of the goods or the job, so every figure here is multiplied by your gross margin." },
  { q: "Why isn't staff time in the payback?", a: "Hours released are only cash if you cut those hours or put them to paid work. They are shown separately so the payback period is based on money you would actually see." },
  { q: "What does it cost to build?", a: `The example budgets are ${range("enquiries")} for an enquiry assistant, ${range("quotes")} for quotation follow-up and ${range("admin")} for workflow automation, plus modest monthly running costs for AI usage and hosting. Third-party subscriptions and optional support are excluded. Your proposal is quoted against the agreed scope.` },
  { q: "Is this a guarantee?", a: "No. These are illustrative scenarios based on your inputs and assumed recovery rates. The free assessment checks it against your real enquiries, quotes and processes first. If the numbers don't work, we'll say so before anything is built." },
];

export default function Page() {
  const crumbs = [{ label: "Home", href: "/" }, { label: "Tools", href: "/tools" }, { label: "AI Profit Calculator", href: PATH }];
  return <main className={styles.page}>
    <StructuredData data={breadcrumbData(crumbs)} />
    <StructuredData data={{ "@context": "https://schema.org", "@type": "WebApplication", name: "AI Profit Calculator", url: absoluteUrl(PATH), description: DESCRIPTION,
      applicationCategory: "BusinessApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: 0, priceCurrency: "USD" }, provider: { "@id": `${SITE_URL}/#organization` } }} />
    <StructuredData data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQS.map(f => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }} />

    <section className={styles.index} data-theme="light" style={{ minHeight: 0 }}>
      <PageBreadcrumbs items={crumbs} />
      <span className={styles.eyebrow}>Darwin Corp · Tools</span>
      <h1>What if AI paid for itself?</h1>
      <p className={styles.lead}>Replace the sample figures with your own to compare three estimates of monthly profit, time saved and payback. All amounts are in US dollars.</p>
    </section>

    <section className={styles.section} data-theme="light" style={{ paddingTop: 0 }}>
      <AiProfitCalculator />
    </section>

    <section className={styles.section} data-theme="light">
      <div className={styles.sectionHead}><span className={styles.eyebrow}>How we work</span><p className={styles.intro}>Measured against your own numbers, from the first week.</p></div>
      <div className={styles.features}>{PROCESS.map((f, i) => <article key={f.title}>
        <span className={styles.number}>{String(i + 1).padStart(2, "0")}</span><h2>{f.title}</h2><p>{f.body}</p>
      </article>)}</div>
    </section>

    <section className={styles.section} data-theme="light"><span className={styles.eyebrow}>Good questions</span><h2 className={styles.sectionTitle}>The numbers, explained.</h2>
      <div className={styles.faqs}>{FAQS.map(faq => <details key={faq.q}><summary>{faq.q}<span aria-hidden="true">+</span></summary><p>{faq.a}</p></details>)}</div>
    </section>

    <section className={styles.cta} data-theme="dark"><span className={styles.eyebrow}>Start with the numbers</span><h2>AI that earns<br /><em>its place.</em></h2><Link className={styles.button} href="/lp/industry">Darwin for established businesses ↗</Link></section>
    <ContactFooter hideCta />
  </main>;
}
