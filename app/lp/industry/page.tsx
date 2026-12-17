import type { Metadata } from "next";
import Link from "next/link";
import ContactFooter from "@/components/ContactFooter";
import AiProfitCalculator from "@/components/tools/AiProfitCalculator";
import { pageMetadata } from "@/lib/seo";
import { PROCESS, TOOLS, usd } from "@/lib/tools/ai-profit";
import styles from "@/components/ExplorePage.module.css";

/**
 * "Darwin for Industry": the landing page for established, often regional businesses outside
 * the UAE (Australia, New Zealand, North America, Finland), reached from Outreach emails and ads
 * rather than search, so it stays out of the index like the other /lp pages.
 */
export const metadata: Metadata = {
  ...pageMetadata("Darwin for Industry | AI for enquiries and quotes",
    "Estimate the value of recovering missed enquiries, following up quotes and automating repetitive tasks for your business.", "/lp/industry"),
  robots: { index: false, follow: true },
};

const LEAKS = [
  { problem: "Calls and emails missed after hours or on busy days", fix: "An enquiry assistant that answers, collects the details and books the callback" },
  { problem: "Quotes sent and never followed up", fix: "Follow-up that chases every open quote on time, in your voice" },
  { problem: "Quotes that take days to prepare", fix: "A quotation tool that collects the right details first and drafts the quote" },
  { problem: "Customers ringing to ask what's in stock", fix: "A searchable catalogue and stock list customers can use themselves" },
  { problem: "Orders and forms re-typed between systems", fix: "Workflow automation connected to the software you already use" },
  { problem: "Past customers who quietly stopped buying", fix: "Reactivation based on your own sales history and their consent" },
];

const BUILDS = [
  { title: "Enquiry assistant", body: "Answers calls, chats and forms around the clock, sorts what's urgent and hands your team a clean summary.", from: TOOLS.enquiries.build.low },
  { title: "Quotation system", body: "Collects dimensions, quantities and delivery details up front, drafts the quote and follows it up.", from: TOOLS.quotes.build.low },
  { title: "Interactive product catalogue", body: "Turns PDF brochures and price lists into search, comparison and enquiry by product.", from: 3500 },
  { title: "Website modernisation", body: "A fast, clear website that wins the enquiry, built around how your customers actually buy.", from: 4500 },
  { title: "Multilingual sales assistant", body: "Product answers and enquiries in your customers' languages, for dealers and export markets.", from: 5000 },
  { title: "3D product configurator", body: "Customers build and see their own machine, trailer or building before they ask for a price.", from: 6500 },
];

const FOR = ["Machinery dealers and manufacturers", "Freight and logistics", "Building and timber supplies", "Fabrication and engineering",
  "Food producers and exporters", "Trades and service businesses"];

export default function Page() {
  return <main className={styles.page}>
    <section className={styles.index} data-theme="light" style={{ minHeight: 0 }}>
      <span className={styles.eyebrow}>Darwin for Industry</span>
      <h1>What if AI paid for itself?</h1>
      <p className={styles.lead}>We help established businesses recover missed enquiries, follow up every quote and take repetitive work off their team. We start by finding where your business is losing money, what AI could realistically improve, and how quickly it would pay for itself.</p>
      <div className={styles.actions}>
        <a className={styles.button} href="#calculator">Run your numbers <span aria-hidden="true">↓</span></a>
        <Link className={styles.textLink} href="/start-a-project">Or tell us about your business ↗</Link>
      </div>
    </section>

    <section className={styles.dark} data-theme="dark">
      <div><span className={styles.eyebrow}>Where the money goes</span><h2>You already paid to win these customers.</h2>
        <p>Most businesses we talk to don&apos;t need more leads first. They need to stop losing the ones they already have: the call nobody picked up, the quote nobody chased, the hours spent re-typing the same order.</p></div>
      <ul className={styles.scope}>{LEAKS.map((l, i) => <li key={l.problem}><span>{String(i + 1).padStart(2, "0")}</span><div><strong>{l.problem}</strong><br />{l.fix}</div></li>)}</ul>
    </section>

    <section id="calculator" className={styles.section} data-theme="light">
      <div className={styles.sectionHead}><span className={styles.eyebrow}>Run your numbers</span><p className={styles.intro}>Try three scenarios using your own numbers. All amounts are in US dollars.</p></div>
      <AiProfitCalculator source="lp/industry" defaultCc="+1" />
    </section>

    <section className={styles.section} data-theme="light">
      <div className={styles.sectionHead}><span className={styles.eyebrow}>What we build</span><p className={styles.intro}>Practical tools, connected to the systems you already use.</p></div>
      <div className={styles.features}>{BUILDS.map((b, i) => <article key={b.title}>
        <span className={styles.number}>{String(i + 1).padStart(2, "0")}</span><h2>{b.title}</h2><p>{b.body}</p><p><strong>Example budget from {usd(b.from)}</strong></p>
      </article>)}</div>
      <p className={styles.lead} style={{ marginTop: 40 }}>These sample budgets are in US dollars. We quote the build, usage, subscriptions and any ongoing support separately.</p>
    </section>

    <section className={styles.section} data-theme="light">
      <div className={styles.sectionHead}><span className={styles.eyebrow}>How we work</span><p className={styles.intro}>Compare the first 90 days with your starting figures.</p></div>
      <div className={styles.features}>{PROCESS.map((f, i) => <article key={f.title}>
        <span className={styles.number}>{String(i + 1).padStart(2, "0")}</span><h2>{f.title}</h2><p>{f.body}</p>
      </article>)}</div>
    </section>

    <section className={styles.section} data-theme="light">
      <div className={styles.sectionHead}><span className={styles.eyebrow}>Who it&apos;s for</span><p className={styles.intro}>Independent and family businesses with real customers, real paperwork and 20 to 250 people.</p></div>
      <ul className={styles.scope} style={{ maxWidth: 760 }}>{FOR.map((f, i) => <li key={f} style={{ borderColor: "#d9d0d8" }}><span style={{ color: "#796579" }}>{String(i + 1).padStart(2, "0")}</span>{f}</li>)}</ul>
      <p className={styles.lead} style={{ marginTop: 40 }}>We work remotely with businesses in Australia, New Zealand, North America and Europe, on your time zone for calls and with everything in writing.</p>
    </section>

    <section className={styles.cta} data-theme="dark"><span className={styles.eyebrow}>Free assessment</span><h2>Find out what AI<br /><em>could earn you.</em></h2><a className={styles.button} href="#calculator">Run your numbers ↑</a></section>
    <ContactFooter hideCta />
  </main>;
}
