import type { PageEntry } from "@/types/sections";
import { buyingToolsBar } from "./sections/buying-tools-bar";
import { buyingToolsPanel } from "./sections/buying-tools-panel";
import { cardCarouselNews } from "./sections/card-carousel";
import { cardPairFinance, cardPairOffers, cardPairOwners } from "./sections/card-pairs";
import { featureCarouselPartnerships } from "./sections/feature-carousel";
import { featureSplitBlade } from "./sections/feature-split";
import { heroCarousel } from "./sections/hero-carousel";
import { modelShowcase } from "./sections/model-showcase";
import { headingFinance, headingNews, headingPartnerships } from "./sections/section-headings";
import { stickyCta } from "./sections/sticky-cta";

/**
 * Page content, one entry per cloned route (key = slug, "home" for /).
 *
 * - Copy is VERBATIM from the reference site (isuzuute.com.au), byte-for-byte.
 * - Each section entry lives in src/data/sections/*.ts. This file only assembles pages.
 * - `sections` follows the reference page order (docs/research/isuzuute.com.au/PAGE_TOPOLOGY.md).
 * - The sticky CTA MUST stay last: it is position:sticky within <main>.
 */
export const pages: Record<string, PageEntry> = {
  home: {
    id: "page-home",
    slug: "home",
    seo: {
      title: "Isuzu UTE Australia – Home of the Isuzu D-MAX & MU-X",
      description: "Pixel-perfect clone of the isuzuute.com.au home page, built with PixelTwin.",
    },
    sections: [
      heroCarousel,
      modelShowcase,
      buyingToolsBar,
      featureSplitBlade,
      cardPairOffers,
      cardPairOwners,
      headingPartnerships,
      featureCarouselPartnerships,
      headingFinance,
      cardPairFinance,
      headingNews,
      cardCarouselNews,
      buyingToolsPanel,
      stickyCta,
    ],
  },
};
