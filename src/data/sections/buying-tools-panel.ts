import type { BuyingToolsEntry } from "@/types/sections";

/**
 * Buying tools, `panel` variant (isuzuute.com.au `section#anchorBuyingTool`). Copy is VERBATIM
 * from the reference (labels render uppercase via text-transform).
 * Spec: docs/research/components/home/buying-tools.spec.md
 */
export const buyingToolsPanel: BuyingToolsEntry = {
  id: "section-anchor-buying-tool",
  type: "sectionBuyingTools",
  variant: "panel",
  heading: "Buying Tools",
  anchorId: "anchorBuyingTool",
  items: [
    {
      id: "tool-panel-test-drive",
      type: "toolLink",
      label: "Test Drive",
      href: "/request-a-test-drive",
      icon: "testDrive",
    },
    {
      id: "tool-panel-brochure",
      type: "toolLink",
      label: "Brochure",
      href: "/request-a-brochure",
      icon: "brochure",
    },
    {
      id: "tool-panel-build-quote",
      type: "toolLink",
      label: "Build & Quote",
      href: "/build-and-quote",
      icon: "buildQuote",
    },
    {
      id: "tool-panel-find-dealer",
      type: "toolLink",
      label: "Find A Dealer",
      href: "/find-a-dealer",
      icon: "findDealer",
    },
  ],
};
