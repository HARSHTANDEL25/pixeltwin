import Image from "next/image";
import type { ReactNode } from "react";
import type { NavItem, NavigationEntry } from "@/types/sections";
import { SiteHeaderNav, type SiteHeaderNavItem } from "./SiteHeaderNav";
import { BuyingToolsDrawerBlock, BuyingToolsNavPanel, NavDropdownShell, VehiclePanel } from "./SiteHeaderPanels";
import { ListPanel, ThreeColumnPanel } from "./SiteHeaderListPanels";

/**
 * Global site header (reference `.iua-nav`). Server Component: renders the logo, the dealer
 * links and every item's mega-menu panel, then hands them to the `SiteHeaderNav` client leaf,
 * which owns the open / drawer / drill-down state and the li/a/button skeleton.
 * Specs: docs/research/components/home/site-header.spec.md (+ -mobile-menu, -megamenu*).
 */

function renderPanelContent(item: NavItem, backLabel: string): ReactNode {
  switch (item.panelLayout) {
    case "vehicle":
      return <VehiclePanel item={item} backLabel={backLabel} />;
    case "list":
      return <ListPanel item={item} backLabel={backLabel} />;
    case "threeColumn":
      return <ThreeColumnPanel item={item} backLabel={backLabel} />;
    case "buyingTools":
      return <BuyingToolsNavPanel item={item} />;
    default:
      return null;
  }
}

export function SiteHeader(props: NavigationEntry) {
  const backLabel = props.backLabel ?? "BACK";
  const menuLabel = props.menuLabel ?? "Menu";
  const dealer = props.utilityLink;
  const buyingTools = props.items.find((item) => item.panelLayout === "buyingTools");

  const items: SiteHeaderNavItem[] = props.items.map((item, index) => {
    const content = renderPanelContent(item, backLabel);
    return {
      id: item.id,
      label: item.label,
      href: item.href,
      highlight: item.highlight === true,
      drawerHidden: item.panelLayout === "buyingTools",
      panel: content ? <NavDropdownShell index={index}>{content}</NavDropdownShell> : null,
    };
  });

  const brand = (
    <a
      href={props.logoLink.href}
      aria-label={props.logoLink.label}
      className="my-[20px] mr-0 block text-[20px]/[30px] whitespace-nowrap md:mr-[50px] min-[992px]:pl-[15px]"
    >
      <Image
        src={props.logo.url}
        alt={props.logo.alt}
        width={props.logo.width}
        height={props.logo.height}
        priority
        className="inline h-[30px] w-auto max-w-none align-middle"
      />
    </a>
  );

  const mobileDealer = dealer ? (
    <div className="block">
      <a
        href={dealer.href}
        {...(dealer.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        className="mt-[5px] mr-[15px] block text-center font-rift-bold text-[16px]/[24px] text-isz-ink uppercase hover:text-isz-ink"
      >
        <span
          aria-hidden="true"
          className="mt-[2px] mr-[5px] mb-px block font-icomoon text-[20px]/[20px] font-bold text-isz-brand-red before:content-(--isz-icon-location)"
        />{" "}
        <span>{dealer.label}</span>
      </a>
    </div>
  ) : null;

  const desktopDealer = dealer ? (
    <ul className="m-0 ml-[30px] hidden list-none p-0 font-rift-bold text-[16px]/[18px] min-[1281px]:flex">
      <li>
        <a
          href={dealer.href}
          {...(dealer.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          className="relative -top-[3px] inline-block text-center font-rift-bold text-[16px]/[18px] text-isz-ink uppercase hover:text-isz-ink after:-mt-[3px] after:block after:h-[2px] after:w-[1%] after:bg-isz-brand-red after:opacity-0 after:transition-[width] after:duration-500 after:ease-[ease] after:content-[''] min-[1200px]:hover:after:ml-[23px] min-[1200px]:hover:after:w-[calc(100%-23px)] min-[1200px]:hover:after:opacity-100"
        >
          <span
            aria-hidden="true"
            className="mt-[2px] mr-[5px] mb-px inline-block font-icomoon text-[20px]/[20px] font-bold text-isz-brand-red before:content-(--isz-icon-location)"
          />{" "}
          <span className="align-[3px]">{dealer.label}</span>
        </a>
      </li>
    </ul>
  ) : null;

  return (
    <SiteHeaderNav
      items={items}
      brand={brand}
      mobileDealer={mobileDealer}
      desktopDealer={desktopDealer}
      drawerBlock={buyingTools ? <BuyingToolsDrawerBlock item={buyingTools} /> : null}
      menuLabel={menuLabel}
    />
  );
}
