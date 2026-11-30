import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Sections } from "@/components/sections/SectionRenderer";
import { getDemoIndex, getPage } from "@/lib/content";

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
    // Demo index until the home page itself is cloned. It disappears on its own.
    const demo = await getDemoIndex();
    return (
      <main className="mx-auto max-w-[640px] px-4 py-16 font-mono text-[14px]/[22px]">
        <h1 className="text-[20px]/[28px] font-bold">{demo.title}</h1>
        <p className="mt-4">{demo.intro}</p>
        <ul className="mt-4 list-disc pl-6">
          {demo.links.map((link) => (
            <li key={link.href} className="mt-2">
              <a href={link.href} className="underline focus-visible:outline-2 focus-visible:outline-offset-2">
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      </main>
    );
  }

  return (
    <main>
      <Sections sections={page.sections} />
    </main>
  );
}
