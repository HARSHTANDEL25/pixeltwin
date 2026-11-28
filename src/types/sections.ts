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
import type { CheckKey, DmaxVariant, InputError, TowAssumptions, TrailerType, Verdict } from "./towing";

/* ------------------------------------------------------------------ */
/* /tow-calculator: "Will it tow my van?" (not a clone; styled after   */
/* isuzuute.com.au's header banners, buying tools and disclaimers)     */
/* ------------------------------------------------------------------ */

/** Header banner: art-directed image (phone / tablet / desktop) with the page title over it. */
export interface TowHeroEntry extends SectionBase<"sectionTowHero"> {
  eyebrow?: string;
  heading: string;
  imageMobile: ImageAsset;
  imageTablet: ImageAsset;
  imageDesktop: ImageAsset;
}

export interface TrailerTypeOption {
  value: TrailerType;
  label: string;
  /** Used inside sentences, e.g. "your 2,500 kg caravan". */
  noun: string;
}

/** Every string the calculator shows. Templates use {placeholders}. */
export interface TowCalculatorCopy {
  heading: string;
  intro: string;
  formHeading: string;
  trailerTypeLegend: string;
  trailerMassLabel: string;
  trailerMassHint: string;
  brakesLegend: string;
  brakedLabel: string;
  unbrakedLabel: string;
  towballLabel: string;
  /** {percent} */
  towballHint: string;
  trayLoadLabel: string;
  trayLoadHint: string;
  occupantsLabel: string;
  /** {kg} */
  occupantsHint: string;
  optionalTag: string;
  unit: string;
  errors: Record<InputError, string>;
  resultsHeading: string;
  /** {noun} {mass} */
  resultsHeadingFilled: string;
  emptyState: string;
  invalidState: string;
  /** {total} {parts}; parts = the non-zero summaryParts joined with the separators below. */
  summary: string;
  /** {count} */
  summaryParts: Record<Verdict, string>;
  listSeparator: string;
  listFinalSeparator: string;
  verdictLabels: Record<Verdict, string>;
  /** Group headings, {count} */
  verdictGroupHeadings: Record<Verdict, string>;
  checkLabels: Record<CheckKey, string>;
  /** One-line "why" for the deciding check. {limit} {used} {over} {spare} {percent} {legal} */
  reasons: {
    yes: string;
    tight: Record<CheckKey, string>;
    no: Record<CheckKey, string>;
    unbrakedOverLegal: string;
    /** Appended when more than one limit is exceeded. {checks} */
    alsoOver: string;
    unknown: string;
  };
  detailsSummary: string;
  /** {used} {limit} */
  usedOfLimit: string;
  /** {kg} */
  spare: string;
  /** {kg} */
  over: string;
  notPublished: string;
  unverifiedTag: string;
  unverifiedNote: string;
  /** {date} */
  specsSourceNote: string;
  specsSourceLinkLabel: string;
  /** {kgPerOccupant} {percent} {tight} */
  assumptionsNote: string;
}

export interface TowCalculatorEntry extends SectionBase<"sectionTowCalculator"> {
  copy: TowCalculatorCopy;
  trailerTypes: TrailerTypeOption[];
  variants: DmaxVariant[];
  assumptions: TowAssumptions;
  /** Where the spec figures were read (shown under the results). */
  specsSource: LinkItem;
  specsReadOn: string;
}

export interface TowCtaItem {
  link: LinkItem;
  icon: ImageAsset;
  description: string;
  theme: "dark" | "red";
}

/** Closing calls to action, styled like the site's grey Buying Tools band. */
export interface TowCtasEntry extends SectionBase<"sectionTowCtas"> {
  heading: string;
  intro?: string;
  items: TowCtaItem[];
}

/** Collapsible small-print block, like the site's "Disclaimer" accordion. */
export interface TowDisclaimerEntry extends SectionBase<"sectionTowDisclaimer"> {
  heading: string;
  paragraphs: string[];
  links?: LinkItem[];
  defaultOpen: boolean;
}

/** Union of every section entry. */
export type SectionEntry = TowHeroEntry | TowCalculatorEntry | TowCtasEntry | TowDisclaimerEntry;

export type SectionType = SectionEntry["type"];

export interface PageEntry {
  id: string;
  slug: string;
  seo: SeoFields;
  /** In the reference page's top-to-bottom order. */
  sections: SectionEntry[];
}
