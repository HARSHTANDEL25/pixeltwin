# Data model: isuzuute.com.au `/`

Every section is a props-only component fed by `src/data/` through `src/lib/content`. Types live in
`src/types/sections.ts` (entries) and `src/types/content.ts` (`ImageAsset`, `LinkItem`, `SeoFields`).
The `data-section` attribute is the entry `id` without its `section-` prefix, so it equals the manifest name.

| # | manifest section | section type | entry type | component | data export |
|---|---|---|---|---|---|
| 1 | site-header | singleton (layout) | `NavigationEntry` (`NavItem`, `NavGroup`, `NavToolLink`) | `SiteHeader` → `SiteHeaderNav`, `SiteHeaderPanels`, `SiteHeaderListPanels` | `src/data/navigation.ts` → `navigation` |
| 2 | hero-carousel | `sectionHeroCarousel` | `HeroCarouselEntry` (`HeroSlide[]`) | `HeroCarousel` → `HeroCarouselSlide`, `HeroCarouselSlider` (client) | `src/data/sections/hero-carousel.ts` → `heroCarousel` |
| 3 | choose-your-vehicle | `sectionModelShowcase` | `ModelShowcaseEntry` (`ModelCard[]`) | `ModelShowcase` | `src/data/sections/model-showcase.ts` → `modelShowcase` |
| 4 | buying-tools | `sectionBuyingTools` (`variant: "bar"`) | `BuyingToolsEntry` (`ToolLink[]`) | `BuyingTools` → `BuyingToolsBar` | `src/data/sections/buying-tools-bar.ts` → `buyingToolsBar` |
| 5 | feature-carousel | `sectionFeatureSplit` | `FeatureSplitEntry` | `FeatureSplit` → `FeatureSlide` | `src/data/sections/feature-split.ts` → `featureSplitBlade` |
| 6 | card-pair | `sectionCardPair` | `CardPairEntry` (`PromoCard[]`) | `CardPair` | `src/data/sections/card-pairs.ts` → `cardPairOffers` |
| 7 | card-pair-2 | `sectionCardPair` | `CardPairEntry` | `CardPair` | `card-pairs.ts` → `cardPairOwners` |
| 8 | range-page-title | `sectionHeading` | `SectionHeadingEntry` | `SectionHeading` | `src/data/sections/section-headings.ts` → `headingPartnerships` |
| 9 | feature-carousel-2 | `sectionFeatureCarousel` | `FeatureCarouselEntry` (`FeatureSplitEntry[]` slides) | `FeatureCarousel` → `FeatureCarouselTrack` (client), `FeatureSlide` | `src/data/sections/feature-carousel.ts` → `featureCarouselPartnerships` |
| 10 | range-page-title-2 | `sectionHeading` | `SectionHeadingEntry` | `SectionHeading` | `section-headings.ts` → `headingFinance` |
| 11 | card-pair-3 | `sectionCardPair` | `CardPairEntry` | `CardPair` | `card-pairs.ts` → `cardPairFinance` |
| 12 | range-page-title-3 | `sectionHeading` | `SectionHeadingEntry` | `SectionHeading` | `section-headings.ts` → `headingNews` |
| 13 | card-carousel | `sectionCardCarousel` | `CardCarouselEntry` (`ArticleCard[]`) | `CardCarousel` → `CardCarouselTrack` (client), `ArticleCard` | `src/data/sections/card-carousel.ts` → `cardCarouselNews` |
| 14 | anchor-buying-tool | `sectionBuyingTools` (`variant: "panel"`) | `BuyingToolsEntry` | `BuyingTools` → `BuyingToolsPanel` | `src/data/sections/buying-tools-panel.ts` → `buyingToolsPanel` |
| 15 | sticky-cta | `sectionStickyCta` | `StickyCtaEntry` | `StickyCta` | `src/data/sections/sticky-cta.ts` → `stickyCta` |
| 16 | site-footer | singleton (layout) | `FooterEntry` (`NavGroup`, `SocialLink`) | `SiteFooter` | `src/data/footer.ts` → `footer` |

Notes
- One section type, many instances: `CardPair` ×3 and `SectionHeading` ×3 differ only in data. `BuyingTools` has two
  presentations chosen by the `variant` enum.
- Discovery groups the D-MAX Blade split and the Partnerships carousel as one `FeatureCarousel` component. The build keeps
  them as two section types (`sectionFeatureSplit`, `sectionFeatureCarousel`) that share `FeatureSlide`, because the
  single-slide instance has no track, arrows or dots. A carousel's slides are `FeatureSplitEntry` items.
- The sticky CTA must stay the last entry of `pages.home.sections`: it is `position: sticky` inside `<main>`.
- Provenance: ported from the earlier gate-passing clone of this page (2026-11-26) and re-gated against the live site on 2026-11-30.
