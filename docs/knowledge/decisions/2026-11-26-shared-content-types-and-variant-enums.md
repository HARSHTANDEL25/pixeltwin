# Shared section types, variant enums and type splits (2026-11-26, first clone: isuzuute.com.au)

- `sectionBuyingTools` serves both the bar and the panel, picked by `variant: "bar" | "panel"`, with `BuyingTools.tsx` choosing the component.
- `sectionFeatureCarousel.slides` references `sectionFeatureSplit` entries. A feature split is a one-slide carousel on the reference.
- Header panel links reuse the `toolLink` content type with a wider icon enum. In TypeScript they are a separate `NavToolLink`, so buying-tools stays limited to its 4 icons.
- Data: each section entry lives in `src/data/sections/<name>.ts`, and `src/data/pages.ts` only assembles the page. This avoids edit races between parallel builders and gives a 1:1 seed file per entry.
- `sectionStickyCta` must be the last entry in `page.sections`: it is `position: sticky` within `<main>`.
