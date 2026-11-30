import { HeroCarouselSlide } from "@/components/sections/HeroCarouselSlide";
import { HeroCarouselSlider } from "@/components/sections/HeroCarouselSlider";
import type { HeroCarouselEntry } from "@/types/sections";

/**
 * Hero carousel: isuzuute.com.au `section.container-fluid > .row > .col-12 > .hero-banner-carousel` (Slick).
 * Specs: docs/research/components/home/hero-carousel.spec.md (wrapper), hero-carousel-slide.spec.md (slide)
 *
 * Server Component. Renders every slide here and hands the nodes to ONE client leaf in Slick's exact
 * DOM order: [clone of N-1], slide 0 … N-1, [clones of 0 … N-1] (2N+1 boxes; the reference's innerText
 * includes the clone text). A single slide renders alone: no clones, dots, arrows or autoplay.
 */
export function HeroCarousel({ id, slides, autoplay = true }: HeroCarouselEntry) {
  const count = slides.length;
  if (count === 0) return null;

  const order = count > 1 ? [count - 1, ...slides.map((_, i) => i), ...slides.map((_, i) => i)] : [0];
  // Track position of the real slide 0 (the only slide that gets fetchPriority="high").
  const firstReal = count > 1 ? 1 : 0;

  const nodes = order.map((slideIndex, pos) => (
    <HeroCarouselSlide key={`${pos}-${slides[slideIndex].id}`} slide={slides[slideIndex]} priority={pos === firstReal} />
  ));

  return <HeroCarouselSlider section={id.replace(/^section-/, "")} slides={nodes} count={count} autoplay={autoplay} />;
}
