import Link from "next/link";
import { ExploreIndex } from "@/components/ExplorePage";
import { TOOLS, UPCOMING_TOOLS } from "@/lib/tools";
import { pageMetadata } from "@/lib/seo";
import styles from "@/components/ExplorePage.module.css";

export const metadata = pageMetadata(
  "Free Tools for Websites and Brands",
  "Free tools from Darwin Corp: check your Google Maps ranking in Dubai, estimate a website budget, or see whether AI would pay for itself. No sign-up.",
  "/tools",
);

export default function Page() {
  return <ExploreIndex title="Tools" heading="Check your ranking, plan a website or weigh an AI investment." description="See where your business ranks on Google Maps, estimate your website budget in AED, or compare AI payback scenarios in US dollars. All three are free to use without signing up." path="/tools" links={TOOLS}>
    <p className={styles.lead} style={{ marginTop: 40 }}>Want assistants to use a calculator on your site? <Link className={styles.textLink} href="/services/webmcp">Explore WebMCP integration ↗</Link></p>
    <p className={styles.lead} style={{ marginTop: 40 }}>Coming next: {UPCOMING_TOOLS.join(" and ")}.</p>
  </ExploreIndex>;
}
