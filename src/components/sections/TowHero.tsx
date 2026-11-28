import { getImageProps } from "next/image";
import type { TowHeroEntry } from "@/types/sections";

/**
 * Header banner in the style of isuzuute.com.au's product-page banners: an art-directed
 * image (phone / tablet ≥768px / desktop ≥992px) with the page title over a dark fade.
 */
export function TowHero({ eyebrow, heading, imageMobile, imageTablet, imageDesktop }: TowHeroEntry) {
  const common = { alt: imageMobile.alt, sizes: "100vw", priority: true } as const;
  const desktop = getImageProps({ ...common, src: imageDesktop.url, width: imageDesktop.width, height: imageDesktop.height }).props;
  const tablet = getImageProps({ ...common, src: imageTablet.url, width: imageTablet.width, height: imageTablet.height }).props;
  const mobile = getImageProps({ ...common, src: imageMobile.url, width: imageMobile.width, height: imageMobile.height }).props;

  return (
    <section data-section="tow-hero" className="relative overflow-hidden bg-ink">
      <picture>
        <source media="(min-width: 992px)" srcSet={desktop.srcSet} width={desktop.width} height={desktop.height} />
        <source media="(min-width: 768px)" srcSet={tablet.srcSet} width={tablet.width} height={tablet.height} />
        <img {...mobile} alt={mobile.alt} className="block h-auto w-full" />
      </picture>
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent lg:bg-gradient-to-r lg:from-black/65 lg:via-black/20" />
      <div className="absolute inset-0 flex items-end lg:items-center">
        <div className="mx-auto w-full max-w-[1200px] px-4 pb-[20px] md:px-6 md:pb-[36px] lg:px-[30px] lg:pb-0">
          {eyebrow ? (
            <p className="font-rift-bold text-[14px]/[14px] tracking-[0.06em] text-white uppercase md:text-[18px]/[18px]">
              {eyebrow}
            </p>
          ) : null}
          <h1 className="mt-[8px] font-rift-demi text-[40px]/[38px] text-white uppercase md:mt-[12px] md:text-[64px]/[60px] lg:max-w-[900px] lg:text-[90px]/[85px]">
            {heading}
          </h1>
        </div>
      </div>
    </section>
  );
}
