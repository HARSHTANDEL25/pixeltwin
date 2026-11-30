import type { ComponentType } from "react";
import type { SectionEntry, SectionType } from "@/types/sections";
import { BuyingTools } from "./BuyingTools";
import { CardCarousel } from "./CardCarousel";
import { CardPair } from "./CardPair";
import { FeatureCarousel } from "./FeatureCarousel";
import { FeatureSplit } from "./FeatureSplit";
import { HeroCarousel } from "./HeroCarousel";
import { ModelShowcase } from "./ModelShowcase";
import { SectionHeading } from "./SectionHeading";
import { StickyCta } from "./StickyCta";

/**
 * Section type → component. This is the single place a new section is registered.
 * The mapped type forces an entry for every member of the SectionEntry union, and
 * each component must accept exactly its entry type:
 *
 *   const registry: SectionRegistry = { sectionHeroBanner: HeroBanner };
 */
type SectionRegistry = {
  [K in SectionType]: ComponentType<Extract<SectionEntry, { type: K }>> | null;
};

const registry: SectionRegistry = {
  sectionHeroCarousel: HeroCarousel,
  sectionModelShowcase: ModelShowcase,
  sectionFeatureSplit: FeatureSplit,
  sectionCardPair: CardPair,
  sectionFeatureCarousel: FeatureCarousel,
  sectionCardCarousel: CardCarousel,
  sectionBuyingTools: BuyingTools,
  sectionHeading: SectionHeading,
  sectionStickyCta: StickyCta,
};

export function SectionRenderer({ section }: { section: SectionEntry }) {
  const Component = registry[section.type] as ComponentType<SectionEntry> | null | undefined;

  if (!Component) {
    // Data can name a section type before a component exists. Never crash the page:
    // skip it, and make it visible in dev.
    if (process.env.NODE_ENV !== "production") {
      console.warn(`[SectionRenderer] No component registered for section type "${section.type}"`);
    }
    return null;
  }

  return <Component {...section} />;
}

export function Sections({ sections }: { sections: SectionEntry[] }) {
  return sections.map((section) => <SectionRenderer key={section.id} section={section} />);
}
