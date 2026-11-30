# Behaviors: isuzuute.com.au `/`

Measured 2026-11-26 from the live page: Slick options read with `$(el).slick('getSlick').options`, scroll positions via script. Numbers here are measured, not observed by eye.

## Global
- Header `div.iua-nav.fixed-top`: `position:fixed; top:0`, 73px at every width. It does **not** change on scroll (same class and height at scrollY 0, 300, 700, 1500, 3000, 4500). No smooth-scroll library.
- Sticky CTA (`div.ch-sticky-cta`): its wrapper `div.component-content.ch-redesign` is `position:sticky`, the last child of the main content column, so the pill sits 76px high at the viewport bottom (pc: x 547, 346×76, y = viewport − 76) at every scroll position until the content column ends above the footer.

## Carousels (Slick)
| section | slides | autoplay | speed / easing | infinite | dots | arrows | slidesToShow / scroll |
|---|---|---|---|---|---|---|---|
| hero-carousel | 5 | yes, 5000ms, pauseOnHover | 500ms `ease`, slide (no fade) | yes | yes | yes, hidden <768 (`responsive 767: arrows false`) | 1 / 1 |
| feature-carousel (D-MAX Blade, 1 slide) | 1 | no | 1000ms `cubic-bezier(.25,0,0,1)` | yes | yes (single, hidden) | yes (hidden, 1 slide) | 1 / 1 |
| feature-carousel-2 (Partnerships) | 3 | no | 1000ms `cubic-bezier(.25,0,0,1)` | yes | yes | yes | 1 / 1 |
| card-carousel | 9 | no | 500ms `ease` | **no** | yes | yes | ≥1280: 4/2, 1024–1279: 4/2, 768–1023: 2/1, <768: 1/1 (breakpoints 1279/1023/767 are max-width in Slick) |
| card-pair-mobile (×3) | 2 | — | — | — | — | — | `d-none` at every width: never visible, not built |

- Hero autoplay observed: current slide index 1 → 2 after ~6s from load (5s autoplay plus init delay).
- QA determinism: carousels with autoplay must be frozen on slide 0 for capture. The scripts freeze animations, so verify the clone's autoplay pauses the same way (or starts after the capture window), and report it if not.

## Reveals
- `.ch-u-intersection-observer` (feature-carousel, feature-carousel-2): scale(.8) → scale(1), 1s `cubic-bezier(.25,0,0,1)`, threshold .75, once.
- Feature panel slide-in on active slide (md+): translateY(50%)/opacity 0 → 0/1, 1s `ease-in-out`.

## Hover
- `.ch-btn-cta` text CTAs: `::after` underline width 0 → 100%, opacity 0 → 1, .5s `ease-in-out`.
- Other hover rules: see `css.json` → `interactiveStates`. Each section spec captures its own (`section.mjs --state hover:…`).

## To capture per section (spec agents)
- header: hover on each top-level nav item (mega-menu), the phone burger click, "Find a dealer"
- hero: dot click (slide 2), arrow click at pc
- feature-carousel / news-carousel: next-arrow click, dot click
- footer: phone column toggles if present
