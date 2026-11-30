import { FeatureSlide } from "@/components/sections/FeatureSlide";
import { RevealOnView } from "@/components/ui/RevealOnView";
import { cn } from "@/lib/utils";
import type { FeatureSplitEntry } from "@/types/sections";

/**
 * Feature split: isuzuute.com.au `.ch-feature-carousel` (single slide).
 * Spec: docs/research/components/home/feature-split.spec.md
 *
 * Slick's wrappers have no layout effect with one slide and are dropped:
 * section → carousel → slide → (img, img-mobile, panel → h2, p, a). The slide is the shared FeatureSlide.
 *
 * Tailwind conventions used here: pb-8 = 32px on Tailwind's scale; max-w-[1630px] is off-scale.
 * Easing comes from the globals.css @theme tokens.
 */
export function FeatureSplit(entry: FeatureSplitEntry) {
  return (
    <section data-section={entry.id.replace(/^section-/, "")} className="bg-white">
      {/* Carousel: scales in once when 75% visible (.ch-u-intersection-observer). */}
      <RevealOnView
        className={cn(
          "relative mx-auto max-w-[1630px] overflow-x-hidden pb-8",
          "scale-80 transition-transform duration-1000 ease-isz-reveal data-[triggered=true]:scale-100",
        )}
      >
        <FeatureSlide entry={entry} active="mount" />
      </RevealOnView>
    </section>
  );
}
