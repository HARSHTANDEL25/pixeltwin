import type { PageEntry } from "@/types/sections";
import { towCalculator } from "./sections/tow-calculator";
import { towCtas } from "./sections/tow-ctas";
import { towDisclaimer } from "./sections/tow-disclaimer";
import { towHero } from "./sections/tow-hero";

/**
 * Page content, one entry per cloned route (key = slug, "home" for /).
 *
 * - Copy is VERBATIM from the reference site, byte-for-byte (non-breaking spaces,
 *   smart quotes and soft hyphens included).
 * - Each section entry lives in src/data/sections/<name>.ts. This file only assembles pages.
 * - `sections` follows the reference page order (docs/research/<host>/PAGE_TOPOLOGY.md).
 *
 * "tow-calculator" is an original page (not a clone) styled to sit inside isuzuute.com.au.
 */
export const pages: Record<string, PageEntry> = {
  home: {
    id: "page-home",
    slug: "home",
    seo: {
      title: "Site clone",
      description: "Pixel-perfect clone built with PixelTwin.",
    },
    sections: [],
  },
  "tow-calculator": {
    id: "page-tow-calculator",
    slug: "tow-calculator",
    seo: {
      title: "Will it tow my van? D-MAX Towing Calculator",
      description:
        "Check whether your caravan, boat, horse float or trailer is within the towing capacity, towball download, payload and GCM of each Isuzu D-MAX.",
    },
    sections: [towHero, towCalculator, towCtas, towDisclaimer],
  },
};
