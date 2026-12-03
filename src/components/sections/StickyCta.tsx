import Link from "next/link";
import { cn } from "@/lib/utils";
import type { LinkItem } from "@/types/content";
import type { StickyCtaEntry } from "@/types/sections";

/**
 * Sticky CTA bar: isuzuute.com.au `div.component-content.ch-redesign > div.ch-sticky-cta`.
 * Spec: docs/research/components/home/sticky-cta.spec.md
 *
 * Must be the LAST child of the element holding the page sections: `sticky bottom-0` pins it to the
 * viewport bottom while that column is on screen, and it rests in flow at the column's end.
 *
 * - The pill is transparent and ignores pointer events; only the buttons are clickable.
 * - Line-heights on the buttons are UNITLESS (1.1 phone / 1 md+) so the icomoon ::after chevron
 *   inherits them as 13.2px / 12px, like the reference. Never switch these to px line-heights.
 * - `ease-[ease-in-out]` is CSS `ease-in-out`, not Tailwind's `ease-in-out` curve.
 */

const buttonBase = cn(
  "pointer-events-auto inline-flex min-w-0 cursor-pointer items-center justify-center rounded-[100px] border border-solid",
  "px-3 py-4 text-center font-rift-demi text-[18px] leading-[1.1] font-normal whitespace-normal text-white no-underline",
  "md:px-6 md:text-left md:leading-none md:whitespace-nowrap",
  "transition-[background-color,border,color] duration-[800ms] ease-[ease-in-out]",
  // chevron: icomoon U+E943, synthesised bold like the reference; line-height inherited (unitless)
  "after:ml-3 after:block after:font-icomoon after:text-[12px] after:font-bold after:text-white after:content-(--isz-icon-chevron-right)",
  "after:transition-[color] after:duration-[800ms] after:ease-[ease-in-out]",
);

const buttonTone = {
  primary: cn(
    "border-isz-brand-red bg-isz-brand-red",
    "hover:border-isz-brand-red-dark hover:bg-isz-brand-red-dark",
    "focus:border-isz-brand-red-dark focus:bg-isz-brand-red-dark",
    "active:border-isz-brand-red-dark active:bg-isz-brand-red-dark",
  ),
  secondary: cn(
    "border-isz-ink bg-isz-ink",
    "hover:border-isz-black hover:bg-isz-black",
    "focus:border-isz-black focus:bg-isz-black",
    "active:border-isz-black active:bg-isz-black",
  ),
} as const;

function StickyCtaButton({ cta, tone }: { cta: LinkItem; tone: keyof typeof buttonTone }) {
  return (
    <Link
      prefetch={false}
      href={cta.href}
      {...(cta.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={cn(buttonBase, buttonTone[tone])}
    >
      {cta.label}
    </Link>
  );
}

export function StickyCta({ id, primaryCta, secondaryCta }: StickyCtaEntry) {
  return (
    <div className="pointer-events-none sticky bottom-0 z-[1030] block w-full">
      <div
        data-section={id.replace(/^section-/, "")}
        className={cn(
          "pointer-events-none mx-auto grid auto-cols-fr grid-flow-col gap-3 bg-transparent",
          "px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))]",
          "md:w-fit",
        )}
      >
        {secondaryCta ? <StickyCtaButton cta={secondaryCta} tone="secondary" /> : null}
        <StickyCtaButton cta={primaryCta} tone="primary" />
      </div>
    </div>
  );
}
