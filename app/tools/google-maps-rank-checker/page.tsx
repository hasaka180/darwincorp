import Link from "next/link";
import ContactFooter from "@/components/ContactFooter";
import StructuredData from "@/components/StructuredData";
import { PageBreadcrumbs } from "@/components/ExplorePage";
import MapsRankChecker from "@/components/tools/MapsRankChecker";
import { REPORT_PATH as PATH } from "@/lib/maps/geo";
import { absoluteUrl, breadcrumbData, pageMetadata, SITE_URL } from "@/lib/seo";
import styles from "@/components/ExplorePage.module.css";

const TITLE = "Free Google Maps Rank Checker for Dubai";
const DESCRIPTION = "See where your business ranks on Google Maps from 25 points around your Dubai address, and which competitors hold the top three. Free, no sign-up.";

export const metadata = pageMetadata(TITLE, DESCRIPTION, PATH);

const READING = [
  { title: "Top three", body: "When Google answers a local search with a map, it usually lists three businesses first. The share of locations where you're one of them is the figure to watch." },
  { title: "Distance", body: "Google weighs how close a business is to the person searching. Ranking first at your own door and nowhere 2 km away is common, and one search from your office won't show it." },
  { title: "Who's ahead", body: "The table shows who holds those places around you and how many reviews they have. That tells you who you're really competing with for this search." },
];

const FAQS = [
  { q: "How does the checker work?", a: "We find your public Google Maps listing, then run the search you choose from a grid of 25 points, 1 km apart, centred on your business. At each point we record your position and which businesses are in the top three. Points that fall in the sea are skipped." },
  { q: "Why is my ranking different on my own phone?", a: "Your phone searches from one place, and Google can also take your past activity into account. The checker searches from many places without your history, which is closer to what a new customer sees." },
  { q: "How accurate is it?", a: "Every number comes from a live Google Maps search made when you run the check. Rankings move with time, device and location, so treat it as a snapshot. If a search gets no answer, the map shows a question mark and we leave it out of your percentages." },
  { q: "What affects where I rank?", a: "Google says local results depend mainly on relevance, distance and prominence. You can't move your business closer to every customer, but you can improve your profile, categories, reviews and website. Nobody can guarantee a position." },
  { q: "Is it free?", a: "Yes, and you don't need an account. Each visitor can run two checks an hour and four a day. The same business and search within three days opens the earlier report." },
];

export default function Page() {
  const crumbs = [{ label: "Home", href: "/" }, { label: "Tools", href: "/tools" }, { label: "Google Maps Rank Checker", href: PATH }];
  return <main className={styles.page}>
    <StructuredData data={breadcrumbData(crumbs)} />
    <StructuredData data={{ "@context": "https://schema.org", "@type": "WebApplication", name: "Google Maps Rank Checker", url: absoluteUrl(PATH), description: DESCRIPTION,
      applicationCategory: "BusinessApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: 0, priceCurrency: "AED" }, provider: { "@id": `${SITE_URL}/#organization` } }} />
    <StructuredData data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQS.map(f => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }} />

    <section className={styles.index} data-theme="light" style={{ minHeight: 0, paddingBottom: 48 }}>
      <PageBreadcrumbs items={crumbs} />
      <span className={styles.eyebrow}>Darwin Corp · Tools</span>
      <h1>Where do you rank on Google Maps?</h1>
      <p className={styles.lead}>It depends where your customer is standing. This free checker searches from 25 points around your Dubai business and shows where you appear, and who appears instead.</p>
    </section>

    <section className={styles.section} data-theme="light" style={{ paddingTop: 0 }}>
      <MapsRankChecker />
      <p style={{ marginTop: 20, fontSize: 13, color: "#665c65" }}>No sign-up. See how we handle your data in our <Link href="/privacy" style={{ textDecoration: "underline", textUnderlineOffset: 4 }}>privacy policy</Link>.</p>
    </section>

    <section className={styles.section} data-theme="light">
      <div className={styles.sectionHead}><span className={styles.eyebrow}>Reading your map</span><p className={styles.intro}>One business can be first on its own street and invisible in the next district.</p></div>
      <div className={styles.features}>{READING.map(f => <article key={f.title}><h2>{f.title}</h2><p>{f.body}</p></article>)}</div>
    </section>

    <section className={styles.section} data-theme="light"><span className={styles.eyebrow}>Good questions</span><h2 className={styles.sectionTitle}>About the checker.</h2>
      <div className={styles.faqs}>{FAQS.map(faq => <details key={faq.q}><summary>{faq.q}<span aria-hidden="true">+</span></summary><p>{faq.a}</p></details>)}</div>
    </section>

    <section className={styles.cta} data-theme="dark"><span className={styles.eyebrow}>Local search</span><h2>Be the one<br /><em>they find first.</em></h2><Link className={styles.button} href="/start-a-project">Start a project ↗</Link></section>
    <ContactFooter hideCta />
  </main>;
}
