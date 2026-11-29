import { notFound } from "next/navigation";
import ExplorePage from "@/components/ExplorePage";
import { INDUSTRY_PAGES } from "@/lib/content/industries";
import { pageMetadata } from "@/lib/seo";
// No `dynamicParams = false` here: on Netlify it made every prerendered
// page of this route answer 404. Unknown slugs still 404 via notFound().
// real-estate has its own bespoke page (app/industries/real-estate)
export function generateStaticParams() { return INDUSTRY_PAGES.filter(p => p.slug !== "real-estate").map(p => ({ slug: p.slug })); }
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
 const { slug } = await params;
 const page = INDUSTRY_PAGES.find(p => p.slug === slug);
 if (!page) notFound();
 return pageMetadata(page.title, page.description, `/industries/${slug}`, page.image);
}
export default async function Page({ params }: Props) {
 const { slug } = await params;
 const page = INDUSTRY_PAGES.find(p => p.slug === slug);
 if (!page) notFound();
 return <ExplorePage page={page} path={`/industries/${slug}`} parent={{ label: "Industries", href: "/industries" }} service />;
}
