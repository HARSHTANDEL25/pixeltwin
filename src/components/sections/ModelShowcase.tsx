import Image, { getImageProps } from "next/image";
import { Fragment, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { ModelShowcaseEntry } from "@/types/sections";

/**
 * Model showcase: isuzuute.com.au `section#unlockyouradventure.choose-your-vehicle`.
 * Spec: docs/research/components/home/model-showcase.spec.md
 *
 * Column index picks the A/B layout variant (padding set, ≥1400 offset, outline anchored
 * left or right). The outline reveal (≥992) is CSS only: hovering a card's vehicle div or CTA
 * (`data-hover-trigger`) fades in that card's outline. The h2's `::after` in the walk is an
 * empty zero-width inline (the h2 stays 70px tall), so it is not rebuilt.
 * The vehicle images are inline + `vertical-align: middle` inside inline links, like the reference.
 */

/** Model names like D-MAX / MU-X (not "7-seat") never break across lines: `span.text-nowrap`. */
const MODEL_NAME = /(?<![\w-])([A-Z]+-[A-Z]+)(?![\w-])/;

function nowrapModelNames(text: string): ReactNode[] {
  return text.split(MODEL_NAME).map((part, i) =>
    i % 2 === 1 ? (
      <span key={i} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      part
    ),
  );
}

const OUTLINE_TRANSITION = "transition-all duration-[500ms] ease-[ease]";

const COLUMN_VARIANTS = [
  {
    // Column A
    column:
      "px-[15px] min-[576px]:pl-[30px] min-[768px]:pl-[60px] min-[992px]:pr-[30px] min-[1400px]:ml-[8.33333%] min-[1400px]:pl-[30px] min-[1400px]:pr-[15px]",
    outline:
      "left-[-110px] min-[1400px]:left-[-190px] min-[992px]:group-has-[[data-hover-trigger]:hover]/card:left-[10px] min-[1400px]:group-has-[[data-hover-trigger]:hover]/card:left-[-90px]",
  },
  {
    // Column B
    column:
      "px-[15px] min-[576px]:pl-[30px] min-[768px]:pl-[15px] min-[768px]:pr-[60px] min-[992px]:pl-[30px] min-[1400px]:pl-[15px] min-[1400px]:pr-[30px]",
    outline:
      "right-[-140px] min-[1200px]:right-[-135px] min-[1400px]:right-[-125px] min-[992px]:group-has-[[data-hover-trigger]:hover]/card:right-[-70px] min-[1200px]:group-has-[[data-hover-trigger]:hover]/card:right-[-35px] min-[1400px]:group-has-[[data-hover-trigger]:hover]/card:right-[-25px]",
  },
] as const;

export function ModelShowcase({ id, heading, description, backgroundImage, models }: ModelShowcaseEntry) {
  const descriptionLines = description ? description.split("\n") : [];
  // CSS background, so it goes through the image loader by hand (the AVIF re-encode).
  const backgroundSrc = getImageProps({
    src: backgroundImage.url,
    width: backgroundImage.width,
    height: backgroundImage.height,
    alt: "",
  }).props.src;

  return (
    <section
      data-section={id.replace(/^section-/, "")}
      id="unlockyouradventure"
      className="mb-[30px] block w-full font-aktiv text-[16px]/[24px] text-foreground"
    >
      <div className="mx-auto w-full max-w-full px-[25px] min-[1680px]:max-w-[1630px]">
        <div
          className="mx-[-25px] flex flex-wrap bg-[#e6e6e6] bg-cover bg-position-[50%_-90px] bg-no-repeat"
          style={{ backgroundImage: `url(${backgroundSrc})` }}
        >
          <div className="relative min-h-px w-full max-w-full flex-[0_0_100%] px-[25px]">
            <h2 className="relative z-[23] mt-[50px] mb-[30px] text-center font-rift-demi text-[30px]/[30px] font-medium tracking-normal text-isz-red min-[768px]:text-[48px]/[30px] min-[992px]:mt-[60px] min-[992px]:text-[70px]/[70px]">
              {heading}
            </h2>
            {description ? (
              <div className="relative z-[19] mx-auto pb-[55px] text-center font-aktiv text-[16px]/[24px] font-normal text-foreground">
                {descriptionLines.map((line, i) => (
                  <Fragment key={i}>
                    {i > 0 ? (
                      <>
                        <br className="hidden min-[576px]:block" />{" "}
                      </>
                    ) : null}
                    {nowrapModelNames(line)}
                  </Fragment>
                ))}
              </div>
            ) : null}
          </div>
          {models.map((model, index) => {
            const variant = COLUMN_VARIANTS[index % 2];
            return (
              <div
                key={model.id}
                className={cn(
                  "group/card relative min-h-px w-full max-w-[50%] flex-[0_0_50%] pb-[70px] text-center min-[1400px]:max-w-[41.66667%] min-[1400px]:flex-[0_0_41.66667%]",
                  variant.column,
                )}
              >
                {model.outlineImage ? (
                  <div
                    aria-hidden="true"
                    className={cn(
                      "absolute top-[-142px] hidden w-[800px] opacity-0 min-[576px]:block min-[992px]:group-has-[[data-hover-trigger]:hover]/card:opacity-100",
                      OUTLINE_TRANSITION,
                      variant.outline,
                    )}
                  >
                    <Image
                      src={model.outlineImage.url}
                      alt={model.outlineImage.alt}
                      width={model.outlineImage.width}
                      height={model.outlineImage.height}
                      className="inline h-auto w-[800px] max-w-full align-middle"
                    />
                  </div>
                ) : null}
                <div data-hover-trigger="" className="relative z-[22] block">
                  <a href={model.cta.href}>
                    <Image
                      src={model.image.url}
                      alt={model.image.alt}
                      width={model.image.width}
                      height={model.image.height}
                      className="inline h-auto max-h-[310px] w-auto max-w-full align-middle"
                    />
                  </a>
                </div>
                <div>
                  <a
                    href={model.cta.href}
                    data-hover-trigger=""
                    className="mt-[30px] inline-block cursor-pointer rounded-[25px] border border-solid border-isz-brand-red bg-transparent px-[22.4px] py-[12px] text-center align-middle font-rift-demi text-[16px]/[24px] font-normal tracking-[0px] whitespace-nowrap text-black uppercase transition-all duration-[800ms] ease-[ease] after:ml-[14px] after:inline-block after:h-[12px] after:w-[12px] after:bg-[url(/images/btn-chevron-red.png)] after:bg-size-[100%] after:bg-center after:bg-no-repeat after:transition-all after:duration-[800ms] after:ease-[ease] after:content-[''] hover:border-isz-brand-red hover:bg-isz-brand-red hover:text-white hover:opacity-[0.9] hover:after:bg-[url(/images/btn-chevron-white.png)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-isz-brand-red"
                  >
                    {nowrapModelNames(model.cta.label)}
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
