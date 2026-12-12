import { getPublishedItems as getItems, getPublishedItem as getItem } from "@/lib/published-content";
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { itemType, type JournalPost } from '@/lib/cases'
import { journalLinks, journalTopic } from '@/lib/content/journal'
import JournalView from '@/components/JournalView'
import ModalCloseButton from '@/components/ModalCloseButton'
import styles from '@/components/CaseStudyModal.module.css'
import StructuredData from '@/components/StructuredData'
import { breadcrumbData, cleanStudioJsonLd, ORGANIZATION_ID, SITE_URL } from '@/lib/seo'

export const revalidate = 86400


const abs = (src?: string) =>
  !src ? undefined : src.startsWith('http') ? src : `${SITE_URL}${src.startsWith('/') ? '' : '/'}${src}`

export async function generateStaticParams() {
  const items = await getItems('journal')
  return items.map((i) => ({ slug: i.slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const data = await getItem(slug)
  if (!data || itemType(data) !== 'journal') return {}
  const p = data as JournalPost
  // Long headlines skip the " - Darwin Corp" suffix, which only pushed them
  // further past what a results page shows.
  const title = p.metaTitle ? { absolute: p.metaTitle } : p.title.length > 45 ? { absolute: p.title } : p.title
  const description = p.metaDescription || p.excerpt || `${p.title}, from the Darwin Corp journal.`
  return {
    title,
    description,
    alternates: { canonical: `/journal/${p.slug}` },
    openGraph: {
      type: 'article',
      title: p.metaTitle || p.title,
      description,
      url: `/journal/${p.slug}`,
      publishedTime: p.date || undefined,
      modifiedTime: p.modified,
      authors: p.author ? [p.author] : undefined,
      images: p.cover ? [{ url: p.cover }] : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title: p.metaTitle || p.title,
      description,
      images: p.cover ? [p.cover] : undefined,
    },
  }
}

export default async function JournalPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const data = await getItem(slug)
  if (!data || itemType(data) !== 'journal') notFound()
  const p = data as JournalPost
  const shareUrl = `${SITE_URL}/journal/${p.slug}`

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: p.title,
    description: p.metaDescription || p.excerpt || `${p.title}, from the Darwin Corp journal.`,
    image: abs(p.cover) ? [abs(p.cover)] : undefined,
    datePublished: p.date || undefined,
    dateModified: p.modified,
    author: p.author
      ? { '@type': 'Person', name: p.author }
      : { '@type': 'Organization', name: 'Darwin Corp' },
    publisher: { '@id': ORGANIZATION_ID },
    url: shareUrl,
    mainEntityOfPage: { '@type': 'WebPage', '@id': shareUrl },
  }

  const studioLd = cleanStudioJsonLd(p.jsonLd)

  // FAQPage JSON-LD (AEO) when the post has FAQs.
  const faqLd =
    p.faqs && p.faqs.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: p.faqs.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a },
          })),
        }
      : null

  return (
    <div className={styles.pageWrap}>
      <StructuredData data={breadcrumbData([{ label: 'Home', href: '/' }, { label: 'Journal', href: '/journal' }, { label: p.title, href: `/journal/${p.slug}` }])} />
      {/* A post can supply its own JSON-LD in the studio; when it does, that
          replaces these defaults rather than duplicating them. It used to be
          injected raw, so invalid JSON shipped as broken markup. */}
      {studioLd ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: studioLd }} />
      ) : (
        <>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
          />
          {faqLd && (
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }}
            />
          )}
        </>
      )}
      <ModalCloseButton className={styles.close} fallback="/journal" />
      <JournalView data={p} shareUrl={shareUrl} topic={journalTopic(p)} links={journalLinks(p)} />
    </div>
  )
}
