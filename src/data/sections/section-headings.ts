import type { SectionHeadingEntry } from "@/types/sections";

/**
 * Home section headings (isuzuute.com.au `section.range-page-title`). Copy is VERBATIM from the reference.
 * Spec: docs/research/components/home/heading-partnerships.spec.md
 */
export const headingPartnerships: SectionHeadingEntry = {
  id: "section-range-page-title",
  type: "sectionHeading",
  heading: "Partnerships",
  anchorId: "partnerships",
};

export const headingFinance: SectionHeadingEntry = {
  id: "section-range-page-title-2",
  type: "sectionHeading",
  heading: "Finance & Insurance",
  anchorId: "financeampinsurance",
};

export const headingNews: SectionHeadingEntry = {
  id: "section-range-page-title-3",
  type: "sectionHeading",
  heading: "Latest News & Stories",
  anchorId: "latestnewsstories",
};
