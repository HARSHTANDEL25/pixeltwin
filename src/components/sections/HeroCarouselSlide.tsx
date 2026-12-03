import { getImageProps } from "next/image";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { ImageAsset } from "@/types/content";
import type { HeroSlide } from "@/types/sections";

/**
 * One hero slide: isuzuute.com.au `.header-banner-block` inside the hero Slick track.
 * Spec: docs/research/components/home/hero-carousel-slide.spec.md
 *
 * Renders the slide's `a` (or `div` without a CTA) and everything below it. The slide WRAPPER
 * (`group/slide`, `data-active`, `aria-hidden`, height rules) is rendered by the client leaf
 * HeroCarouselSlider, because only it knows which slide is active. The reveal animation below
 * keys off that wrapper via `group-data-[active=true]/slide:`.
 *
 * The reference nests a `button` inside the `a` (invalid HTML); the CTA here is a styled `span`.
 */

type TextAlign = NonNullable<HeroSlide["textAlign"]>;

// ≥768 only. Phone is always items-start / text-left / justify-start (base classes on the title).
const titleAlign: Record<TextAlign, string> = {
  "left-top": "md:items-start md:justify-start",
  "left-middle": "md:items-start md:justify-center",
  "left-bottom": "md:items-start md:justify-end",
  "right-top": "md:items-end md:text-right md:justify-start",
  "right-middle": "md:items-end md:text-right md:justify-center",
  "right-bottom": "md:items-end md:text-right md:justify-end",
};

function srcOf(asset: ImageAsset, alt: string): string {
  const { props } = getImageProps({ src: asset.url, width: asset.width, height: asset.height, alt });
  return props.srcSet ?? props.src;
}

/** "\n" → <br>, no extra spaces. */
function renderLines(text: string): ReactNode {
  return text.split("\n").map((line, i) => (
    <Fragment key={i}>
      {i > 0 && <br />}
      {line}
    </Fragment>
  ));
}

export function HeroCarouselSlide({ slide, priority = false }: { slide: HeroSlide; priority?: boolean }) {
  const { heading, eyebrow, cta, image, imageTablet, imageMobile, hideTextOnDesktop, textAlign = "left-bottom" } = slide;

  const { props: imgProps } = getImageProps({
    src: image.url,
    width: image.width,
    height: image.height,
    alt: image.alt,
    // Slide 0 is the LCP image. Every other slide (and clone) waits for DeferredImages, which loads
    // them right after window.load, so autoplay never reveals an empty slide.
    loading: priority ? "eager" : "lazy",
    fetchPriority: priority ? "high" : undefined,
  });

  const body = (
    <>
      <div className="relative flex h-[300px] overflow-hidden md:h-full">
        <picture className="block w-full">
          <source media="(max-width: 767px)" srcSet={srcOf(imageMobile, imageMobile.alt)} />
          <source media="(max-width: 992px)" srcSet={srcOf(imageTablet, imageTablet.alt)} />
          <img {...imgProps} data-defer={priority ? undefined : ""} alt={image.alt} className="block h-full w-full object-cover object-[50%_50%]" />
        </picture>
      </div>
      <div className="relative z-[3] h-auto bg-isz-grey-band md:absolute md:inset-0 md:flex md:w-full md:flex-col md:bg-transparent">
        <div
          className={cn(
            "relative flex h-full max-w-full flex-col items-start justify-start text-left",
            "pt-[18px] pr-[25px] pb-[35px] pl-[25px]",
            "md:pt-[60px] md:pr-[80px] md:pb-[100px] md:pl-[80px]",
            "min-[992px]:pb-[70px]",
            "min-[1401px]:pr-[145px] min-[1401px]:pb-[130px] min-[1401px]:pl-[145px]",
            titleAlign[textAlign],
            "animate-hero-move-down group-data-[active=true]/slide:animate-hero-move-up",
          )}
        >
          {eyebrow ? (
            <p
              className={cn(
                "m-0 font-rift-demi text-[30px]/[30px] font-medium text-isz-ink",
                "md:text-white min-[992px]:text-[48px]/[48px] min-[992px]:text-black",
                hideTextOnDesktop && "md:hidden",
              )}
            >
              {eyebrow}
            </p>
          ) : null}
          <h2
            className={cn(
              "m-0 block font-rift-demi text-[45px]/[41px] font-medium text-isz-ink",
              "md:text-[60px]/[60px] md:text-white",
              "min-[992px]:text-[90px]/[85px] min-[1680px]:text-[120px]/[110px]",
              hideTextOnDesktop && "md:hidden",
            )}
          >
            {renderLines(heading)}
          </h2>
          {cta ? (
            <span
              className={cn(
                "mt-[26px] block rounded-[25px] border border-solid border-isz-brand-red bg-isz-brand-red px-[22.4px] py-[12px]",
                "text-center align-middle font-rift-demi text-[16px]/[24px] font-normal tracking-[0px] whitespace-nowrap text-white uppercase",
                "transition-all duration-[800ms] ease-[ease] hover:border-isz-brand-red-dark hover:bg-isz-brand-red-dark",
                "after:ml-[10px] after:inline-block after:size-[12px] after:bg-[url(/images/btn-chevron-white.png)] after:bg-[length:100%] after:bg-center after:bg-no-repeat after:content-['']",
              )}
            >
              {cta.label}
            </span>
          ) : null}
        </div>
      </div>
    </>
  );

  if (!cta) return <div className="relative block h-full">{body}</div>;

  return (
    <Link
      prefetch={false}
      href={cta.href}
      {...(cta.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={cn(
        "relative block h-full no-underline hover:no-underline focus:no-underline",
        "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white",
      )}
    >
      {body}
    </Link>
  );
}
