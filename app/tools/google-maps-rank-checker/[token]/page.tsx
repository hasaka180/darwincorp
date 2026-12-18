import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ContactFooter from "@/components/ContactFooter";
import { PageBreadcrumbs } from "@/components/ExplorePage";
import MapsRankChecker from "@/components/tools/MapsRankChecker";
import { REPORT_PATH, TOKEN_RE } from "@/lib/maps/geo";
import styles from "@/components/ExplorePage.module.css";

// A visitor's own report: anyone with the link can open it, but it stays out of search results.
export const metadata: Metadata = { title: "Google Maps Ranking Report", robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!TOKEN_RE.test(token)) notFound();
  return <main className={styles.page}>
    <section className={styles.index} data-theme="light" style={{ minHeight: 0, paddingBottom: 32 }}>
      <PageBreadcrumbs items={[{ label: "Home", href: "/" }, { label: "Tools", href: "/tools" }, { label: "Google Maps Rank Checker", href: REPORT_PATH }, { label: "Report", href: `${REPORT_PATH}/${token}` }]} />
      <h1>Your Google Maps ranking</h1>
    </section>
    <section className={styles.section} data-theme="light" style={{ paddingTop: 0 }}><MapsRankChecker token={token} /></section>
    <ContactFooter />
  </main>;
}
