import Image from "next/image";
import { ChevronRightIcon } from "@/components/icons";
import { cn } from "@/lib/utils";
import type { TowCtasEntry } from "@/types/sections";

/** Closing calls to action on the site's grey "Buying Tools" band, with its pill buttons. */
export function TowCtas({ heading, intro, items }: TowCtasEntry) {
  return (
    <section data-section="tow-ctas" className="bg-panel py-[48px] lg:py-[64px]">
      <div className="mx-auto max-w-[1200px] px-4 md:px-6 lg:px-[30px]">
        <h2 className="text-center font-rift-demi text-[32px]/[32px] text-ink uppercase lg:text-[48px]/[48px]">{heading}</h2>
        {intro ? (
          <p className="mx-auto mt-[16px] max-w-[640px] text-center text-[16px]/[24px] text-foreground">{intro}</p>
        ) : null}
        <ul className="mx-auto mt-[32px] grid max-w-[840px] gap-[16px] md:grid-cols-2 md:gap-[24px]">
          {items.map((item) => (
            <li key={item.link.href} className="flex flex-col items-center bg-white px-[24px] py-[32px] text-center">
              <Image src={item.icon.url} alt={item.icon.alt} width={item.icon.width} height={item.icon.height} className="size-[48px]" />
              <p className="mt-[16px] max-w-[300px] text-[15px]/[22px] text-foreground">{item.description}</p>
              <a
                href={item.link.href}
                className={cn(
                  "mt-[20px] inline-flex h-[44px] items-center rounded-full px-[28px] font-rift-bold text-[16px]/[16px] text-white uppercase transition-colors duration-[800ms]",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
                  item.theme === "red" ? "bg-isuzu-red hover:bg-isuzu-red-dark" : "bg-ink hover:bg-ink-hover",
                )}
              >
                {item.link.label}
                <ChevronRightIcon className="ml-[14px] size-[12px]" />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
