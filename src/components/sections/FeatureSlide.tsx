import Image from "next/image";
import Link from "next/link";
import { ActivateOnMount } from "@/components/ui/ActivateOnMount";
import { renderNowrap } from "@/lib/text";
import { cn } from "@/lib/utils";
import type { FeatureSplitEntry } from "@/types/sections";

/**
 * One feature slide: isuzuute.com.au `.ch-feature-carousel__slide` (desktop img, mobile img, panel → h2, p, CTA).
 * Shared by FeatureSplit (single slide) and FeatureCarouselTrack (N slides + clones).
 * Specs: docs/research/components/home/feature-split.spec.md, feature-carousel.spec.md
 *
 * No hooks and no "use client": renders on the server for FeatureSplit and inside the carousel's client leaf.
 *
 * Tailwind conventions used here:
 * - Spacing/size on Tailwind's scale where it equals the measured px (-mt-12 = -48px, p-12 = 48px,
 *   px-16 = 64px, py-20 = 80px, h-0.5 = 2px). Arbitrary values only for off-scale measurements (min-h-[549px]).
 * - Type always sets size AND line-height: text-3xl/none = 30px/30px, text-5xl/none = 48px/48px,
 *   text-base/6 = 16px/24px, text-lg/[1.2] = 18px/21.6px.
 */

const panelBg: Record<NonNullable<FeatureSplitEntry["panelTheme"]>, string> = {
  light: "bg-white",
  dark: "bg-isz-panel-dark",
  black: "bg-isz-panel-black",
  transparent: "bg-transparent",
};

// textTheme: unset keeps the reference defaults (h2 #282828, p #494949).
const headingColor = { default: "text-isz-ink", light: "text-white", dark: "text-isz-ink" } as const;
const bodyColor = { default: "text-foreground", light: "text-white", dark: "text-isz-ink" } as const;

const textAlignClass: Record<NonNullable<FeatureSplitEntry["textAlign"]>, string> = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
};


export type FeatureSlideProps = {
  entry: FeatureSplitEntry;
  /**
   * Panel slide-in state (≥768): `"mount"` = the panel activates itself after first paint (single slide,
   * Slick init); a boolean = controlled by a carousel (`data-active="true"` while this slide is current).
   */
  active: "mount" | boolean;
  /** Carousel clone (wrap-around copy): hidden from assistive tech and not focusable. */
  clone?: boolean;
  /** Extra classes on the slide root (carousel: `shrink-0`). */
  className?: string;
  /**
   * "deferred": carousel slides parked off-screen in the track. Lazy, plus `data-defer` so
   * DeferredImages loads them once the section nears the viewport (a slide change never flashes).
   */
  imageLoading?: "lazy" | "deferred";
  /** QA hook: `data-qa-controlled` on the slide root. */
  qaControlled?: string;
};

export function FeatureSlide({ entry, active, clone, className, imageLoading, qaControlled }: FeatureSlideProps) {
  const {
    heading,
    body,
    cta,
    image,
    imageMobile,
    panelTheme = "light",
    textTheme,
    alignment = "left",
    textAlign = "left",
  } = entry;
  const tone = textTheme ?? "default";

  const panelClassName = cn(
    "z-1 -mt-12 w-[calc(100%-2rem)] p-8 *:mb-8 *:last:mb-0",
    "md:my-16 md:mr-0 md:-ml-px md:w-min md:min-w-2/5 md:p-12",
    "md:translate-y-1/2 md:opacity-0 md:transition-[translate,opacity] md:duration-1000 md:ease-isz",
    "md:data-[active=true]:translate-y-0 md:data-[active=true]:opacity-100",
    "lg:px-16 lg:py-20",
    panelBg[panelTheme],
    textAlignClass[textAlign],
  );

  const panelContent = (
    <>
      <h2 className={cn("font-montserrat text-3xl/none font-light lg:text-5xl/none", headingColor[tone])}>
        {heading}
      </h2>
      <p className={cn("font-aktiv text-base/6 font-normal", bodyColor[tone])}>{renderNowrap(body)}</p>
      {cta ? (
        <Link
          prefetch={false}
          href={cta.href}
          {...(cta.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          className={cn(
            "relative inline-flex flex-col justify-center font-rift-demi text-lg/[1.2] font-normal text-isz-ink",
            // chevron: icomoon U+E943, synthesised bold like the reference
            "before:absolute before:-right-4 before:block before:font-icomoon before:text-xs/[1.2] before:font-bold before:text-isz-brand-red-dark before:content-(--isz-icon-chevron-right)",
            // underline: grows 0 → 100% on hover/focus/active
            "after:block after:h-0.5 after:w-0 after:bg-isz-brand-red after:opacity-0 after:transition-[width,opacity] after:duration-500 after:ease-isz after:content-['']",
            "hover:after:w-full hover:after:opacity-100 focus:after:w-full focus:after:opacity-100 active:after:w-full active:after:opacity-100",
          )}
        >
          {cta.label}
        </Link>
      ) : null}
    </>
  );

  return (
    <div
      className={cn(
        "relative flex h-full min-h-px w-full flex-col items-center justify-start",
        "md:h-auto md:min-h-[329px] md:flex-row md:overflow-hidden",
        "lg:min-h-[439px] xl:min-h-[549px] wide:min-h-[699px]",
        alignment === "right" && "md:justify-end",
        className,
      )}
      aria-hidden={clone || undefined}
      inert={clone || undefined}
      data-qa-controlled={qaControlled}
    >
      <Image
        src={image.url}
        alt={image.alt}
        width={image.width}
        height={image.height}
        loading="lazy"
        data-defer={imageLoading === "deferred" ? "" : undefined}
        className="hidden size-full object-cover align-middle md:absolute md:top-0 md:left-0 md:block"
      />
      <Image
        src={imageMobile.url}
        alt={imageMobile.alt}
        width={imageMobile.width}
        height={imageMobile.height}
        loading="lazy"
        data-defer={imageLoading === "deferred" ? "" : undefined}
        className="block aspect-[1.25] size-full object-cover align-middle md:hidden"
      />

      {/* Panel: slides up + fades in from md when active (Slick .slick-active). */}
      {active === "mount" ? (
        <ActivateOnMount className={panelClassName}>{panelContent}</ActivateOnMount>
      ) : (
        <div className={panelClassName} data-active={active ? "true" : undefined}>
          {panelContent}
        </div>
      )}
    </div>
  );
}
