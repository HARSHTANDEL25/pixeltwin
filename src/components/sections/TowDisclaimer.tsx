import { ChevronDownIcon } from "@/components/icons";
import type { TowDisclaimerEntry } from "@/types/sections";

/** Small print in a native <details>, like the site's "Disclaimer" accordion (red caret, 12px copy). */
export function TowDisclaimer({ heading, paragraphs, links, defaultOpen }: TowDisclaimerEntry) {
  return (
    <section data-section="tow-disclaimer" className="border-t border-line bg-white">
      <details open={defaultOpen} className="group mx-auto max-w-[1200px] px-4 py-[24px] md:px-6 lg:px-[30px]">
        <summary className="inline-flex cursor-pointer list-none items-center gap-[8px] text-[16px]/[24px] font-bold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink [&::-webkit-details-marker]:hidden">
          <ChevronDownIcon className="size-[12px] text-isuzu-red transition-transform group-open:rotate-180" />
          {heading}
        </summary>
        <div className="mt-[12px] space-y-[10px] text-[12px]/[18px] text-foreground">
          {paragraphs.map((p) => (
            <p key={p}>{p}</p>
          ))}
          {links?.length ? (
            <ul className="flex flex-wrap gap-x-[16px]">
              {links.map((l) => (
                <li key={l.href}>
                  <a href={l.href} className="text-isuzu-link underline-offset-2 hover:underline">
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </details>
    </section>
  );
}
