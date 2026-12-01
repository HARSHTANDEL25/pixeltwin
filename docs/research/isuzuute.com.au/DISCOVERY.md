# Discovery: www.isuzuute.com.au

Generated 2026-12-01 by `scripts/discover.mjs`. **1 page(s) · 17 section(s) · 12 component(s)** (2 global).

Review the grouping before writing specs: merge two components that are really one (same fields, different look = one component with a variant), or split one that groups different things. Fix the grouping with `node scripts/discover.mjs --merge Keep,Absorb` or `--rename Old=New`, which keeps the manifest in sync. Then run `/spec <Name>` or `/spec all`.

## Components

| # | component | kind | instances | pages | traits | example |
|---|---|---|---|---|---|:-:|
| 1 | **SiteHeader** | global | 1 | / | accordion · 15 img · 76 links | <img src="../../design-references/isuzuute.com.au/discovery/home--01-review.png" width="240" alt="SiteHeader"> |
| 2 | **HeroCarousel** | section | 1 | / | carousel · tabs · 26 img · 13 links | <img src="../../design-references/isuzuute.com.au/discovery/home--02-review.png" width="240" alt="HeroCarousel"> |
| 3 | **ChooseYourVehicle** | section | 1 | / | 5 img · 4 links | <img src="../../design-references/isuzuute.com.au/discovery/home--03-review.png" width="240" alt="ChooseYourVehicle"> |
| 4 | **BuyingTools** | section | 1 | / | 0 img · 4 links | <img src="../../design-references/isuzuute.com.au/discovery/home--04-review.png" width="240" alt="BuyingTools"> |
| 5 | **FeatureCarousel** | section | 2 | / | carousel · 2 img · 1 links | <img src="../../design-references/isuzuute.com.au/discovery/home--05-review.png" width="240" alt="FeatureCarousel"> |
| 6 | **CardPair** | section | 3 | / | 4 img · 8 links | <img src="../../design-references/isuzuute.com.au/discovery/home--06-review.png" width="240" alt="CardPair"> |
| 7 | **RangePageTitle** | section | 3 | / | 0 img · 0 links | <img src="../../design-references/isuzuute.com.au/discovery/home--08-review.png" width="240" alt="RangePageTitle"> |
| 8 | **CardCarousel** | section | 1 | / | carousel · tabs · 11 img · 9 links | <img src="../../design-references/isuzuute.com.au/discovery/home--13-review.png" width="240" alt="CardCarousel"> |
| 9 | **AnchorBuyingTool** | section | 1 | / | 4 img · 4 links | <img src="../../design-references/isuzuute.com.au/discovery/home--14-review.png" width="240" alt="AnchorBuyingTool"> |
| 10 | **DisclaimerAccordionContainer** | section | 1 | / | 0 img · 1 links | <img src="../../design-references/isuzuute.com.au/discovery/home--15-review.png" width="240" alt="DisclaimerAccordionContainer"> |
| 11 | **StickyCta** | section | 1 | / | 0 img · 2 links | <img src="../../design-references/isuzuute.com.au/discovery/home--16-review.png" width="240" alt="StickyCta"> |
| 12 | **SiteFooter** | global | 1 | / | 0 img · 75 links | <img src="../../design-references/isuzuute.com.au/discovery/home--17-review.png" width="240" alt="SiteFooter"> |

## Pages

### / (Isuzu UTE Australia – Home of the Isuzu D-MAX & MU-X)

| order | component | heading | selector |
|---|---|---|---|
| 1 | SiteHeader | — | `div.iua-nav` |
| 2 | HeroCarousel | ISUZU UTEINSURANCE | `section.container-fluid` |
| 3 | ChooseYourVehicle | Unlock your Adventure | `section#unlockyouradventure` |
| 4 | BuyingTools | — | `div.ch-buying-tools` |
| 5 | FeatureCarousel | THE D-MAX BLADE | `section.theme-light--bg` |
| 6 | CardPair | — | `section.card-pair` |
| 7 | CardPair | — | `body > :nth-child(2) > :nth-child(2) > :nth-child(2) > :nth-child(8)` |
| 8 | RangePageTitle | Partnerships | `section#partnerships` |
| 9 | FeatureCarousel | ROYAL FLYING DOCTOR SERVICE | `body > :nth-child(2) > :nth-child(2) > :nth-child(2) > :nth-child(11) > :nth-child(1)` |
| 10 | RangePageTitle | Finance & Insurance | `section#financeampinsurance` |
| 11 | CardPair | — | `body > :nth-child(2) > :nth-child(2) > :nth-child(2) > :nth-child(13)` |
| 12 | RangePageTitle | Latest News & Stories | `section#latestnewsstories` |
| 13 | CardCarousel | Beach Day, Thaiday Style | `body > :nth-child(2) > :nth-child(2) > :nth-child(2) > :nth-child(16) > :nth-child(1)` |
| 14 | AnchorBuyingTool | Buying Tools | `section#anchorBuyingTool` |
| 15 | DisclaimerAccordionContainer | — | `section.container` |
| 16 | StickyCta | — | `div.ch-sticky-cta` |
| 17 | SiteFooter | — | `body > :nth-child(2) > :nth-child(3) > :nth-child(1)` |
