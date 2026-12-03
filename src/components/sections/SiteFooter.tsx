import { Fragment } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import type { FooterEntry, NavGroup, SocialLink } from "@/types/sections";

/**
 * Site footer: isuzuute.com.au `footer` (global chrome, mounted in layout.tsx).
 * Spec: docs/research/components/home/site-footer.spec.md
 *
 * - Breakpoint is Bootstrap's 992px (`min-[992px]:`); container max-widths step at 1200/1400/1680.
 * - Below 992px the nav columns are display:none (no accordions); only the subscribe column
 *   and the legal row show. Row 2 stays rendered (0px tall) like the reference.
 * - Floats are kept on purpose: `float-left w-[20%]` columns inside `clear-both overflow-hidden`
 *   rows reproduce the row heights and the <992 title-margin collapse.
 * - Titles are riftdemi with a synthesised 700 (the reference has only a 400 face).
 * - Social icons are icomoon glyphs via `--isz-icon-*` vars (static class literals per platform).
 */

type Tone = "primary" | "secondary";

/** Row 1 + subscribe: white. Row 2: grey. Hover is red on the `a`; the title div inherits. */
const linkTone: Record<Tone, string> = {
  primary: "text-white",
  secondary: "text-isz-grey",
};

const socialGlyph: Record<SocialLink["platform"], string> = {
  facebook: "before:content-(--isz-icon-facebook)",
  instagram: "before:content-(--isz-icon-instagram)",
  youtube: "before:content-(--isz-icon-youtube)",
  linkedin: "before:content-(--isz-icon-linkedin)",
};

const titleClass =
  "mt-[60px] mb-6 font-rift-demi text-[24px]/[18px] font-bold normal-case min-[992px]:mb-[25px] min-[992px]:text-[18px]/[18px]";

const titleLinkClass = "text-[13px]/[19.5px] no-underline hover:text-isz-red hover:no-underline";

function ColumnTitle({ heading, href, tone }: { heading: string; href?: string; tone: Tone }) {
  if (!href) return <div className={cn(titleClass, linkTone[tone])}>{heading}</div>;
  return (
    <Link prefetch={false} href={href} className={cn(titleLinkClass, linkTone[tone])}>
      <div className={titleClass}>{heading}</div>
    </Link>
  );
}

function NavColumn({ group, tone }: { group: NavGroup; tone: Tone }) {
  return (
    <div className="hidden min-[992px]:float-left min-[992px]:block min-[992px]:w-[20%]">
      <ColumnTitle heading={group.heading} href={group.headingHref} tone={tone} />
      {group.links.length > 0 && (
        <ul className="m-0 list-none p-0 text-[16px]/[16px]">
          {group.links.map((link) => (
            <li key={`${link.href}-${link.label}`} className="text-[16px]/[16px]">
              <Link
                prefetch={false}
                href={link.href}
                className={cn(
                  "font-aktiv text-[13px]/[16px] font-normal no-underline hover:text-isz-red hover:no-underline",
                  linkTone[tone],
                )}
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function SiteFooter({
  columns,
  secondaryColumns,
  subscribeHeading,
  subscribeCta,
  socialLinks,
  legalLinks,
  copyright,
}: FooterEntry) {
  const hasSubscribe = Boolean(subscribeHeading || subscribeCta || socialLinks.length > 0);

  return (
    <footer
      data-section="site-footer"
      className="bg-isz-ink pt-px pb-[54px] font-aktiv text-[16px]/[24px] min-[992px]:pt-[34px] min-[992px]:pb-[94px]"
    >
      <div className="w-full min-[992px]:mx-auto min-[992px]:max-w-[960px] min-[992px]:px-[25px] min-[1200px]:max-w-[1140px] min-[1400px]:max-w-[1350px] min-[1680px]:max-w-[1630px]">
        <div className="clear-both overflow-hidden">
          {columns.map((group) => (
            <NavColumn key={group.id} group={group} tone="primary" />
          ))}
          {hasSubscribe && (
            <div className="w-full text-center min-[992px]:float-left min-[992px]:w-[20%] min-[992px]:text-left">
              {subscribeHeading && (
                <ColumnTitle heading={subscribeHeading} href={subscribeCta?.href} tone="primary" />
              )}
              {subscribeCta && (
                <Link
                  prefetch={false}
                  href={subscribeCta.href}
                  className="mb-[30px] inline-block rounded-[25px] border border-solid border-isz-brand-red bg-isz-brand-red px-[22.4px] py-3 font-rift-demi text-[18px]/[18px] font-normal tracking-normal text-white uppercase no-underline transition-all duration-[800ms] ease-[ease] after:ml-[14px] after:inline-block after:size-3 after:bg-[url(/images/btn-arrow-white.png)] after:bg-size-[100%] after:bg-center after:bg-no-repeat after:align-baseline after:content-[''] hover:bg-transparent hover:text-white hover:no-underline focus:shadow-none"
                >
                  {subscribeCta.label}
                </Link>
              )}
              {socialLinks.length > 0 && (
                <div className="mb-5 min-[992px]:mb-0">
                  {socialLinks.map((social, i) => (
                    <Fragment key={social.id}>
                      {i > 0 && " "}
                      <a
                        href={social.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={social.label ?? social.platform}
                        className="text-[13px]/[19.5px] text-white no-underline hover:text-isz-red hover:no-underline"
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            "inline-block font-aktiv text-[20px]/[30px] text-isz-grey-lighter transition-all duration-[500ms] ease-[ease] hover:text-isz-red",
                            "before:-ml-[2px] before:pl-[2px] before:font-icomoon before:text-[20px]/none before:font-normal before:normal-case before:antialiased",
                            socialGlyph[social.platform],
                            i === socialLinks.length - 1 ? "mr-0" : "mr-[15px]",
                          )}
                        />
                      </a>
                    </Fragment>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
        {secondaryColumns && secondaryColumns.length > 0 && (
          <div className="clear-both overflow-hidden">
            {secondaryColumns.map((group) => (
              <NavColumn key={group.id} group={group} tone="secondary" />
            ))}
          </div>
        )}
        <div className="clear-both overflow-hidden border-t border-solid border-isz-grey-rule pt-5 min-[992px]:flex min-[992px]:border-t-0 min-[992px]:pt-[55px]">
          {legalLinks.length > 0 && (
            <div className="mb-[5px] w-full text-center min-[992px]:order-1 min-[992px]:mb-0 min-[992px]:w-[60%] min-[992px]:self-center min-[992px]:text-left">
              {legalLinks.map((link, i) => (
                <Fragment key={`${link.href}-${link.label}`}>
                  {i > 0 && " "}
                  <Link
                    prefetch={false}
                    href={link.href}
                    className="mx-3 inline-block text-[13px]/[19.5px] text-isz-grey no-underline hover:text-isz-red hover:no-underline"
                  >
                    {link.label}
                  </Link>
                </Fragment>
              ))}
            </div>
          )}
          <div className="w-full text-center min-[992px]:w-[40%] min-[992px]:self-center min-[992px]:text-left">
            <span className="text-[13px]/[19.5px] text-isz-grey">{copyright}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
