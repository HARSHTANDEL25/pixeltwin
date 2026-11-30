import { FeatureCarouselTrack } from "@/components/sections/FeatureCarouselTrack";
import { RevealOnView } from "@/components/ui/RevealOnView";
import { cn } from "@/lib/utils";
import type { FeatureCarouselEntry } from "@/types/sections";

/**
 * Feature carousel: isuzuute.com.au `.ch-feature-carousel` with N slides (Partnerships).
 * Spec: docs/research/components/home/feature-carousel.spec.md
 *
 * section → reveal div → (wrapper → viewport → track → slides; nav) + dots.
 * The slides are the shared FeatureSlide (same markup as FeatureSplit); the track, arrows and dots live in
 * the FeatureCarouselTrack client leaf. pb-8 = 32px on Tailwind's scale; max-w-[1630px] is off-scale.
 */
export function FeatureCarousel({ id, slides }: FeatureCarouselEntry) {
  if (slides.length === 0) return null;

  return (
    <section data-section={id.replace(/^section-/, "")} className="bg-white">
      {/* Carousel: scales in once when 75% visible (.ch-u-intersection-observer). */}
      <RevealOnView
        className={cn(
          "relative mx-auto max-w-[1630px] overflow-x-hidden pb-8",
          "scale-80 transition-transform duration-1000 ease-isz-reveal data-[triggered=true]:scale-100",
        )}
      >
        <FeatureCarouselTrack slides={slides} />
      </RevealOnView>
    </section>
  );
}
