import type { LinkItem } from "@/types/content";
import { dmaxVariants } from "./dmax-variants";

/** Where src/data/towing/dmax-variants.ts was read from (scripts/tow/fetch-dmax-specs.mjs). */
export const DMAX_SPECS_SOURCE: LinkItem = {
  label: "isuzuute.com.au/d-max/compare-models",
  href: "https://www.isuzuute.com.au/d-max/compare-models",
  external: true,
};

/** Latest date any figure was read (ISO), taken from the generated data. */
export const DMAX_SPECS_READ_ON = dmaxVariants
  .flatMap((v) => [v.brakedTowing, v.unbrakedTowing, v.gvm, v.gcm, v.kerbWeight, v.payload, v.towballDownload])
  .map((f) => f.readOn)
  .sort()
  .at(-1) as string;
