import Link from "next/link";
import type { JournalPost } from "@/lib/cases";

/** "Sep 06, 2022" — falls back to whatever was stored if it will not parse. */
function formatDate(value?: string) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-GB", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

export default function BestOfWeek({ posts }: { posts: JournalPost[] }) {
  // Nothing published yet: an empty frame reads as a broken section, so the
  // whole thing sits out.
  if (!posts.length) return null;

  const [feature, second] = posts;
  const date = formatDate(feature.date);

  return (
    <section className="botw" id="journal" data-theme="light">
      <header className="botw__head reveal-up">
        <h2 className="botw__title">
          Project guides{" "}
          <Link className="botw__title-link" href="/journal">
            See all posts →
          </Link>
        </h2>
      </header>

      <div className="botw__grid">
        <Link className="botw__feature reveal-up" href={`/journal/${feature.slug}`}>
          {feature.cover && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={feature.cover} alt="" loading="lazy" />
          )}
          {date && <span className="botw__date">{date}</span>}
          {feature.category && <span className="botw__cat">{feature.category}</span>}
          <div className="botw__overlay">
            <h3>{feature.title}</h3>
          </div>
          <span className="botw__arrow" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M7 17 17 7M9 7h8v8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </Link>

        <div className="botw__side">
          <div className="botw__ad reveal-up">
            <div className="botw__ad-top">
              <span className="botw__ad-tag">Free tool</span>
              <span className="botw__ad-plus" aria-hidden="true">+</span>
            </div>
            <span className="botw__ad-kicker">Website cost calculator</span>
            <h4>What would your website cost?</h4>
            <Link className="botw__ad-link" href="/tools/website-cost-calculator">Get an estimate in AED →</Link>
          </div>

          {second && (
            <Link className="botw__pick reveal-up" href={`/journal/${second.slug}`}>
              {second.cover && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={second.cover} alt="" loading="lazy" />
              )}
              <span className="botw__pill">Brand identity costs in Dubai →</span>
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
