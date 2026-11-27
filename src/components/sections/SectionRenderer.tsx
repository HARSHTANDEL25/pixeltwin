import type { ComponentType } from "react";
import type { SectionEntry, SectionType } from "@/types/sections";

/**
 * Section type → component. This is the single place a new section is registered.
 * The mapped type forces an entry for every member of the SectionEntry union, and
 * each component must accept exactly its entry type:
 *
 *   const registry: SectionRegistry = { sectionHeroBanner: HeroBanner };
 *
 * `sectionPlaceholder` maps to null until it's replaced by the first real section.
 */
type SectionRegistry = {
  [K in SectionType]: ComponentType<Extract<SectionEntry, { type: K }>> | null;
};

const registry: SectionRegistry = {
  sectionPlaceholder: null,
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
