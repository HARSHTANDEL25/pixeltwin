import type { HeroCarouselEntry } from "@/types/sections";

/**
 * Home hero carousel, verbatim from https://www.isuzuute.com.au/ (2026-12-01).
 * Images: public/images/hero/ (the reference's own files, sizes from sharp metadata).
 */
const img = (file: string, width: number, height: number) => ({ url: `/images/hero/${file}`, alt: "", width, height });
const set = (mobile: string, tablet: string, desktop: string) => ({
  imageMobile: img(mobile, 1540, 800),
  imageTablet: img(tablet, 1984, 1000),
  imageDesktop: img(desktop, 3840, 1400),
});

export const heroCarousel: HeroCarouselEntry = {
  id: "hero-carousel",
  type: "sectionHeroCarousel",
  label: "Featured offers",
  intervalMs: 5000,
  previousLabel: "Previous",
  nextLabel: "Next",
  slides: [
    {
      link: { label: "Find Out More", href: "/offers/current-offers" },
      heading: "Up To",
      description: "$4,000 Cash Back",
      descriptionSup: "1",
      textPosition: "right-bottom",
      showTextOnDesktop: false,
      ...set("offers-4k-cash-back_mobile_2x.jpg", "offers-4k-cash-back_tablet_2x.jpg", "offers-4k-cash-back_desktop_2x.jpg"),
    },
    {
      link: { label: "Discover D-MAX", href: "/d-max/overview" },
      heading: "ADVENTURE IS EVERYWHERE",
      headingVariant: "eyebrow",
      description: "ISUZU D-MAX",
      textPosition: "right-bottom",
      showTextOnDesktop: false,
      ...set("d-max-header-banner_mobile_2x.jpg", "d-max-header-banner_tablet_2x.jpg", "d-max-header-banner_desktop_2x.jpg"),
    },
    {
      link: { label: "Discover MU-X", href: "/mu-x/overview" },
      heading: "LOVE HOW YOU LIVE",
      headingVariant: "eyebrow",
      description: "ISUZU MU-X SUV",
      textPosition: "right-bottom",
      showTextOnDesktop: false,
      ...set("mu-x-header-banner_mobile_2x.jpg", "mu-x-header-banner_tablet_2x.jpg", "mu-x-header-banner_desktop_2x.jpg"),
    },
    {
      link: { label: "Discover D-MAX BLADE", href: "/d-max-blade" },
      heading: "The Isuzu",
      headingVariant: "eyebrow",
      description: "D-MAX\n BLADE",
      textPosition: "right-bottom",
      showTextOnDesktop: false,
      ...set("blade-final_mobile_2x_2x.jpg", "blade_tablet_2x.jpg", "d-max-blade-header-banner_desktop_2x.jpg"),
    },
    {
      link: { label: "Discover Isuzu UTE Finance", href: "/finance" },
      heading: "ISUZU UTE\nFINANCE",
      textPosition: "right-middle",
      showTextOnDesktop: true,
      ...set("finance-header-banner_mobile_2x.jpg", "finance-header-banner_tablet_2x.jpg", "finance-header-banner_desktop_2x.jpg"),
    },
    {
      link: { label: "Discover Isuzu UTE Insurance", href: "/insurance" },
      heading: "ISUZU UTE\nINSURANCE",
      textPosition: "left-middle",
      showTextOnDesktop: true,
      ...set("insurance-header-banner_mobile_2x.jpg", "insurance-header-banner_tablet_2x.jpg", "insurance-header-banner_desktop_2x.jpg"),
    },
  ],
};
