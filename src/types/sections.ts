import type { ImageAsset, LinkItem, SectionBase, SeoFields } from "./content";

/**
 * SECTION TYPES: orchestrator-owned. Builders never edit this file.
 *
 * One `XxxEntry` interface per section type. Prop names equal each spec's `## Props`
 * table. Every entry is in the `SectionEntry` union AND the registry in
 * src/components/sections/SectionRenderer.tsx; TypeScript enforces both.
 * Ported from the earlier gate-passing Isuzu clone (2026-11-26) and re-gated here.
 */

/** Spec: docs/research/components/home/feature-split.spec.md (isuzuute.com.au "THE D-MAX BLADE"). */
export interface FeatureSplitEntry extends SectionBase<"sectionFeatureSplit"> {
  heading: string;
  /** Plain text. Hyphenated words are kept unbroken by the component, as the reference does. */
  body: string;
  cta?: LinkItem;
  image: ImageAsset;
  imageMobile: ImageAsset;
  panelTheme?: "light" | "dark" | "black" | "transparent";
  textTheme?: "light" | "dark";
  alignment?: "left" | "right";
  textAlign?: "left" | "center" | "right";
}

/*
 * ---------------------------------------------------------------------------
 * Content types from docs/research/isuzuute.com.au/CONTENT_MODEL.md.
 * Each interface joins the SectionEntry union (and the registry) when its
 * component is merged, so the build stays green while builders work.
 * ---------------------------------------------------------------------------
 */

/** `heroSlide` (referenced by sectionHeroCarousel.slides). */
export interface HeroSlide extends SectionBase<"heroSlide"> {
  /** "
" renders as a line break (reference: `ISUZU UTE<br>FINANCE`). */
  heading: string;
  /** Small h2 above the heading, e.g. "ADVENTURE IS EVERYWHERE". */
  eyebrow?: string;
  cta?: LinkItem;
  /** ≥993px source. */
  image: ImageAsset;
  /** 768–992px source. */
  imageTablet: ImageAsset;
  /** ≤767px source. */
  imageMobile: ImageAsset;
  /** Copy is baked into the desktop/tablet images (reference `header-banner-block--hide-on-desktop`). */
  hideTextOnDesktop?: boolean;
  /** Text panel position (reference `header-banner-block--{x}-{y}`). */
  textAlign?: "left-top" | "left-middle" | "left-bottom" | "right-top" | "right-middle" | "right-bottom";
}

export interface HeroCarouselEntry extends SectionBase<"sectionHeroCarousel"> {
  slides: HeroSlide[];
  /** Default true. */
  autoplay?: boolean;
}

/** `modelCard` (referenced by sectionModelShowcase.models). */
export interface ModelCard extends SectionBase<"modelCard"> {
  name: string;
  image: ImageAsset;
  /** Outline PNG revealed on hover. */
  outlineImage?: ImageAsset;
  cta: LinkItem;
}

export interface ModelShowcaseEntry extends SectionBase<"sectionModelShowcase"> {
  heading: string;
  description?: string;
  backgroundImage: ImageAsset;
  models: ModelCard[];
}

export type ToolIcon = "testDrive" | "brochure" | "buildQuote" | "findDealer";

/** `toolLink` (referenced by sectionBuyingTools.items). The icon is code (icons.tsx), not an asset. */
export interface ToolLink extends SectionBase<"toolLink"> {
  label: string;
  href: string;
  icon: ToolIcon;
}

export interface BuyingToolsEntry extends SectionBase<"sectionBuyingTools"> {
  variant: "bar" | "panel";
  /** Rendered by the `panel` variant only. */
  heading?: string;
  /** In-page anchor id (reference panel: "anchorBuyingTool"). */
  anchorId?: string;
  items: ToolLink[];
}

/** Slides are sectionFeatureSplit entries: the reference's feature split IS a one-slide feature carousel. */
export interface FeatureCarouselEntry extends SectionBase<"sectionFeatureCarousel"> {
  slides: FeatureSplitEntry[];
}

/** `promoCard` (referenced by sectionCardPair.cards). */
export interface PromoCard extends SectionBase<"promoCard"> {
  /** Plain text; U+00A0 / U+2060 mark no-break runs (rendered by renderNowrap). */
  title: string;
  /** ≥768px crop (825×420). */
  image: ImageAsset;
  /** <768px art-directed crop (≈770×530). */
  imageMobile?: ImageAsset;
  cta: LinkItem;
}

export interface CardPairEntry extends SectionBase<"sectionCardPair"> {
  cards: PromoCard[];
}

export interface SectionHeadingEntry extends SectionBase<"sectionHeading"> {
  heading: string;
  /** In-page anchor id, e.g. "partnerships". */
  anchorId?: string;
  description?: string;
}

/** `articleCard` (referenced by sectionCardCarousel.cards). */
export interface ArticleCard extends SectionBase<"articleCard"> {
  title: string;
  excerpt: string;
  image: ImageAsset;
  cta: LinkItem;
}

export interface CardCarouselEntry extends SectionBase<"sectionCardCarousel"> {
  cards: ArticleCard[];
}

export interface StickyCtaEntry extends SectionBase<"sectionStickyCta"> {
  primaryCta: LinkItem;
  secondaryCta?: LinkItem;
}

/* ---- Global singletons (rendered by layout.tsx, not part of page.sections) ---- */

/** `navGroup`: a mega-menu column or a footer column. */
export interface NavGroup extends SectionBase<"navGroup"> {
  heading: string;
  headingHref?: string;
  /** Header list/three-column panels: icomoon glyph shown beside the heading. */
  icon?: "service" | "club" | "owners" | "offroad" | "news" | "about";
  links: LinkItem[];
}

/**
 * Header panel links use the same `toolLink` content type as the buying-tools sections,
 * with the enum extended. Kept as a separate TS type so buying-tools stays restricted
 * to its 4 icons (a narrower enum, not a different type).
 */
export type NavToolIcon = ToolIcon | "enquire" | "quote" | "compareModels" | "finance" | "insurance";
export interface NavToolLink extends Omit<ToolLink, "icon"> {
  icon: NavToolIcon;
}

/** `navItem`: a top-level header item. */
export interface NavItem extends SectionBase<"navItem"> {
  label: string;
  href?: string;
  /** BUYING TOOLS renders in brand red. */
  highlight?: boolean;
  /** Which mega-menu panel renders this item's groups/panelLinks. Required when either is set. */
  panelLayout?: "vehicle" | "list" | "threeColumn" | "buyingTools";
  groups?: NavGroup[];
  /** Vehicle panel only. */
  panelImage?: ImageAsset;
  /** Vehicle panel image width: regular 460px, large 480px. Default regular. */
  panelImageSize?: "regular" | "large";
  /** Vehicle panel (4) and buying-tools panel (6) icon links. */
  panelLinks?: NavToolLink[];
}

export interface NavigationEntry extends SectionBase<"navigation"> {
  logo: ImageAsset;
  logoLink: LinkItem;
  items: NavItem[];
  utilityLink?: LinkItem;
  /** Burger label. Default "Menu". */
  menuLabel?: string;
  /** Drill-down back link. Default "BACK". */
  backLabel?: string;
}

export interface SocialLink extends SectionBase<"socialLink"> {
  platform: "facebook" | "instagram" | "youtube" | "linkedin";
  href: string;
  label?: string;
}

export interface FooterEntry extends SectionBase<"footer"> {
  columns: NavGroup[];
  /** Second row (`.footer-row.scd-row`): grey titles and links. */
  secondaryColumns?: NavGroup[];
  subscribeHeading?: string;
  subscribeCta?: LinkItem;
  socialLinks: SocialLink[];
  legalLinks: LinkItem[];
  copyright: string;
}

/** Add every new section entry type to this union. */
export type SectionEntry =
  | HeroCarouselEntry
  | ModelShowcaseEntry
  | FeatureSplitEntry
  | CardPairEntry
  | FeatureCarouselEntry
  | CardCarouselEntry
  | BuyingToolsEntry
  | SectionHeadingEntry
  | StickyCtaEntry;

export type SectionType = SectionEntry["type"];

export interface PageEntry {
  id: string;
  slug: string;
  seo: SeoFields;
  /** In the reference page's top-to-bottom order. */
  sections: SectionEntry[];
}
