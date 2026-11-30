import { CardCarouselTrack } from "@/components/sections/CardCarouselTrack";
import type { CardCarouselEntry } from "@/types/sections";

/**
 * News card carousel: isuzuute.com.au `section.theme-light--bg > .container.ch-u-p-0 > .ch-card-carousel`.
 * Specs: docs/research/components/home/news-carousel.spec.md (shell), news-carousel-card.spec.md (card)
 *
 * Server Component: section + container. Everything from `.ch-card-carousel` down (arrows, track,
 * cards, dots) is the CardCarouselTrack client leaf. The reference's empty `div.ch-u-text-center`
 * (0px tall, no content) is not rendered.
 */
export function CardCarousel({ id, cards }: CardCarouselEntry) {
  if (cards.length === 0) return null;

  return (
    <section data-section={id.replace(/^section-/, "")} className="bg-white">
      <div className="mx-auto w-full p-0 transition-[max-width] duration-200 ease-isz md:max-w-[768px] lg:max-w-[1024px] xl:max-w-[1280px] wide:max-w-[1630px]">
        <CardCarouselTrack cards={cards} />
      </div>
    </section>
  );
}
