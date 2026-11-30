import type { ArticleCard, CardCarouselEntry } from "@/types/sections";

/**
 * News card carousel (specs: docs/research/components/home/news-carousel.spec.md,
 * news-carousel-card.spec.md). Verbatim copy.
 * U+2060 (word joiner) and U+00A0 (no-break space) are real characters, written as escapes:
 * they mark the reference's span.text-nowrap runs ("I-Venture", "MU-X LS-T").
 */

const image = (file: string) => ({
  url: `/images/${file}`,
  alt: "",
  width: 874,
  height: 616,
  mimeType: "image/jpeg",
});

const card = (
  n: number,
  title: string,
  excerpt: string,
  file: string,
  slug: string,
): ArticleCard => ({
  id: `article-card-${n}`,
  type: "articleCard",
  title,
  excerpt,
  image: image(file),
  cta: { label: "Read More", href: `/discover/featured-stories/${slug}` },
});

export const cardCarouselNews: CardCarouselEntry = {
  id: "section-card-carousel",
  type: "sectionCardCarousel",
  cards: [
    card(
      1,
      "Beach Day, Thaiday Style",
      "Boogie boards, beach gear, plenty of snacks and room for the footy. Sam Thaiday shares his unofficial game plan for packing your Isuzu and getting the family beach-bound.",
      "beach-day-thaiday_card-carousel_2x.jpg",
      "beach-day-thaiday-style",
    ),
    card(
      2,
      "Building the Ultimate Accessories Wish List",
      "One of the best things about owning a D-MAX or MU-X is the ability to make it your own. With an extensive range of Genuine and Approved Accessories available, there are countless ways to tailor your vehicle to suit your lifestyle.",
      "ultimate-accessories-card-carousel_2x.jpg",
      "building-the-ultimate-accessories-wish-list",
    ),
    card(
      3,
      "Old Mates, Empty Beaches and an Honest Ute",
      "As Australians, packing up the car and heading somewhere remote along the coast is almost part of our DNA. Generations have been doing it for as long as we've had cars. Leaving the city behind, chasing empty beaches and a little peace and quiet.",
      "old-mates_card-carousel_2x.jpg",
      "old-mates-empty-beaches-and-an-honest-ute",
    ),
    card(
      4,
      "Chasing Wildflowers: Australia's Most Spectacular Seasonal Drives",
      "If you're looking for an adventure that combines stunning scenery, fresh country air and plenty of opportunities to stop and explore, here are five wildflower drives that deserve a place on your seasonal travel list.",
      "chasing-wildflowers-card-carousel_2x.jpg",
      "chasing-wildflowers",
    ),
    card(
      5,
      "Why The MU-X Fits The Way Australian Families Live",
      "Between school drop-offs, sports games and weekend adventures, the right family SUV needs to keep up with every version of family life, without compromising on comfort or capability.",
      "mu-x-fits-the-way_card-carousel_2x.jpg",
      "why-the-mu-x-fits-the-way-australian-families-live",
    ),
    card(
      6,
      "Outback State of Mind",
      "Vast, rugged and unforgettable, the Kimberley is one of Australia's most sought-after off-road destinations. Isuzu owners navigate its breathtaking landscapes and remote tracks in the ultimate I-⁠Venture Club Experience.",
      "kimberley-card-carousel_2x.jpg",
      "outback-state-of-mind",
    ),
    card(
      7,
      "One-tank Treks",
      "Here are some suggested weekend excursions out of our state capitals that let your 4WD D-MAX or MU-X flex its muscles on the sort of topography it’s built to conquer without requiring a second stop at the servo. Probably.",
      "one-tank-treks-card-carousel_2x.jpg",
      "one-tank-treks",
    ),
    card(
      8,
      "5 Reasons the D-MAX BLADE Was Built for Australian Adventures",
      "From winding coastal tracks to remote Outback trails, Australia is home to some of the world's most diverse and demanding driving conditions. That's exactly why the Isuzu D-MAX BLADE was developed.",
      "d-max-blade-card-carousel_2x.jpg",
      "5-reasons-the-d-max-blade-was-built-for-australian-adventures",
    ),
    card(
      9,
      "Is the Isuzu MU-X LS-T the ultimate ski wagon? (Yes.)",
      "Ski holidays are great in theory: crisp alpine air, scenic drives, and heroic après-ski. In reality, it’s all cold mornings, black ice, and too much gear. Never fear! The MU-⁠X LS-⁠T can help with (most of) that. ",
      "the-ultimate-ski-wagon-card-carousel_2x.jpg",
      "mu-x-ls-t-the-ultimate-ski-wagon",
    ),
  ],
};
