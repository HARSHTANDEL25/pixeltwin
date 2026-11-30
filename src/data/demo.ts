import type { LinkItem } from "@/types/content";

/**
 * Links shown on `/` while the home route has no cloned sections: the demo index
 * for the Isuzu tow calculator and the Lighthouse scorecard report.
 */
export const demoIndex: { title: string; intro: string; links: LinkItem[] } = {
  title: "Isuzu D-MAX demo",
  intro: "Private preview. Pick a feature:",
  links: [
    { label: "Tow calculator: “Will it tow my van?”", href: "/tow-calculator" },
    { label: "Lighthouse scorecard: original vs clone", href: "/scorecard/isuzu.html" },
  ],
};
