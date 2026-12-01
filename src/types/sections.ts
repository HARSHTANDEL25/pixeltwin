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
import type { ImageAsset, LinkItem, SectionBase, SeoFields } from "./content";

/** One hero slide (spec: docs/research/components/home/hero-carousel.spec.md → Props). */
export interface HeroSlide {
  /** Whole-slide link; `label` is the CTA text. */
  link: LinkItem;
  /** Multi-line: "
" = line break. */
  heading?: string;
  /**
   * "display" (default): riftdemi display size like the reference's h1 headings.
   * "eyebrow": the reference's smaller h2 heading (slides 2–4: 48px/48px, 30px/30px below 992px).
   */
  headingVariant?: "display" | "eyebrow";
  /** Multi-line: "
" = line break. */
  description?: string;
  /** Superscript footnote marker rendered after the description. */
  descriptionSup?: string;
  /** Overlay placement at 768px and up. */
  textPosition: "right-bottom" | "right-middle" | "left-middle";
  /** Heading and description visible at 768px and up (always visible below). */
  showTextOnDesktop: boolean;
  /** Up to 767px. */
  imageMobile: ImageAsset;
  /** 768–992px. */
  imageTablet: ImageAsset;
  /** 993px and up. */
  imageDesktop: ImageAsset;
}

export interface HeroCarouselEntry extends SectionBase<"sectionHeroCarousel"> {
  /** Carousel aria-label. */
  label: string;
  intervalMs: number;
  slides: HeroSlide[];
  previousLabel: string;
  nextLabel: string;
}

/** Union of every section entry. */
export type SectionEntry = HeroCarouselEntry;

export type SectionType = SectionEntry["type"];

export interface PageEntry {
  id: string;
  slug: string;
  seo: SeoFields;
  /** In the reference page's top-to-bottom order. */
  sections: SectionEntry[];
}
