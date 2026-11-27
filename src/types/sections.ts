/**
 * SECTION TYPES: orchestrator-owned. Builders never edit this file.
 *
 * One `XxxEntry` interface per section type, named in the spec's `## Props` table:
 *
 *   import type { ImageAsset, LinkItem, SectionBase } from "./content";
 *
 *   export interface HeroBannerEntry extends SectionBase<"sectionHeroBanner"> {
 *     heading: string;
 *     image: ImageAsset;
 *     cta?: LinkItem;
 *   }
 *
 * Add every entry to the `SectionEntry` union AND to the registry in
 * src/components/sections/SectionRenderer.tsx. TypeScript enforces both.
 */
import type { SectionBase, SeoFields } from "./content";

/**
 * Union of every section entry. It starts with only this placeholder, which no
 * page uses and the registry maps to nothing. Replace it with the first real
 * entry (`HeroBannerEntry | …`).
 */
export type SectionEntry = SectionBase<"sectionPlaceholder">;

export type SectionType = SectionEntry["type"];

export interface PageEntry {
  id: string;
  slug: string;
  seo: SeoFields;
  /** In the reference page's top-to-bottom order. */
  sections: SectionEntry[];
}
