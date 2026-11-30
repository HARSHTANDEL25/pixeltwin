import type { BuyingToolsEntry } from "@/types/sections";

/**
 * Buying-tools bar (isuzuute.com.au `div.ch-buying-tools`, home page). Copy is VERBATIM from the reference.
 * Spec: docs/research/components/home/buying-tools-bar.spec.md
 */
export const buyingToolsBar: BuyingToolsEntry = {
  id: "section-buying-tools",
  type: "sectionBuyingTools",
  variant: "bar",
  items: [
    {
      id: "tool-bar-test-drive",
      type: "toolLink",
      label: "TEST DRIVE",
      href: "/request-a-test-drive",
      icon: "testDrive",
    },
    {
      id: "tool-bar-brochure",
      type: "toolLink",
      label: "BROCHURE",
      href: "/request-a-brochure",
      icon: "brochure",
    },
    {
      id: "tool-bar-build-quote",
      type: "toolLink",
      label: "BUILD & QUOTE",
      href: "/build-and-quote",
      icon: "buildQuote",
    },
    {
      id: "tool-bar-find-dealer",
      type: "toolLink",
      label: "FIND A DEALER",
      href: "/find-a-dealer",
      icon: "findDealer",
    },
  ],
};
