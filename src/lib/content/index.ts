/**
 * Data layer: the ONLY module pages import content from.
 *
 * It reads static data from src/data. To feed the clone from an API or CMS later,
 * change these functions to fetch and map into the same types. Components and
 * pages don't change. Only call this from Server Components.
 */
import { demoIndex } from "@/data/demo";
import { pages } from "@/data/pages";
import type { PageEntry } from "@/types/sections";

export async function getPage(slug: string): Promise<PageEntry | null> {
  return pages[slug] ?? null;
}

export async function getAllPageSlugs(): Promise<string[]> {
  return Object.keys(pages);
}

export async function getDemoIndex(): Promise<typeof demoIndex> {
  return demoIndex;
}
