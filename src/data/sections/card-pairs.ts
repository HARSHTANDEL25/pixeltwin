import type { CardPairEntry, PromoCard } from "@/types/sections";

/**
 * Card pairs (spec: docs/research/components/home/card-pair-offers.spec.md). Verbatim copy.
 * Titles mark no-break runs with U+00A0 (between words) / U+2060 (inside "i-Venture").
 * CTA labels keep the reference's mixed casing; CSS renders them uppercase.
 */

const desktop = (url: string, alt = "") => ({ url, alt, width: 825, height: 420, mimeType: "image/jpeg" });
const mobile = (url: string, height: 529 | 530, alt = "") => ({
  url,
  alt,
  width: 770,
  height,
  mimeType: "image/jpeg",
});

const offersCards: PromoCard[] = [
  {
    id: "promo-card-offers-1",
    type: "promoCard",
    title: "Isuzu Offers",
    image: desktop("/images/offers-card-pair_desktop.jpg"),
    imageMobile: mobile("/images/offers-card-pair_mobile.jpg", 530),
    cta: { label: "Find Out More", href: "/offers" },
  },
  {
    id: "promo-card-offers-2",
    type: "promoCard",
    title: "Service Plus means peace of mind",
    image: desktop("/images/2-card-set-sp.jpg", "Two experienced technicians"),
    imageMobile: mobile("/images/card-pair---service-plus_mobile.jpg", 529, "Two experienced technicians"),
    cta: { label: "FIND OUT MORE", href: "/service-plus/overview" },
  },
];

const ownersCards: PromoCard[] = [
  {
    id: "promo-card-owners-1",
    type: "promoCard",
    title: "i-⁠Venture Club 4x4 & Towing Experiences",
    image: desktop("/images/card-pair---i-venture-club_desktop.jpg"),
    imageMobile: mobile("/images/card-pair---i-venture-club_mobile.jpg", 529),
    cta: { label: "FIND OUT MORE", href: "/events/i-venture-club" },
  },
  {
    id: "promo-card-owners-2",
    type: "promoCard",
    title: "Get The Most Out Of Your Isuzu",
    image: desktop("/images/card-pair---get-the-most-out-of-your-vehicle.jpg"),
    imageMobile: mobile("/images/card-pair---get-the-most-out-of-your-vehicle_mobile.jpg", 529),
    cta: { label: "Find Out More", href: "/owners/get-the-most-out-of-your-isuzu" },
  },
];

const financeCards: PromoCard[] = [
  {
    id: "promo-card-finance-1",
    type: "promoCard",
    title: "Discover Isuzu UTE Finance",
    image: desktop("/images/finance-card-pair-2.jpg"),
    imageMobile: mobile("/images/finance-card-pair_mobile-2.jpg", 530),
    cta: { label: "Find Out More", href: "/finance" },
  },
  {
    id: "promo-card-finance-2",
    type: "promoCard",
    title: "Discover Isuzu UTE Insurance",
    image: desktop("/images/insurance-card-pair.jpg"),
    imageMobile: mobile("/images/insurance-card-pair_mobile.jpg", 529),
    cta: { label: "Find Out More", href: "/insurance" },
  },
];

export const cardPairOffers: CardPairEntry = {
  id: "section-card-pair",
  type: "sectionCardPair",
  cards: offersCards,
};

export const cardPairOwners: CardPairEntry = {
  id: "section-card-pair-2",
  type: "sectionCardPair",
  cards: ownersCards,
};

export const cardPairFinance: CardPairEntry = {
  id: "section-card-pair-3",
  type: "sectionCardPair",
  cards: financeCards,
};
