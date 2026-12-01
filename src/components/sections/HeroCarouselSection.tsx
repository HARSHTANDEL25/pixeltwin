import { getImageProps } from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { ImageAsset } from "@/types/content";
import type { HeroCarouselEntry, HeroSlide } from "@/types/sections";
import { HeroCarouselSlider } from "./HeroCarouselSlider";

/*
 * Home hero carousel (spec: docs/research/components/home/hero-carousel.spec.md).
 * Breakpoints are the reference's CSS (767.98 / 991.98 / 1400 / 1679.98) written as Tailwind v4
 * max-[…] (width less than) / min-[…] (width at least) pairs. The picture source media
 * strings are copied from the reference's markup.
 */

/**
 * The reference renders slides 2-4's heading as a plain `h2` (48/48, 30/30 below 992px)
 * and every other heading/description as `h1.header-banner-block__title__bottom`.
 * `headingVariant: "eyebrow"` selects the h2 size.
 */

const SOURCE_MEDIA = {
  mobile: "(max-width: 767px)",
  tablet: "(max-width: 992px)",
  desktop: "(min-width: 993px)",
} as const;

/** Overlay placement ≥768px; below 768px every slide is a left-aligned panel. */
const TITLE_POSITION: Record<HeroSlide["textPosition"], string> = {
  "right-bottom": "items-end justify-end text-right",
  "right-middle": "items-end justify-center text-right",
  "left-middle": "justify-center",
};

/** riftdemi `h1.header-banner-block__title__bottom`: 120/110 ≥1680, 90/85, 60/60 (768–991), 45/41 phone. */
const DISPLAY_TEXT =
  "m-0 block font-rift-demi font-medium text-white [overflow-wrap:anywhere] text-[120px]/[110px] min-[992px]:max-[1680px]:text-[90px]/[85px] min-[768px]:max-[992px]:text-[60px]/[60px] max-[768px]:text-[45px]/[41px] max-[768px]:text-ink";

/** riftdemi `h2`: 48/48 ≥992, 30/30 below. */
const EYEBROW_TEXT =
  "m-0 block font-rift-demi font-medium text-black [overflow-wrap:anywhere] text-[48px]/[48px] max-[992px]:text-[30px]/[30px] max-[768px]:text-ink";

/** "\n" in copy = a line break. */
function lines(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  text.split("\n").forEach((part, i) => {
    if (i !== 0) nodes.push(<br key={i} />);
    nodes.push(part);
  });
  return nodes;
}

function imageProps(image: ImageAsset, priority: boolean) {
  return getImageProps({
    src: image.url,
    alt: image.alt,
    width: image.width,
    height: image.height,
    sizes: "100vw",
    // The reference loads every slide image eagerly; lazy images clipped by the track
    // would pop in mid-transition.
    ...(priority ? { priority: true } : { loading: "eager" as const }),
  }).props;
}

function SlidePicture({ slide, priority }: { slide: HeroSlide; priority: boolean }) {
  const mobile = imageProps(slide.imageMobile, priority);
  const tablet = imageProps(slide.imageTablet, priority);
  const desktop = imageProps(slide.imageDesktop, priority);
  return (
    <picture className="block w-full">
      <source media={SOURCE_MEDIA.mobile} srcSet={mobile.srcSet ?? mobile.src} sizes={mobile.sizes} />
      <source media={SOURCE_MEDIA.tablet} srcSet={tablet.srcSet ?? tablet.src} sizes={tablet.sizes} />
      <source media={SOURCE_MEDIA.desktop} srcSet={desktop.srcSet ?? desktop.src} sizes={desktop.sizes} />
      <img {...desktop} alt={slide.imageDesktop.alt} draggable={false} className="block h-full w-full object-cover object-center align-middle" />
    </picture>
  );
}

function SlideContent({ slide, priority }: { slide: HeroSlide; priority: boolean }) {
  const desktopHidden = !slide.showTextOnDesktop && "min-[768px]:hidden";
  const headingClass = slide.headingVariant === "eyebrow" ? EYEBROW_TEXT : DISPLAY_TEXT;
  return (
    <Link
      href={slide.link.href}
      prefetch={false}
      draggable={false}
      {...(slide.link.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="relative block focus-visible:outline-[3px] focus-visible:-outline-offset-[3px] focus-visible:outline-white focus-visible:outline-solid"
    >
      <div className="relative flex h-[700px] overflow-hidden min-[992px]:max-h-[70vh] min-[992px]:min-h-[370px] min-[768px]:max-[992px]:h-[500px] max-[768px]:h-[300px]">
        <SlidePicture slide={slide} priority={priority} />
      </div>
      <div className="absolute inset-0 z-[3] flex w-full flex-col max-[768px]:relative max-[768px]:bg-panel-grey">
        <div
          className={cn(
            "relative flex h-full flex-col items-start justify-end",
            "px-[145px] pt-[60px] pb-[130px] min-[992px]:max-[1400.02px]:px-[80px] min-[992px]:max-[1400.02px]:pb-[70px] min-[768px]:max-[992px]:px-[80px] min-[768px]:max-[992px]:pb-[100px]",
            "max-[768px]:max-w-full max-[768px]:px-[25px] max-[768px]:pt-[18px] max-[768px]:pb-[35px]",
            TITLE_POSITION[slide.textPosition],
            "max-[768px]:items-start max-[768px]:justify-start max-[768px]:text-left",
            // MoveDown / MoveUp (.5s, delay .5s, ease): hidden + 10% down unless the slide is active.
            "[transform:translate3d(0,10%,0)] opacity-0 transition-[opacity,transform] delay-500 duration-500 ease-[ease]",
            "group-data-[active=true]/slide:[transform:none] group-data-[active=true]/slide:opacity-100 group-data-[instant=true]/hero:transition-none",
          )}
        >
          {slide.heading ? <p className={cn(headingClass, desktopHidden)}>{lines(slide.heading)}</p> : null}
          {slide.description ? (
            <p className={cn(DISPLAY_TEXT, desktopHidden)}>
              {lines(slide.description)}
              {slide.descriptionSup ? (
                <sup className="relative top-[-0.5em] align-baseline text-[75%] leading-[0]">{slide.descriptionSup}</sup>
              ) : null}
            </p>
          ) : null}
          <span className="mt-[26px] block rounded-[25px] border border-solid border-brand-red bg-brand-red px-[22.4px] py-[12px] text-center align-middle font-rift-demi text-[16px]/[24px] font-normal tracking-[0] whitespace-nowrap text-white uppercase transition-all duration-[800ms] ease-[ease] select-none after:ml-[10px] after:inline-block after:h-[12px] after:w-[12px] after:bg-[url(/images/hero/b49d073844cecfbf13d700671f65d1d1.png)] after:bg-[length:100%_auto] after:bg-center after:bg-no-repeat after:content-[''] hover:border-[rgb(142,14,0)] hover:bg-[rgb(142,14,0)]">
            {slide.link.label}
          </span>
        </div>
      </div>
    </Link>
  );
}

/** Accessible name for a slide's dot, from its own copy. */
function slideName(slide: HeroSlide): string {
  const text = [slide.heading, slide.description].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
  return text || slide.link.label;
}

export function HeroCarouselSection({ label, intervalMs, slides, previousLabel, nextLabel }: HeroCarouselEntry) {
  return (
    <section data-section="hero-carousel" aria-roledescription="carousel" aria-label={label} className="px-[25px]">
      <div className="mx-[-25px] flex flex-wrap">
        <div className="relative min-h-px w-full max-w-full shrink-0 grow-0 basis-full">
          <HeroCarouselSlider
            slides={slides.map((slide, i) => (
              <SlideContent key={i} slide={slide} priority={i === 0} />
            ))}
            slideNames={slides.map(slideName)}
            intervalMs={intervalMs}
            previousLabel={previousLabel}
            nextLabel={nextLabel}
          />
        </div>
      </div>
    </section>
  );
}
