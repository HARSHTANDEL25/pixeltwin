import Link from "next/link";
import { toolIcons } from "@/components/icons";
import type { BuyingToolsEntry } from "@/types/sections";

/**
 * `sectionBuyingTools` with `variant: "bar"` (isuzuute.com.au `div.ch-buying-tools`).
 * Spec: docs/research/components/home/buying-tools-bar.spec.md
 *
 * Phone: 2×2 grid on a white card (margin 32px 0). md+: one equal-width row.
 * Hover (lg+ only, CSS): item bg fades to #eee, icon drops 4px, red underline grows.
 */
export function BuyingToolsBar({ id, items }: BuyingToolsEntry) {
  return (
    <div
      data-section={id.replace(/^section-/, "")}
      className="my-8 inline-block w-full bg-white p-8 md:my-0 md:bg-transparent"
    >
      <div className="mx-auto flex flex-wrap md:flex-nowrap xl:w-[1200px]">
        {items.map((item) => {
          const Icon = toolIcons[item.icon];
          return (
            <div
              key={item.id}
              className="group relative flex w-1/2 items-center justify-center border-b border-isz-grey-band bg-white py-8 text-center after:absolute after:top-0 after:right-0 after:block after:h-full after:w-px after:bg-isz-grey-band max-md:even:after:hidden md:w-full md:border-b-0 md:after:top-8 md:after:h-[calc(100%-64px)] md:last:after:hidden lg:hover:bg-isz-grey-hover lg:hover:transition-[background-color] lg:hover:duration-300 lg:hover:ease-[ease-in-out] [&:nth-last-child(-n+2)]:border-b-0"
            >
              <Link
                prefetch={false}
                href={item.href}
                className="relative flex cursor-pointer flex-col justify-center font-rift-demi text-[18px]/[1.2] font-normal text-isz-ink uppercase after:block after:h-[2px] after:w-0 after:bg-isz-brand-red after:opacity-0 after:transition-[width,opacity] after:duration-500 after:ease-[ease-in-out] focus-visible:outline-3 focus-visible:outline-current lg:group-hover:after:w-full lg:group-hover:after:opacity-100"
              >
                <Icon
                  aria-hidden="true"
                  className="mx-auto mb-4 block h-12 w-12 overflow-hidden fill-isz-brand-red align-middle transition-[transform] duration-300 ease-[ease-in-out] [transform:translateY(0)] lg:group-hover:[transform:translateY(4px)]"
                />
                <span className="block text-[18px]/[1.2]">{item.label}</span>
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
