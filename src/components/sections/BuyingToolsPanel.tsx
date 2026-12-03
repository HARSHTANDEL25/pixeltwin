import Image from "next/image";
import Link from "next/link";
import type { BuyingToolsEntry, ToolIcon } from "@/types/sections";

/**
 * Buying tools, `panel` variant: isuzuute.com.au `section#anchorBuyingTool` (grey band, h2 + 4 icon links).
 * Spec: docs/research/components/home/buying-tools.spec.md
 *
 * The reference's `div.row > div.col` wrappers are net zero and are dropped; the section is
 * `flex flex-col` so the h2's top margin (and the phone ul's bottom margin) stay inside the band.
 * Breakpoints: base = phone (<768, reference max-width 767.98px), `md:` = 768+, hover only at
 * `min-[992px]:` (reference @media (min-width:992px)).
 */

const iconSrc: Record<ToolIcon, string> = {
  testDrive: "/images/buying-tools-icons_test-drive.svg",
  brochure: "/images/buying-tools-icons_brochure.svg",
  buildQuote: "/images/buying-tools-icons_build-quote.svg",
  findDealer: "/images/buying-tools-icons_find-a-dealer.svg",
};

// Reference .buying-tools__item--ease-in{n}: slideicons .3s ease-out (.05 + .1n)s forwards.
const animationDelay = [
  "[animation-delay:50ms]",
  "[animation-delay:150ms]",
  "[animation-delay:250ms]",
  "[animation-delay:350ms]",
  "[animation-delay:450ms]",
  "[animation-delay:550ms]",
  "[animation-delay:650ms]",
  "[animation-delay:750ms]",
  "[animation-delay:850ms]",
] as const;

export function BuyingToolsPanel({ id, heading, anchorId, items }: BuyingToolsEntry) {
  return (
    <section
      id={anchorId}
      data-section={id.replace(/^section-/, "")}
      className="mb-[30px] flex flex-col bg-isz-grey-band px-[25px] md:h-[365px]"
    >
      {heading ? (
        <h2 className="mt-[50px] mb-[30px] text-left font-rift-demi text-[30px]/[30px] font-medium text-isz-ink md:mt-[85px] md:mb-[50px] md:text-center md:text-[48px]/[48px]">
          {heading}
        </h2>
      ) : null}
      <ul className="mb-[60px] flex list-none flex-col justify-center md:mb-0 md:flex-row md:pt-[32px]">
        {items.map((item, index) => (
          <li
            key={item.id}
            className={`mb-[30px] flex h-[25px] w-[150px] list-none text-center transition-[transform,opacity] duration-500 ease-[ease] last:mb-0 md:list-item md:h-auto md:mb-0 animate-slideicons ${animationDelay[index % animationDelay.length]}`}
          >
            <Link
              prefetch={false}
              href={item.href}
              className="group flex w-full cursor-pointer items-center font-rift-demi text-[18px]/[27px] font-normal text-isz-ink-soft uppercase no-underline after:block after:mt-[1px] after:h-[2px] after:w-[1%] after:bg-isz-brand-red after:opacity-0 after:transition-[width,opacity] after:duration-500 after:ease-[ease] after:content-[''] hover:text-isz-ink-soft hover:no-underline md:inline-block md:w-auto min-[992px]:hover:after:w-full min-[992px]:hover:after:opacity-100"
            >
              <Image
                src={iconSrc[item.icon]}
                alt=""
                width={40}
                height={40}
                className="mr-[15px] block h-auto w-[24px] [transform:translateY(0)] transition-[transform] duration-500 ease-[ease] md:mx-auto md:mb-[15px] md:w-[40px] min-[992px]:group-hover:[transform:translateY(5px)]"
              />
              <span className="block md:inline">{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
