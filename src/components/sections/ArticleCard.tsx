import Image from "next/image";
import { cn } from "@/lib/utils";
import { renderNowrap } from "@/lib/text";
import type { ArticleCard as ArticleCardEntry } from "@/types/sections";

/**
 * One news card: isuzuute.com.au `a.ch-card-carousel__slide.ch-card-carousel__slide-linked-slide`.
 * Spec: docs/research/components/home/news-carousel-card.spec.md
 *
 * The whole card is one link; the CTA is a span. No hooks or browser APIs, so it renders on the
 * server, but it is rendered by the CardCarouselTrack client leaf, which owns the slide state
 * (`current` / `next` → `data-current` / `data-next`).
 *
 * Width comes from the track's `--slide-w` (Slick: ceil(listWidth / slidesToShow)) minus the
 * horizontal margins. Below 1024 only the visible window is opaque: the current card at <768,
 * the current and next cards at 768–1023 (Slick `:not(.slick-active)` opacity .5, no transition).
 */

type Props = {
  card: ArticleCardEntry;
  /** First card of the visible window (Slick `.slick-current`). */
  current?: boolean;
  /** Card right after `current` (second visible card at 768–1023). */
  next?: boolean;
  /** -1 when the card is outside the visible window (Slick sets tabindex -1 on hidden slides). */
  tabIndex?: number;
  qaControlled?: string;
};

export function ArticleCard({ card, current, next, tabIndex, qaControlled }: Props) {
  const { title, excerpt, image, cta } = card;

  return (
    <a
      href={cta.href}
      {...(cta.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      tabIndex={tabIndex}
      data-current={current ? "" : undefined}
      data-next={next ? "" : undefined}
      data-qa-controlled={qaControlled}
      className={cn(
        "group relative mx-2 flex min-h-px w-[calc(var(--slide-w)_-_16px)] shrink-0 cursor-pointer flex-col last:mr-0",
        "lg:mx-4 lg:w-[calc(var(--slide-w)_-_32px)] lg:last:mr-0",
        "max-lg:opacity-50 max-lg:data-current:opacity-100 md:max-lg:data-next:opacity-100",
      )}
    >
      <Image
        src={image.url}
        alt={image.alt}
        width={image.width}
        height={image.height}
        data-defer=""
        draggable={false}
        className={cn(
          "block aspect-[1.25] h-auto w-full object-cover transition-[aspect-ratio] duration-300 ease-isz",
          "lg:group-hover:aspect-[1.3333333333] lg:group-focus:aspect-[1.3333333333] lg:group-active:aspect-[1.3333333333]",
        )}
      />
      <div
        className={cn(
          "flex h-full flex-col justify-between bg-white p-4 transition-[background-color,padding] duration-300 ease-isz",
          "lg:group-hover:bg-isz-grey-band lg:group-focus:bg-isz-grey-band lg:group-active:bg-isz-grey-band",
        )}
      >
        <div>
          <h4 className="mb-6 font-rift-demi text-[21px]/[21px] font-light text-isz-ink">{renderNowrap(title)}</h4>
          <p className="mb-6 font-aktiv text-[16px]/[24px] font-normal text-foreground">{renderNowrap(excerpt)}</p>
        </div>
        <span
          className={cn(
            "relative flex w-fit flex-col justify-center font-rift-demi text-[18px]/[1.2] font-normal text-isz-ink",
            // chevron: icomoon U+E943, synthesised bold like the reference
            "before:absolute before:-right-4 before:block before:font-icomoon before:text-[12px]/[1.2] before:font-bold before:text-isz-brand-red-dark before:content-(--isz-icon-chevron-right)",
            // underline: grows 0 → 100% (own hover, or the card's hover/focus/active from 1024)
            "after:block after:h-0.5 after:w-0 after:bg-isz-brand-red after:opacity-0 after:transition-[width,opacity] after:duration-500 after:ease-isz after:content-['']",
            "hover:after:w-full hover:after:opacity-100 active:after:w-full active:after:opacity-100",
            "lg:group-hover:after:w-full lg:group-hover:after:opacity-100 lg:group-focus:after:w-full lg:group-focus:after:opacity-100 lg:group-active:after:w-full lg:group-active:after:opacity-100",
          )}
        >
          {cta.label}
        </span>
      </div>
    </a>
  );
}
