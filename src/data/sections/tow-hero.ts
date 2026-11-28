import type { TowHeroEntry } from "@/types/sections";

/** Banner images are isuzuute.com.au's own D-MAX Towing header banner (/d-max/towing). */
export const towHero: TowHeroEntry = {
  id: "tow-hero",
  type: "sectionTowHero",
  eyebrow: "D-MAX Towing",
  heading: "Will it tow my van?",
  imageMobile: {
    url: "/images/towing_banner_mobile.jpg",
    alt: "Red Isuzu D-MAX towing a caravan across a bridge",
    width: 770,
    height: 400,
  },
  imageTablet: {
    url: "/images/towing_banner_tablet.jpg",
    alt: "Red Isuzu D-MAX towing a caravan across a bridge",
    width: 992,
    height: 500,
  },
  imageDesktop: {
    url: "/images/towing-banner-desktop.jpg",
    alt: "Red Isuzu D-MAX towing a caravan across a bridge",
    width: 1920,
    height: 700,
  },
};
