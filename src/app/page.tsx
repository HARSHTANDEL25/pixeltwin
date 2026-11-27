import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Sections } from "@/components/sections/SectionRenderer";
import { getPage } from "@/lib/content";

const SLUG = "home";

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

export default async function HomePage() {
  const page = await getPage(SLUG);
  if (!page) notFound();

  if (page.sections.length === 0) {
    // Starter screen until the first section is cloned. It disappears on its own.
    return (
      <main className="mx-auto max-w-[640px] px-4 py-16 font-mono text-[14px]/[22px]">
        <h1 className="text-[20px]/[28px] font-bold">site-cloner</h1>
        <p className="mt-4">Nothing cloned yet. In Claude Code, run this for a full page:</p>
        <pre className="mt-2 overflow-x-auto bg-black/5 p-3">/clone https://example.com</pre>
        <p className="mt-4">or this for one component:</p>
        <pre className="mt-2 overflow-x-auto bg-black/5 p-3">/clone https://example.com &quot;section.hero&quot; HeroBanner</pre>
      </main>
    );
  }

  return (
    <main>
      <Sections sections={page.sections} />
    </main>
  );
}
