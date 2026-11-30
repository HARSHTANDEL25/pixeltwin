import type { FeatureSplitEntry } from "@/types/sections";

/** "THE D-MAX BLADE" feature (spec: docs/research/components/home/feature-split.spec.md). Verbatim copy. */
export const featureSplitBlade: FeatureSplitEntry = {
  id: "section-feature-carousel",
  type: "sectionFeatureSplit",
  heading: "THE D-MAX BLADE",
  body: "The D-\u2060MAX BLADE has been engineered to suit Australian lifestyles. With limits tested on every surface and boundaries pushed at every turn, the D-\u2060MAX BLADE will take you further than ever expected.",
  cta: { label: "EXPLORE THE D-MAX BLADE", href: "/d-max-blade" },
  image: {
    url: "/images/blade-quarry-featured-carousel-desktop_2x.jpg",
    alt: "",
    width: 3260,
    height: 1460,
    mimeType: "image/jpeg",
  },
  imageMobile: {
    url: "/images/blade-quarry-featured-carousel-mobile_2x.jpg",
    alt: "",
    width: 1538,
    height: 1232,
    mimeType: "image/jpeg",
  },
  panelTheme: "light",
  alignment: "left",
  textAlign: "left",
};
