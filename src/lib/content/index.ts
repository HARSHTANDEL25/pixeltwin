/**
 * Data layer: the ONLY module pages import content from.
 *
 * It reads static data from src/data. To feed the clone from an API or CMS later,
 * change these functions to fetch and map into the same types. Components and
 * pages don't change. Only call this from Server Components.
 */
import { footer } from "@/data/footer";
import { navigation } from "@/data/navigation";
import { pages } from "@/data/pages";
import type { FooterEntry, NavigationEntry, PageEntry } from "@/types/sections";

export async function getPage(slug: string): Promise<PageEntry | null> {
  return pages[slug] ?? null;
}

export async function getAllPageSlugs(): Promise<string[]> {
  return Object.keys(pages);
}

/** Global footer singleton, rendered by layout.tsx. */
export async function getFooter(): Promise<FooterEntry> {
  return footer;
}

/** Global header singleton, rendered by layout.tsx. */
export async function getNavigation(): Promise<NavigationEntry> {
  return navigation;
}
