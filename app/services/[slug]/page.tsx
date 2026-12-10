import Link from "next/link";
import { notFound } from "next/navigation";
import ContactFooter from "@/components/ContactFooter";
import { SERVICES, getService } from "@/lib/services";
import { SERVICE_PAGES } from "@/lib/content/services";
import ExplorePage from "@/components/ExplorePage";
import StructuredData from "@/components/StructuredData";
import { pageMetadata, breadcrumbData, SITE_URL } from "@/lib/seo";

export function generateStaticParams() {
  // brand-identity, website-development and gtm-engineering have their own bespoke pages.
  const BESPOKE = ["brand-identity", "website-development", "gtm-engineering"];
  return [...SERVICES.filter((s) => !BESPOKE.includes(s.slug)), ...SERVICE_PAGES].map((s) => ({
    slug: s.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = SERVICE_PAGES.find(p => p.slug === slug);
  if (page) return pageMetadata(page.seoTitle ? { absolute: page.seoTitle } : `${page.title} | Dubai & Worldwide`, page.description, `/services/${slug}`, page.image);
  const svc = getService(slug);
  if (!svc) return { title: "Services" };
  return pageMetadata(`${svc.title} | Dubai & Worldwide`, svc.summary, `/services/${slug}`, svc.cover);
}

export default async function ServiceDetail({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = SERVICE_PAGES.find(p => p.slug === slug);
  if (page) return <ExplorePage page={page} path={`/services/${slug}`} parent={{ label: "Services", href: "/services" }} service />;
  const svc = getService(slug);
  if (!svc) notFound();

  const others = SERVICES.filter((s) => s.slug !== svc.slug);

  return (
    <main className="svcp">
      <StructuredData data={breadcrumbData([{ label: "Home", href: "/" }, { label: "Services", href: "/services" }, { label: svc.title, href: `/services/${slug}` }])} />
      <StructuredData data={{ "@context": "https://schema.org", "@type": "Service", name: svc.title, description: svc.summary, provider: { "@id": `${SITE_URL}/#organization` } }} />
      <section className="svcp__hero" data-theme="light">
        <Link href="/services" className="svcp__back">← Services</Link>
        <span className="svcp__eyebrow">{svc.tagline}</span>
        <h1 className="svcp__title">{svc.title}</h1>
        <p className="svcp__sub">{svc.heroSubtitle}</p>
        <div className="svcp__cta">
          <Link href="/contact" className="svcp__btn svcp__btn--dark">Start a project</Link>
          <Link href="/work" className="svcp__btn svcp__btn--ghost">See our work</Link>
        </div>
      </section>

      <div className="svcp__cover reveal-up" data-theme="light">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={svc.cover} alt={svc.title} />
      </div>

      <section className="svcp__body" data-theme="light">
        <div className="svcp__overview reveal-up">
          <h2>What&apos;s included</h2>
          <p>{svc.overview}</p>
          <ul className="svcp__caps">
            {svc.capabilities.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>

        <div className="svcp__features">
          {svc.features.map((f, i) => (
            <div key={f.title} className="svcp__feature reveal-up">
              <span className="svcp__feature-n">0{i + 1}</span>
              <h3>{f.title}</h3>
              <p>{f.body}</p>
            </div>
          ))}
        </div>

        <div className="svcp__more reveal-up">
          <span className="svcp__more-label">More services</span>
          <div className="svcp__more-links">
            {SERVICE_PAGES.map(p => <Link key={p.slug} href={`/services/${p.slug}`} className="svcp__more-link">{p.title} ↗</Link>)}
            {others.map((o) => (
              <Link key={o.slug} href={`/services/${o.slug}`} className="svcp__more-link">
                {o.title}
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M5 12h13M12 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <ContactFooter />
    </main>
  );
}
