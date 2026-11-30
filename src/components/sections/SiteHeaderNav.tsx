"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { MouseEvent, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Client leaf of the site header: owns the mega-menu item state (≥992px), the burger drawer
 * and the drill-down (<992px). Panels, logo and dealer links arrive server-rendered.
 *
 * Item `li` `data-state` (consumed by the panel components via `group/item`):
 *   closed | opening (first open, 300ms) → open | switched (opened while another was open) |
 *   closing (200ms) → closed. <992 a drilled item is `open` until Back finishes sliding.
 * The top-level link's own open styling (`data-active`: colour, underline, chevron colour) is
 * tracked separately because the reference drops it at different times than the panel closes:
 * kept through a second click / Escape close, dropped at once on a blackout click or Back.
 * The chevron rotation follows `aria-expanded` (opening | open | switched).
 * Drawer (<992): closed → opening (height 0 → scrollHeight, .35s) → open → closing → closed.
 */

export interface SiteHeaderNavItem {
  id: string;
  label: string;
  href?: string;
  highlight: boolean;
  /** Hidden in the <992 drawer list (its links render in the drawer block instead). */
  drawerHidden: boolean;
  /** Server-rendered `NavDropdownShell` (null = plain link). */
  panel: ReactNode;
}

type ItemState = "closed" | "opening" | "open" | "switched" | "closing";
type DrawerState = "closed" | "opening" | "open" | "closing";
type SubState = "none" | "in" | "out";

const DESKTOP_QUERY = "(min-width: 992px)";
const OPEN_MS = 300;
const CLOSE_MS = 200;
const COLLAPSE_MS = 350;
/* Reference: Back slides .3s but the dropdown keeps `show` until 400ms. */
const SUB_MS = 400;
/* Reference app.js: 50ms after a drill-in, every `.iua-nav .iua-container` gets
   `height: <.nav-panel height> + 68px; overflow: hidden` (removed on Back / close). */
const CLIP_DELAY_MS = 50;
const CLIP_EXTRA_PX = 68;
const COLLAPSE_ID = "site-header-collapse";

const isOpenish = (s: ItemState) => s === "opening" || s === "open" || s === "switched";

export function SiteHeaderNav({
  items,
  brand,
  mobileDealer,
  desktopDealer,
  drawerBlock,
  menuLabel,
}: {
  items: SiteHeaderNavItem[];
  brand: ReactNode;
  mobileDealer: ReactNode;
  desktopDealer: ReactNode;
  drawerBlock: ReactNode;
  menuLabel: string;
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [state, setState] = useState<ItemState>("closed");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [drawer, setDrawer] = useState<DrawerState>("closed");
  const [sub, setSub] = useState<SubState>("none");
  const [clipHeight, setClipHeight] = useState<number | null>(null);

  const collapseRef = useRef<HTMLDivElement>(null);
  const itemTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const drawerTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const clipTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(
    () => () => {
      clearTimeout(itemTimer.current);
      clearTimeout(drawerTimer.current);
      clearTimeout(clipTimer.current);
    },
    [],
  );

  const resetItem = useCallback(() => {
    setOpenIndex(null);
    setActiveIndex(null);
    setState("closed");
    setSub("none");
  }, []);

  /* hidenavdropdown (.2s), then closed. `keepActive`: second click / Escape (not the blackout). */
  const closeItemAnimated = useCallback(
    (keepActive: boolean) => {
      clearTimeout(itemTimer.current);
      setState("closing");
      if (!keepActive) setActiveIndex(null);
      itemTimer.current = setTimeout(resetItem, CLOSE_MS);
    },
    [resetItem],
  );

  /* ≥992 click on an item with a panel. */
  const toggleDesktop = (index: number) => {
    clearTimeout(itemTimer.current);
    if (openIndex === index && isOpenish(state)) {
      closeItemAnimated(true);
      return;
    }
    setActiveIndex(index);
    if (openIndex !== null && openIndex !== index && isOpenish(state)) {
      setOpenIndex(index);
      setState("switched");
      return;
    }
    setOpenIndex(index);
    setState("opening");
    itemTimer.current = setTimeout(() => setState("open"), OPEN_MS);
  };

  /* <992 tap on an item with a panel: drill down. */
  const drillIn = (index: number, li: HTMLElement | null) => {
    clearTimeout(itemTimer.current);
    clearTimeout(clipTimer.current);
    setOpenIndex(index);
    setActiveIndex(index);
    setState("open");
    setSub("in");
    clipTimer.current = setTimeout(() => {
      /* The panel = the NavDropdownShell's inner div (li > dropdown > panel). */
      const panel = li?.querySelector(":scope > div > div");
      setClipHeight((panel?.getBoundingClientRect().height ?? 0) + CLIP_EXTRA_PX);
    }, CLIP_DELAY_MS);
  };

  const onItemClick = (event: MouseEvent<HTMLAnchorElement>, index: number) => {
    event.preventDefault();
    if (window.matchMedia(DESKTOP_QUERY).matches) toggleDesktop(index);
    else drillIn(index, event.currentTarget.parentElement);
  };

  /* Back links (`[data-nav-back]`) inside the server-rendered panels: event delegation. */
  const onCollapseClick = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target;
    if (!(target instanceof Element) || !target.closest("[data-nav-back]")) return;
    event.preventDefault();
    clearTimeout(itemTimer.current);
    clearTimeout(clipTimer.current);
    setClipHeight(null);
    setActiveIndex(null);
    setSub("out");
    itemTimer.current = setTimeout(resetItem, SUB_MS);
  };

  const toggleDrawer = () => {
    const el = collapseRef.current;
    clearTimeout(drawerTimer.current);
    if (drawer === "opening" || drawer === "open") {
      if (el) el.style.height = `${el.getBoundingClientRect().height}px`;
      clearTimeout(clipTimer.current);
      setClipHeight(null);
      setDrawer("closing");
      drawerTimer.current = setTimeout(() => {
        if (collapseRef.current) collapseRef.current.style.height = "";
        setDrawer("closed");
        clearTimeout(itemTimer.current);
        resetItem();
      }, COLLAPSE_MS);
    } else {
      setDrawer("opening");
      drawerTimer.current = setTimeout(() => {
        if (collapseRef.current) collapseRef.current.style.height = "";
        setDrawer("open");
      }, COLLAPSE_MS);
    }
  };

  /* Bootstrap `.collapsing`: drive the height transition on the DOM node (dynamic value). */
  useLayoutEffect(() => {
    const el = collapseRef.current;
    if (!el) return;
    if (drawer === "opening") {
      el.style.height = "0px";
      void el.offsetHeight;
      el.style.height = `${el.scrollHeight}px`;
    } else if (drawer === "closing") {
      void el.offsetHeight;
      el.style.height = "0px";
    }
  }, [drawer]);

  /* Escape closes an open desktop panel (animated, like a second click). */
  useEffect(() => {
    if (openIndex === null || !isOpenish(state)) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && window.matchMedia(DESKTOP_QUERY).matches) closeItemAnimated(true);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [openIndex, state, closeItemAnimated]);

  /* ≥992: measured on the reference, the panel still animates closed (.2s) but the link drops
     its open styling at once. <992 the blackout is inert. */
  const onBlackoutClick = () => {
    if (window.matchMedia(DESKTOP_QUERY).matches && openIndex !== null && isOpenish(state)) {
      closeItemAnimated(false);
    }
  };

  const menuOpen = drawer === "opening" || drawer === "open";
  const blackout = drawer !== "closed" || (openIndex !== null && isOpenish(state));

  return (
    <header
      data-section="site-header"
      data-menu={menuOpen ? "open" : "closed"}
      className="fixed inset-x-0 top-0 z-[500] h-[73px] bg-white font-aktiv text-[16px]/[24px] text-[rgb(73,73,73)] transition-[top] duration-300 ease-[ease] max-[991.98px]:border-b-2 max-[991.98px]:border-isz-red max-[991.98px]:data-[menu=open]:absolute max-[991.98px]:data-[menu=open]:border-b-0"
    >
      <div
        className="mx-auto w-full max-w-[1630px] p-0"
        style={clipHeight === null ? undefined : { height: `${clipHeight}px`, overflow: "hidden" }}
      >
        <nav className="relative z-[2] flex items-center max-[991.98px]:flex-wrap max-[991.98px]:justify-between max-[991.98px]:overflow-x-hidden max-[991.98px]:bg-[linear-gradient(#fff_72px,transparent_0)] max-[991.98px]:p-0 min-[992px]:flex-nowrap min-[992px]:justify-start min-[992px]:px-[16px]">
          {brand}
          <div className="flex min-[992px]:hidden">
            {mobileDealer}
            <button
              type="button"
              aria-controls={COLLAPSE_ID}
              aria-expanded={menuOpen}
              aria-label="Toggle navigation"
              data-qa-interaction="nav-burger"
              onClick={toggleDrawer}
              className="group/toggle mr-[5px] hidden rounded-[4px] border border-transparent bg-transparent px-[12px] py-[4px] text-center font-rift-bold text-[16px]/[16px] text-isz-ink uppercase outline-none max-[991.98px]:block"
            >
              <div className="group/burger relative mx-auto mt-[4px] mb-[11px] block h-[12px] w-[20px]">
                <span className="absolute top-0 left-0 block h-[2px] w-[20px] rounded-[1px] bg-isz-grey-rule transition-all duration-[400ms] ease-[ease] group-hover/burger:[transform:translateY(-1px)] group-aria-expanded/toggle:[transform:translateY(6px)_rotate(45deg)]" />
                <span className="absolute top-[6px] left-0 block h-[2px] w-[20px] rounded-[1px] bg-isz-grey-rule transition-all duration-[400ms] ease-[ease] group-aria-expanded/toggle:opacity-0" />
                <span className="absolute top-[12px] left-0 block h-[2px] w-[20px] rounded-[1px] bg-isz-grey-rule transition-all duration-[400ms] ease-[ease] group-hover/burger:[transform:translateY(1px)] group-aria-expanded/toggle:[transform:translateY(-6px)_rotate(-45deg)]" />
              </div>
              <span>{menuLabel}</span>
            </button>
          </div>
          <div
            ref={collapseRef}
            id={COLLAPSE_ID}
            data-qa-controlled="nav-burger"
            data-drawer={drawer}
            data-sub={sub === "none" ? undefined : sub}
            onClick={onCollapseClick}
            className="hidden grow basis-full max-[991.98px]:relative max-[991.98px]:w-full max-[991.98px]:not-data-[drawer=closed]:block max-[991.98px]:data-[drawer=closing]:overflow-hidden max-[991.98px]:data-[drawer=closing]:transition-[height] max-[991.98px]:data-[drawer=closing]:duration-[350ms] max-[991.98px]:data-[drawer=closing]:ease-[ease] max-[991.98px]:data-[drawer=opening]:overflow-hidden max-[991.98px]:data-[drawer=opening]:transition-[height] max-[991.98px]:data-[drawer=opening]:duration-[350ms] max-[991.98px]:data-[drawer=opening]:ease-[ease] max-[991.98px]:data-[sub=in]:animate-showmobilenav max-[991.98px]:data-[sub=out]:animate-hidemobilenav min-[992px]:flex min-[992px]:basis-auto min-[992px]:items-center"
          >
            <ul className="m-0 mr-auto flex list-none p-0 font-rift-bold text-[16px]/[18px] max-[991.98px]:flex-col max-[991.98px]:bg-white min-[992px]:flex-row">
              {items.map((item, index) => {
                const itemState: ItemState = index === openIndex ? state : "closed";
                const hasPanel = item.panel != null;
                return (
                  <li
                    key={item.id}
                    data-state={itemState}
                    className={cn(
                      "group/item p-0 max-[991.98px]:border-t max-[991.98px]:border-isz-grey-hover",
                      item.drawerHidden && "max-[991.98px]:hidden",
                    )}
                  >
                    <a
                      href={item.href ?? "#"}
                      {...(hasPanel
                        ? {
                            "aria-expanded": isOpenish(itemState),
                            "data-active": index === activeIndex ? "" : undefined,
                            "data-qa-interaction": `nav-${index}`,
                            onClick: (event: MouseEvent<HTMLAnchorElement>) => onItemClick(event, index),
                          }
                        : {})}
                      className={cn(
                        // Reference `.navbar .navbar-nav .nav-link:focus { color: inherit }` (a clicked link stays focused).
                        "group/link block p-0 text-[16px]/[18px] transition-all duration-300 ease-[ease-out] focus:text-inherit",
                        "after:block after:h-[2px] after:bg-isz-brand-red after:opacity-0 after:transition-all after:duration-300 after:ease-[ease-out] after:content-['']",
                        "min-[992px]:hover:after:opacity-100 min-[992px]:data-active:after:opacity-100",
                        "max-[991.98px]:mx-[30px] max-[991.98px]:my-[12px] max-[991.98px]:text-[18px]/[18px]",
                        hasPanel
                          ? "relative after:w-[calc(100%-16px)] min-[992px]:mt-[8px] min-[992px]:mr-[12px] min-[992px]:mb-[8px] min-[992px]:ml-[14px]"
                          : "after:w-full min-[992px]:mx-[14px] min-[992px]:my-[8px]",
                        index === 0 && "min-[992px]:ml-0",
                        item.highlight
                          ? "text-isz-brand-red data-active:text-isz-red hover:text-isz-brand-red! focus:text-isz-brand-red!"
                          : "text-isz-ink hover:text-isz-grey data-active:text-isz-grey! max-[991.98px]:hover:text-isz-ink",
                      )}
                    >
                      {item.label}
                      {hasPanel && (
                        <>
                          {" "}
                          <span
                            aria-hidden="true"
                            className="relative -right-px inline-block bg-white min-[992px]:top-[8px] min-[992px]:h-[14px] min-[992px]:w-[14px] max-[991.98px]:top-0 max-[991.98px]:float-right max-[991.98px]:mt-[9px] max-[991.98px]:h-[9px] max-[991.98px]:w-[9px] max-[991.98px]:[transform:rotate(-90deg)]"
                          >
                            <span
                              className={cn(
                                "absolute top-0 left-[3px] block h-[3px] w-[8px] [transform:rotate(45deg)]",
                                "after:float-right after:block after:h-px after:w-[8px] after:outline-1 after:outline-transparent after:[transform-origin:center] after:transition-all after:duration-300 after:ease-[ease-out] after:content-['']",
                                "min-[992px]:group-aria-expanded/link:after:[transform:rotate(-90deg)]",
                                item.highlight
                                  ? "after:bg-isz-brand-red"
                                  : "after:bg-isz-black group-hover/link:after:bg-isz-grey group-data-active/link:after:bg-isz-grey",
                              )}
                            />
                            <span
                              className={cn(
                                "absolute top-0 left-[10px] block h-[3px] w-[8px] [transform:rotate(-45deg)]",
                                "after:float-right after:block after:h-px after:w-[8px] after:outline-1 after:outline-transparent after:[transform-origin:center] after:transition-all after:duration-300 after:ease-[ease-out] after:content-['']",
                                "min-[992px]:group-aria-expanded/link:after:[transform:rotate(90deg)]",
                                item.highlight
                                  ? "after:bg-isz-brand-red"
                                  : "after:bg-isz-black group-hover/link:after:bg-isz-grey group-data-active/link:after:bg-isz-grey",
                              )}
                            />
                          </span>
                        </>
                      )}
                    </a>
                    {item.panel}
                  </li>
                );
              })}
            </ul>
            {desktopDealer}
            {drawerBlock}
          </div>
        </nav>
      </div>
      <div className="block h-[2px] border-b-2 border-isz-red max-[991.98px]:hidden" />
      <div
        data-show={blackout ? "true" : "false"}
        onClick={onBlackoutClick}
        aria-hidden="true"
        className="fixed hidden h-full w-full bg-isz-blackout data-[show=true]:block max-[991.98px]:top-0"
      />
    </header>
  );
}
