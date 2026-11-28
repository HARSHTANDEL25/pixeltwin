import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Sections } from "@/components/sections/SectionRenderer";
import { getPage } from "@/lib/content";

const SLUG = "tow-calculator";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage(SLUG);
  if (!page) return {};
  return {
    title: page.seo.title,
    description: page.seo.description,
    // Only set robots when the page opts out: `robots: undefined` would override the
    // layout's site-wide noindex.
    ...(page.seo.noIndex ? { robots: { index: false, follow: false } } : {}),
  };
}

export default async function TowCalculatorPage() {
  const page = await getPage(SLUG);
  if (!page) notFound();

  return (
    <main>
      <Sections sections={page.sections} />
    </main>
  );
}
