import Image from "next/image";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { NavItem, NavToolIcon, NavToolLink } from "@/types/sections";

/**
 * Site header mega-menu panels (≥992px) and their drill-down (<992px) styles.
 * Spec: docs/research/components/home/site-header-megamenu.spec.md (+ the vehicle /
 * Back / dark-block bullets of site-header-mobile-menu.spec.md).
 *
 * Server Components only. Every open/close/switch visual is CSS keyed off the parent
 * top-level `li` (`group/item`) and its `data-state`:
 *   closed | opening (first open, height 0 → 490px) | open (settled) |
 *   switched (opened while another was open: 490px at once) | closing (490px → 0).
 * Content entrance animations run in every non-closed state, so they restart on each
 * open/switch (closed removes them) and stay settled while the panel closes.
 */

/* ---------------------------------------------------------------- shell */

export function NavDropdownShell({ index, children }: { index: number; children: ReactNode }) {
  return (
    <div
      data-qa-controlled={`nav-${index}`}
      className="absolute top-full left-0 z-[1000] m-0 block max-h-[700px] w-full rounded-none border-0 bg-white p-0 text-left text-[16px]/[18px] text-black max-[991.98px]:static max-[991.98px]:hidden max-[991.98px]:group-not-data-[state=closed]/item:block"
    >
      <div className="absolute top-0 left-full h-auto w-full overflow-hidden bg-white min-[992px]:left-1/2 min-[992px]:h-0 min-[992px]:w-[1920px] min-[992px]:[transform:translateX(-50%)] min-[992px]:group-data-[state=opening]/item:animate-shownavdropdown min-[992px]:group-data-[state=open]/item:h-[490px] min-[992px]:group-data-[state=switched]/item:h-[490px] min-[992px]:group-data-[state=closing]/item:animate-hidenavdropdown">
        {children}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------- back (<992) */

export function NavPanelBack({ label }: { label: string }) {
  return (
    <div className="hidden border-y border-isz-grey-hover max-[991.98px]:block">
      <a
        href="#"
        role="button"
        data-nav-back
        className="block px-[26px] py-[15px] font-rift-bold text-[18px]/[18px] text-isz-grey hover:text-isz-grey"
      >
        <span
          aria-hidden="true"
          className="relative -top-[9px] mr-[10px] inline-block h-[6px] w-[9px] bg-white [transform:rotate(90deg)]"
        >
          <span className="absolute top-0 left-[3px] block h-[3px] w-[8px] bg-transparent [transform:rotate(45deg)] after:float-right after:block after:h-px after:w-[8px] after:bg-black after:outline-1 after:outline-transparent after:transition-all after:duration-300 after:ease-[ease-out] after:content-['']" />
          <span className="absolute top-0 left-[10px] block h-[3px] w-[8px] bg-transparent [transform:rotate(-45deg)] after:float-right after:block after:h-px after:w-[8px] after:bg-black after:outline-1 after:outline-transparent after:transition-all after:duration-300 after:ease-[ease-out] after:content-['']" />
        </span>{" "}
        {label}
      </a>
    </div>
  );
}

/* ------------------------------------------------------------- vehicle */

/** `.iua-standard-link__anchor` inside `.nav-panel` (padding-left is set per use). */
const panelLinkClass =
  "block font-rift-demi text-[18px]/[18px] text-isz-ink uppercase hover:text-isz-ink max-[991.98px]:w-full max-[991.98px]:font-aktiv max-[991.98px]:text-[16px]/[26px] max-[991.98px]:normal-case min-[992px]:after:mt-px min-[992px]:after:block min-[992px]:after:h-[2px] min-[992px]:after:w-[1%] min-[992px]:after:bg-isz-brand-red min-[992px]:after:opacity-0 min-[992px]:after:transition-[width] min-[992px]:after:duration-500 min-[992px]:after:ease-[ease] min-[992px]:after:content-[''] min-[992px]:hover:after:w-full min-[992px]:hover:after:opacity-100";

const iconSpanBase =
  "absolute top-0 left-0 block pr-[2px] align-middle font-icomoon text-[28px]/[28px] font-bold text-isz-brand-red max-[991.98px]:text-[23px]/[23px]";
const iconSpanMargins = "-mt-[5px] max-[991.98px]:-mt-[3px]";

/** Vehicle icon-row glyphs. Icons without an entry render no icon span. */
const vehicleIconClass: Partial<Record<NavToolIcon, string>> = {
  enquire: cn(
    iconSpanBase,
    "-mt-[6px] -ml-[7px] [transform:scale(.76)] before:content-(--isz-icon-email) max-[991.98px]:m-[0_-5px_0_-5px]",
  ),
  quote: cn(iconSpanBase, iconSpanMargins, "before:content-(--isz-icon-dollar)"),
  brochure: cn(iconSpanBase, iconSpanMargins, "before:content-(--isz-icon-book)"),
  compareModels: cn(
    iconSpanBase,
    iconSpanMargins,
    "before:-ml-[20px] before:inline-block before:h-[33px] before:w-[60px] before:bg-[url(/images/icon-compare-models.svg)] before:bg-center before:bg-size-[100%] before:bg-no-repeat before:content-[''] max-[991.98px]:before:-ml-[16px] max-[991.98px]:before:w-[50px]",
  ),
};

export function VehiclePanel({ item, backLabel }: { item: NavItem; backLabel: string }) {
  const group = item.groups?.[0];
  const image = item.panelImage;
  const links = item.panelLinks;

  return (
    <div className="mx-auto w-full max-w-[1630px] p-0">
      <div className="flex flex-wrap">
        <div className="relative min-h-px max-w-full flex-[0_0_100%]">
          <NavPanelBack label={backLabel} />
        </div>
        <div className="relative min-h-px max-w-full flex-[0_0_100%] min-[992px]:ml-[16.666667%] min-[992px]:max-w-[66.666667%] min-[992px]:flex-[0_0_66.666667%]">
          <div className="-mx-[25px] flex h-[410px] flex-wrap max-[991.98px]:m-[20px_4px_16px] max-[991.98px]:h-auto">
            {group && (
              <div className="max-w-full flex-[0_0_100%] px-[25px] min-[992px]:ml-[16.666667%] min-[992px]:max-w-[25%] min-[992px]:flex-[0_0_25%]">
                <div className="mt-[60px] mb-[30px] font-rift-bold text-[48px]/[48px] text-isz-ink max-[991.98px]:mt-0 max-[991.98px]:mb-[10px] max-[991.98px]:text-[18px]/[18px]">
                  {group.heading}
                </div>
                {group.links.map((link) => (
                  <div
                    key={link.href}
                    className="mt-[10px] ml-[2px] flex items-center justify-start max-[991.98px]:mt-0"
                  >
                    <a
                      href={link.href}
                      {...(link.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                      className={cn(panelLinkClass, "max-[991.98px]:pl-[10px]")}
                    >
                      {link.label}
                    </a>
                  </div>
                ))}
              </div>
            )}
            {image && (
              <div className="relative max-w-[50%] flex-[0_0_50%] px-[25px] max-[991.98px]:hidden">
                <Image
                  src={image.url}
                  alt={image.alt}
                  width={image.width}
                  height={image.height}
                  loading="lazy"
                  data-defer=""
                  className={cn(
                    "mt-[60px] block h-auto opacity-0 group-not-data-[state=closed]/item:animate-slideinvehicle group-not-data-[state=closed]/item:[animation-delay:200ms]",
                    item.panelImageSize === "large" ? "w-[480px]" : "w-[460px]",
                  )}
                />
              </div>
            )}
          </div>
          {links && links.length > 0 && (
            <div className="m-0 flex justify-center opacity-0 group-not-data-[state=closed]/item:animate-slidevehicleicons group-not-data-[state=closed]/item:[animation-delay:200ms] max-[991.98px]:block max-[991.98px]:border-y max-[991.98px]:border-isz-grey-hover max-[991.98px]:px-[8px] max-[991.98px]:py-[18px] max-[991.98px]:opacity-100">
              {links.map((link) => {
                const iconClass = vehicleIconClass[link.icon];
                return (
                  <div
                    key={link.id}
                    className="mt-[10px] ml-[2px] flex items-center justify-start px-[20px] max-[991.98px]:mt-0 max-[991.98px]:pt-[10px] max-[991.98px]:pr-[20px] max-[991.98px]:pb-[10px] max-[991.98px]:pl-[18px]"
                  >
                    <a
                      href={link.href}
                      className={cn(panelLinkClass, "relative pl-[42px] max-[991.98px]:pl-[45px]")}
                    >
                      {iconClass && <span aria-hidden="true" className={iconClass} />}
                      {link.label}
                    </a>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------- buying tools */

/** Buying-tools art per icon (reference SVG bytes; finance is 160×150, the rest 150×150). */
const buyingToolArt: Partial<Record<NavToolIcon, { src: string; width: number; height: number }>> = {
  brochure: { src: "/images/buying-tools-icons_brochure.svg", width: 150, height: 150 },
  buildQuote: { src: "/images/buying-tools-icons_build-quote.svg", width: 150, height: 150 },
  testDrive: { src: "/images/buying-tools-icons_test-drive.svg", width: 150, height: 150 },
  findDealer: { src: "/images/buying-tools-icons_find-a-dealer.svg", width: 150, height: 150 },
  finance: { src: "/images/buying-tools-icons_finance.svg", width: 160, height: 150 },
  insurance: { src: "/images/buying-tools-icons_insurance.svg", width: 150, height: 150 },
};

/** `.buying-tools__item--ease-in<n>`: slideicons .3s ease-out, delay .05s + n × .1s. */
const buyingToolItemAnim = [
  "group-not-data-[state=closed]/item:animate-slideicons group-not-data-[state=closed]/item:[animation-delay:50ms]",
  "group-not-data-[state=closed]/item:animate-slideicons group-not-data-[state=closed]/item:[animation-delay:150ms]",
  "group-not-data-[state=closed]/item:animate-slideicons group-not-data-[state=closed]/item:[animation-delay:250ms]",
  "group-not-data-[state=closed]/item:animate-slideicons group-not-data-[state=closed]/item:[animation-delay:350ms]",
  "group-not-data-[state=closed]/item:animate-slideicons group-not-data-[state=closed]/item:[animation-delay:450ms]",
  "group-not-data-[state=closed]/item:animate-slideicons group-not-data-[state=closed]/item:[animation-delay:550ms]",
  "group-not-data-[state=closed]/item:animate-slideicons group-not-data-[state=closed]/item:[animation-delay:650ms]",
  "group-not-data-[state=closed]/item:animate-slideicons group-not-data-[state=closed]/item:[animation-delay:750ms]",
  "group-not-data-[state=closed]/item:animate-slideicons group-not-data-[state=closed]/item:[animation-delay:850ms]",
] as const;

function chunkBy3(links: NavToolLink[]): NavToolLink[][] {
  const rows: NavToolLink[][] = [];
  for (let i = 0; i < links.length; i += 3) rows.push(links.slice(i, i + 3));
  return rows;
}

export function BuyingToolsNavPanel({ item }: { item: NavItem }) {
  const rows = chunkBy3(item.panelLinks ?? []);

  return (
    <div className="text-center">
      <div className="mt-[100px] mb-[30px] font-rift-bold text-[48px]/[48px] text-isz-ink">{item.label}</div>
      {rows.length > 0 && (
        <div className="mt-[60px] flex flex-col justify-center">
          {rows.map((row, r) => (
            <ul
              key={row[0].id}
              className={cn("m-0 flex flex-row justify-center p-0", r === 1 && "pt-[32px]")}
            >
              {row.map((link, i) => {
                const art = buyingToolArt[link.icon];
                const n = Math.min(r * 3 + i, buyingToolItemAnim.length - 1);
                return (
                  <li
                    key={link.id}
                    className={cn(
                      "m-0 w-[150px] list-none p-0 text-center opacity-0 transition-[transform,opacity] duration-500 ease-[ease]",
                      buyingToolItemAnim[n],
                    )}
                  >
                    <a
                      href={link.href}
                      className="group/btlink inline-block p-0 font-rift-demi text-[18px]/[18px] text-isz-ink-soft uppercase hover:text-isz-ink-soft after:mt-px after:block after:h-[2px] after:w-[1%] after:bg-isz-brand-red after:opacity-0 after:transition-[width,opacity] after:duration-500 after:ease-[ease] after:content-[''] min-[992px]:hover:after:w-full min-[992px]:hover:after:opacity-100"
                    >
                      {art && (
                        <Image
                          src={art.src}
                          alt=""
                          width={art.width}
                          height={art.height}
                          loading="eager"
                          className="mx-auto mt-0 mb-[15px] block h-auto w-[40px] [transform:translateY(0)] transition-[transform] duration-500 ease-[ease] group-hover/btlink:[transform:translateY(5px)]"
                        />
                      )}
                      <span>{link.label}</span>
                    </a>
                  </li>
                );
              })}
            </ul>
          ))}
        </div>
      )}
    </div>
  );
}

/** <992px dark buying-tools block, rendered by the parent after the main `ul`. */
export function BuyingToolsDrawerBlock({ item }: { item: NavItem }) {
  const rows = chunkBy3(item.panelLinks ?? []);
  if (rows.length === 0) return null;

  return (
    <div className="m-0 hidden h-full bg-isz-ink px-[30px] pt-[30px] pb-0 font-aktiv text-[16px]/[24px] max-[991.98px]:block">
      {rows.map((row) => (
        <ul key={row[0].id} className="m-0 block h-full p-0">
          {row.map((link) => {
            const art = buyingToolArt[link.icon];
            return (
              <li key={link.id} className="list-none pb-[30px]">
                <a
                  href={link.href}
                  className="inline-block font-rift-bold text-[18px]/[18px] text-white uppercase hover:text-white"
                >
                  {art && (
                    <Image
                      src={art.src}
                      alt=""
                      width={art.width}
                      height={art.height}
                      loading="eager"
                      className="-mt-[10px] inline-block h-[25px] w-[40px] object-contain object-left pr-[2px] align-middle"
                    />
                  )}{" "}
                  <span>{link.label}</span>
                </a>
              </li>
            );
          })}
        </ul>
      ))}
    </div>
  );
}
