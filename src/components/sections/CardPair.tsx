import Image from "next/image";
import Link from "next/link";
import { renderNowrap } from "@/lib/text";
import { cn } from "@/lib/utils";
import type { ImageAsset, LinkItem } from "@/types/content";
import type { CardPairEntry } from "@/types/sections";

/**
 * Card pair: isuzuute.com.au `section.card-pair` (offers / owners / finance instances).
 * Spec: docs/research/components/home/card-pair-offers.spec.md
 *
 * The reference nests text-row > col-title > title-wrapper > (title, col-link > link)
 * plus a duplicate col-link-mobile shown <992. Those wrappers only re-flow the same
 * geometry, so per spec this renders ONE CTA wrapper whose layout switches at 992px.
 */

const imgClass =
  "block size-full object-cover transition-all duration-500 ease-[ease] hover:[transform:scale(1.07)]";

function linkProps(link: LinkItem) {
  return link.external ? { target: "_blank", rel: "noopener noreferrer" } : {};
}

function CardImages({ image, imageMobile }: { image: ImageAsset; imageMobile?: ImageAsset }) {
  if (!imageMobile) {
    return (
      <Image
        src={image.url}
        alt={image.alt}
        width={image.width}
        height={image.height}
        sizes="(min-width: 768px) 50vw, 100vw"
        className={imgClass}
      />
    );
  }
  return (
    <>
      <Image
        src={imageMobile.url}
        alt={imageMobile.alt}
        width={imageMobile.width}
        height={imageMobile.height}
        sizes="100vw"
        className={cn(imgClass, "md:hidden")}
      />
      <Image
        src={image.url}
        alt={image.alt}
        width={image.width}
        height={image.height}
        sizes="(min-width: 1630px) 815px, 50vw"
        className={cn(imgClass, "hidden md:block")}
      />
    </>
  );
}

export function CardPair({ id, cards }: CardPairEntry) {
  return (
    <section data-section={id.replace(/^section-/, "")} className="overflow-hidden bg-white pb-[15px] md:pb-[30px]">
      <div className="mx-auto w-full max-w-[1630px] p-0">
        <div className="m-0 flex flex-wrap">
          {cards.map((card, i) => (
            <div
              key={card.id}
              className={cn(
                "relative mb-[15px] min-h-px w-full md:mb-0 md:max-w-1/2 md:flex-[0_0_50%]",
                i % 2 === 0 ? "md:pr-[15px]" : "md:pl-[15px]",
              )}
            >
              <div className="h-full bg-isz-grey-hover">
                <div className="overflow-hidden">
                  <Link prefetch={false} href={card.cta.href} {...linkProps(card.cta)}>
                    <CardImages image={card.image} imageMobile={card.imageMobile} />
                  </Link>
                </div>
                <div className="mx-[25px] mt-[25px] flex flex-col justify-between pb-[25px] min-[992px]:flex-row">
                  <div className="m-0 font-rift-demi text-[30px]/[30px] font-normal normal-case text-isz-ink">
                    <Link prefetch={false} href={card.cta.href} {...linkProps(card.cta)} className="text-isz-ink no-underline">
                      {renderNowrap(card.title)}
                    </Link>
                  </div>
                  <div
                    className={cn(
                      "mt-[15px] flex items-center justify-start pt-[3px] text-left",
                      "min-[992px]:mt-0 min-[992px]:shrink-0 min-[992px]:self-start min-[992px]:justify-end min-[992px]:text-right min-[992px]:whitespace-nowrap",
                    )}
                  >
                    <Link
                      prefetch={false}
                      href={card.cta.href}
                      {...linkProps(card.cta)}
                      className={cn(
                        "block font-rift-demi text-[18px]/[18px] font-normal text-isz-ink uppercase no-underline",
                        // underline bar: ≥992 only; width animates, opacity jumps
                        "min-[992px]:after:mt-px min-[992px]:after:block min-[992px]:after:h-[2px] min-[992px]:after:w-[1%] min-[992px]:after:bg-isz-brand-red min-[992px]:after:opacity-0 min-[992px]:after:content-['']",
                        "min-[992px]:after:transition-[width] min-[992px]:after:duration-500 min-[992px]:after:ease-[ease]",
                        "min-[992px]:hover:after:w-full min-[992px]:hover:after:max-w-[calc(100%-22px)] min-[992px]:hover:after:opacity-100",
                      )}
                    >
                      {card.cta.label}{" "}
                      <span
                        aria-hidden="true"
                        className="before:relative before:-top-px before:ml-[10px] before:inline-block before:font-icomoon before:text-[13.5px]/[13.5px] before:font-bold before:text-isz-brand-red before:content-(--isz-icon-chevron-right)"
                      />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
