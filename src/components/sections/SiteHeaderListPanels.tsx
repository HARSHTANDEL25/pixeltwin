import type { LinkItem } from "@/types/content";
import type { NavGroup, NavItem } from "@/types/sections";
import { cn } from "@/lib/utils";
import { NavPanelBack } from "./SiteHeaderPanels";

/**
 * Site header mega-menu panel CONTENTS for `panelLayout: "list"` (reference `.panel-card`) and
 * `"threeColumn"` (`.panel-three-column`). Rendered inside the shared `NavDropdownShell`.
 * Spec: docs/research/components/home/site-header-megamenu-lists.spec.md (+ mobile excerpts).
 *
 * - Entrance animations are keyed off the parent `li` (`group/item`, `data-state`) and only run
 *   at ≥992px. Each `[animation-delay:…]` carries the same variants as its `animate-*` token so it
 *   sorts after (and isn't reset by) the `animation` shorthand.
 * - The list's link rows are block-level siblings of the title so the first row's 10px margin
 *   collapses into the title's 30px margin-bottom (no flex/gap on the list).
 * - Below 992px the link `::after` is 0px tall with no margin: measured rows are 26px
 *   (Service Plus panel 296px, Discover column 1 165px at 390).
 */

type GroupIcon = NonNullable<NavGroup["icon"]>;

/** Static enum → class map (icomoon glyph via CSS var on `::before`). */
const iconGlyph: Record<GroupIcon, string> = {
  service: "before:content-(--isz-icon-service)",
  club: "before:content-(--isz-icon-club)",
  owners: "before:content-(--isz-icon-owners)",
  offroad: "before:content-(--isz-icon-offroad)",
  news: "before:content-(--isz-icon-news)",
  about: "before:content-(--isz-icon-about)",
};

/** Three-column entrance delays .2s / .3s / .4s (static literals). */
const columnAnimation = [
  "min-[992px]:group-data-[state=opening]/item:animate-slidecolumns min-[992px]:group-data-[state=opening]/item:[animation-delay:200ms] min-[992px]:group-data-[state=open]/item:animate-slidecolumns min-[992px]:group-data-[state=open]/item:[animation-delay:200ms] min-[992px]:group-data-[state=switched]/item:animate-slidecolumns min-[992px]:group-data-[state=switched]/item:[animation-delay:200ms]",
  "min-[992px]:group-data-[state=opening]/item:animate-slidecolumns min-[992px]:group-data-[state=opening]/item:[animation-delay:300ms] min-[992px]:group-data-[state=open]/item:animate-slidecolumns min-[992px]:group-data-[state=open]/item:[animation-delay:300ms] min-[992px]:group-data-[state=switched]/item:animate-slidecolumns min-[992px]:group-data-[state=switched]/item:[animation-delay:300ms]",
  "min-[992px]:group-data-[state=opening]/item:animate-slidecolumns min-[992px]:group-data-[state=opening]/item:[animation-delay:400ms] min-[992px]:group-data-[state=open]/item:animate-slidecolumns min-[992px]:group-data-[state=open]/item:[animation-delay:400ms] min-[992px]:group-data-[state=switched]/item:animate-slidecolumns min-[992px]:group-data-[state=switched]/item:[animation-delay:400ms]",
] as const;

const listContainerAnimation =
  "min-[992px]:group-data-[state=opening]/item:animate-slidevehicleicons min-[992px]:group-data-[state=opening]/item:[animation-delay:200ms] min-[992px]:group-data-[state=open]/item:animate-slidevehicleicons min-[992px]:group-data-[state=open]/item:[animation-delay:200ms] min-[992px]:group-data-[state=switched]/item:animate-slidevehicleicons min-[992px]:group-data-[state=switched]/item:[animation-delay:200ms]";

const linkRowClass =
  "mt-[10px] ml-[2px] flex items-center justify-start max-[991.98px]:mt-0";

const linkClass = cn(
  "block font-rift-demi text-[18px]/[18px] text-isz-ink uppercase no-underline",
  "after:mt-[1px] after:block after:h-[2px] after:w-[1%] after:bg-isz-brand-red after:opacity-0 after:transition-[width] after:duration-500 after:ease-[ease] after:content-['']",
  "hover:no-underline hover:after:w-full hover:after:opacity-100",
  "max-[991.98px]:w-full max-[991.98px]:pl-[10px] max-[991.98px]:font-aktiv max-[991.98px]:text-[16px]/[26px] max-[991.98px]:normal-case max-[991.98px]:after:mt-0 max-[991.98px]:after:h-0",
);

const titleClass =
  "mb-[30px] font-rift-bold text-[48px]/[48px] text-isz-ink max-[991.98px]:text-[18px]/[18px]";

function PanelLink({ link, hoverClass }: { link: LinkItem; hoverClass?: string }) {
  return (
    <div className={linkRowClass}>
      <a
        href={link.href}
        className={cn(linkClass, hoverClass)}
        {...(link.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      >
        {link.label}
      </a>
    </div>
  );
}

const colFullClass = "relative min-h-[1px] max-w-full flex-[0_0_100%]";

export function ListPanel({ item, backLabel }: { item: NavItem; backLabel: string }) {
  const group = item.groups?.[0];
  return (
    <div className="mx-auto h-auto w-full max-w-[1630px] p-0">
      <div className="flex flex-wrap">
        <div className={colFullClass}>
          <NavPanelBack label={backLabel} />
        </div>
        {group && (
          <div className="relative ml-[16.666667%] min-h-[1px] max-w-[66.666667%] flex-[0_0_66.666667%] max-[991.98px]:ml-0 max-[991.98px]:max-w-full max-[991.98px]:flex-[0_0_100%]">
            <div className="block h-[410px] max-[991.98px]:mx-[4px] max-[991.98px]:mt-[20px] max-[991.98px]:mb-[16px] max-[991.98px]:h-auto">
              <div className="mx-[-25px] flex flex-wrap">
                <div className="relative ml-[33.333333%] max-w-[33.333333%] flex-[0_0_33.333333%] px-[25px] max-[991.98px]:ml-0 max-[991.98px]:max-w-full max-[991.98px]:flex-[0_0_100%]">
                  <div className="block">
                    <div
                      className={cn(
                        "relative flex pt-[60px] min-[992px]:opacity-0",
                        listContainerAnimation,
                        "max-[991.98px]:block max-[991.98px]:border-b max-[991.98px]:border-solid max-[991.98px]:border-isz-grey-hover max-[991.98px]:px-[25px] max-[991.98px]:pt-0 max-[991.98px]:pb-[25px]",
                      )}
                    >
                      {group.icon && (
                        <span
                          aria-hidden="true"
                          className={cn(
                            "absolute right-[calc(100%+15px)] mt-[3px] block font-icomoon text-[40px]/[1] font-normal text-isz-grey-light max-[991.98px]:hidden",
                            iconGlyph[group.icon],
                          )}
                        />
                      )}
                      <div className="block">
                        <div className={cn(titleClass, "max-[991.98px]:mb-[10px]")}>{group.heading}</div>
                        {group.links.map((link) => (
                          <PanelLink
                            key={`${link.href}-${link.label}`}
                            link={link}
                            hoverClass="hover:text-isz-black"
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function ThreeColumnPanel({ item, backLabel }: { item: NavItem; backLabel: string }) {
  const groups = item.groups?.slice(0, 3) ?? [];
  return (
    <div className="flex flex-wrap">
      <div className={colFullClass}>
        <NavPanelBack label={backLabel} />
      </div>
      {groups.length > 0 && (
        <div className="relative ml-[8.333333%] min-h-[1px] max-w-[83.333333%] flex-[0_0_83.333333%] max-[991.98px]:ml-0 max-[991.98px]:max-w-full max-[991.98px]:flex-[0_0_100%]">
          <div className="mt-[60px] flex justify-center max-[991.98px]:mx-[8px] max-[991.98px]:mt-0 max-[991.98px]:mb-[20px] max-[991.98px]:block">
            {groups.map((group, index) => (
              <div
                key={group.id}
                className={cn(
                  "w-[380px] px-[20px] min-[992px]:opacity-0",
                  columnAnimation[index],
                  "max-[991.98px]:w-full max-[991.98px]:border-b max-[991.98px]:border-solid max-[991.98px]:border-isz-grey-hover max-[991.98px]:py-[18px]",
                )}
              >
                <div className="mx-[-25px] flex flex-wrap">
                  <div className="max-w-[25%] flex-[0_0_25%] pl-[25px] max-[991.98px]:hidden">
                    {group.icon && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "mt-[3px] mr-[-12px] block text-right font-icomoon text-[40px]/[40px] font-normal text-isz-grey-light",
                          iconGlyph[group.icon],
                        )}
                      />
                    )}
                  </div>
                  <div className="max-w-[75%] flex-[0_0_75%] px-[25px] max-[991.98px]:max-w-full max-[991.98px]:flex-[0_0_100%]">
                    <div className={cn(titleClass, "max-[991.98px]:mb-[5px]")}>{group.heading}</div>
                  </div>
                </div>
                <div className="mx-[-25px] flex flex-wrap">
                  <div className="min-h-[1px] max-w-[25%] flex-[0_0_25%] px-[25px] max-[991.98px]:max-w-full max-[991.98px]:flex-[0_0_100%]" />
                  <div className="max-w-[75%] flex-[0_0_75%] px-[25px] max-[991.98px]:max-w-full max-[991.98px]:flex-[0_0_100%]">
                    {group.links.map((link) => (
                      <PanelLink key={`${link.href}-${link.label}`} link={link} />
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
