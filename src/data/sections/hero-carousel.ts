import type { HeroCarouselEntry } from "@/types/sections";

/**
 * Home hero carousel (isuzuute.com.au `section.container-fluid .hero-banner-carousel`). Copy is VERBATIM
 * from the reference, stored with its own casing (riftdemi renders caps; the CTA uppercases via CSS).
 * Asset sizes are the files' own pixel dimensions.
 * Specs: docs/research/components/home/hero-carousel.spec.md, hero-carousel-slide.spec.md
 */
const desktop = { width: 3840, height: 1400, mimeType: "image/jpeg" } as const;
const tablet = { width: 1984, height: 1000, mimeType: "image/jpeg" } as const;
const mobile = { width: 1540, height: 800, mimeType: "image/jpeg" } as const;

export const heroCarousel: HeroCarouselEntry = {
  id: "section-hero-carousel",
  type: "sectionHeroCarousel",
  autoplay: true,
  slides: [
    {
      id: "hero-slide-dmax",
      type: "heroSlide",
      eyebrow: "ADVENTURE IS EVERYWHERE",
      heading: "ISUZU D-MAX",
      cta: { label: "Discover D-MAX", href: "/d-max/overview" },
      image: { url: "/images/d-max-header-banner_desktop_2x.jpg", alt: "", ...desktop },
      imageTablet: { url: "/images/d-max-header-banner_tablet_2x.jpg", alt: "", ...tablet },
      imageMobile: { url: "/images/d-max-header-banner_mobile_2x.jpg", alt: "", ...mobile },
      hideTextOnDesktop: true,
      textAlign: "right-bottom",
    },
    {
      id: "hero-slide-mux",
      type: "heroSlide",
      eyebrow: "LOVE HOW YOU LIVE",
      heading: "ISUZU MU-X SUV",
      cta: { label: "Discover MU-X", href: "/mu-x/overview" },
      image: { url: "/images/mu-x-header-banner_desktop_2x.jpg", alt: "", ...desktop },
      imageTablet: { url: "/images/mu-x-header-banner_tablet_2x.jpg", alt: "", ...tablet },
      imageMobile: { url: "/images/mu-x-header-banner_mobile_2x.jpg", alt: "", ...mobile },
      hideTextOnDesktop: true,
      textAlign: "right-bottom",
    },
    {
      id: "hero-slide-blade",
      type: "heroSlide",
      eyebrow: "The Isuzu",
      heading: "D-MAX\nBLADE",
      cta: { label: "Discover D-MAX BLADE", href: "/d-max-blade" },
      image: { url: "/images/d-max-blade-header-banner_desktop_2x.jpg", alt: "", ...desktop },
      imageTablet: { url: "/images/blade_tablet_2x.jpg", alt: "", ...tablet },
      imageMobile: { url: "/images/blade-final_mobile_2x_2x.jpg", alt: "", ...mobile },
      hideTextOnDesktop: true,
      textAlign: "right-bottom",
    },
    {
      id: "hero-slide-finance",
      type: "heroSlide",
      heading: "ISUZU UTE\nFINANCE",
      cta: { label: "Discover Isuzu UTE Finance", href: "/finance" },
      image: { url: "/images/finance-header-banner_desktop_2x.jpg", alt: "", ...desktop },
      imageTablet: { url: "/images/finance-header-banner_tablet_2x.jpg", alt: "", ...tablet },
      imageMobile: { url: "/images/finance-header-banner_mobile_2x.jpg", alt: "", ...mobile },
      hideTextOnDesktop: false,
      textAlign: "right-middle",
    },
    {
      id: "hero-slide-insurance",
      type: "heroSlide",
      heading: "ISUZU UTE\nINSURANCE",
      cta: { label: "Discover Isuzu UTE Insurance", href: "/insurance" },
      image: { url: "/images/insurance-header-banner_desktop_2x.jpg", alt: "", ...desktop },
      imageTablet: { url: "/images/insurance-header-banner_tablet_2x.jpg", alt: "", ...tablet },
      imageMobile: { url: "/images/insurance-header-banner_mobile_2x.jpg", alt: "", ...mobile },
      hideTextOnDesktop: false,
      textAlign: "left-middle",
    },
  ],
};
