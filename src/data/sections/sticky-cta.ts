import type { StickyCtaEntry } from "@/types/sections";

/**
 * Sticky CTA bar (isuzuute.com.au `div.ch-sticky-cta`). Copy is VERBATIM from the reference
 * (stored title case; the riftdemi face renders caps).
 * Spec: docs/research/components/home/sticky-cta.spec.md
 */
export const stickyCta: StickyCtaEntry = {
  id: "section-sticky-cta",
  type: "sectionStickyCta",
  primaryCta: { label: "Enquire Now", href: "/enquire" },
  secondaryCta: { label: "Get Quote", href: "/build-and-quote" },
};
