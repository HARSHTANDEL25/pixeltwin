import type { ModelShowcaseEntry } from "@/types/sections";

/**
 * Model showcase (isuzuute.com.au `section#unlockyouradventure.choose-your-vehicle`).
 * Copy and alts are VERBATIM from the reference: U+00A0 after "D-MAX" in the description,
 * trailing spaces in the outline alts, "MU-x" casing. The "\n" marks the reference's
 * `<br class="d-none d-sm-block">` (a line break from 576px up, a space below).
 * Spec: docs/research/components/home/model-showcase.spec.md
 */
export const modelShowcase: ModelShowcaseEntry = {
  id: "section-choose-your-vehicle",
  type: "sectionModelShowcase",
  heading: "Unlock your Adventure",
  description:
    "Go wherever adventure takes you with the power, performance\nand reliability of the D-MAX ute or 7-seat MU-X SUV.",
  backgroundImage: {
    url: "/images/unlock-adventure-mountain-bg_v2.jpg",
    alt: "",
    width: 1680,
    height: 644,
    mimeType: "image/jpeg",
  },
  models: [
    {
      id: "model-card-dmax",
      type: "modelCard",
      name: "D-MAX",
      image: {
        url: "/images/unlock-adventure-d-max-4x4-x-terrain-crew-cab_2x.png",
        alt: "Unlock your adventure",
        width: 1194,
        height: 716,
        mimeType: "image/png",
      },
      outlineImage: {
        url: "/images/outline-d-max-new.png",
        alt: "D-MAX Outline ",
        width: 1550,
        height: 538,
        mimeType: "image/png",
      },
      cta: { label: "EXPLORE THE D-MAX", href: "/d-max/overview" },
    },
    {
      id: "model-card-mux",
      type: "modelCard",
      name: "MU-X",
      image: {
        url: "/images/unlock-adventure-mu-x_2x.png",
        alt: "MU-X",
        width: 1194,
        height: 716,
        mimeType: "image/png",
      },
      outlineImage: {
        url: "/images/outline-mu-x-new.png",
        alt: "MU-x Outline ",
        width: 1550,
        height: 538,
        mimeType: "image/png",
      },
      cta: { label: "EXPLORE THE MU-X", href: "/mu-x/overview" },
    },
  ],
};
