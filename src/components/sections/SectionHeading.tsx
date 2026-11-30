import type { SectionHeadingEntry } from "@/types/sections";

/**
 * Section heading: isuzuute.com.au `section.range-page-title.title-description`.
 * Spec: docs/research/components/home/heading-partnerships.spec.md
 * (one component for heading-partnerships, heading-finance and heading-news).
 *
 * The reference's `div.row > div.col` (−25px margin / +25px padding, net zero) is dropped.
 * The h2's 20px top margin can't collapse through the container's 15px top padding.
 * The reference uses h1; h2 keeps one h1 per page with identical explicit type styles.
 * riftdemi has only a 400 face: font-medium (500) is requested like the reference and is not synthesised.
 */
export function SectionHeading({ id, heading, anchorId, description }: SectionHeadingEntry) {
  return (
    <section
      data-section={id.replace(/^section-/, "")}
      id={anchorId}
      className="block w-full bg-white font-aktiv text-[16px]/[24px] text-foreground"
    >
      <div className="mx-auto w-full max-w-full px-[25px] pt-[15px] pb-[34px] min-[1680px]:max-w-[1630px]">
        <h2 className="mt-[20px] text-center font-rift-demi text-[30px]/[30px] font-medium text-isz-ink min-[992px]:text-[48px]/[48px]">
          {heading}
        </h2>
        {description ? (
          <div className="mt-0 text-center min-[768px]:mt-[30px] min-[992px]:ml-[25%] min-[992px]:w-1/2">
            <p className="font-aktiv text-[16px]/[24px] text-foreground">{description}</p>
          </div>
        ) : null}
      </div>
    </section>
  );
}
