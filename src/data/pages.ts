import type { PageEntry } from "@/types/sections";
import { heroCarousel } from "./sections/hero-carousel";

/**
 * Page content, one entry per cloned route (key = slug, "home" for /).
 *
 * - Copy is VERBATIM from the reference site, byte-for-byte (non-breaking spaces,
 *   smart quotes and soft hyphens included).
 * - Each section entry lives in src/data/sections/<name>.ts. This file only assembles pages.
 * - `sections` follows the reference page order (docs/research/<host>/PAGE_TOPOLOGY.md).
 */
export const pages: Record<string, PageEntry> = {
  home: {
    id: "page-home",
    slug: "home",
    seo: {
      title: "Isuzu UTE Australia – Home of the Isuzu D-MAX & MU-X",
      description: "Pixel-perfect clone built with PixelTwin.",
    },
    sections: [heroCarousel],
  },
};
