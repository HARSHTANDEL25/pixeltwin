# Pixel-Perfect Playbook

What "no UI compromise" means in this repo, how it's measured, and the rendering facts behind every rule. Sources: Next.js, Tailwind v4, Playwright, MDN and Chrome docs (links inline), plus the six cloner repos (`docs/BEST_PRACTICES.md`). Versions: Next 15.5, Tailwind 4.x, Playwright 1.65.1 and pixelmatch 7.2.0, the last two **pinned exactly** because upgrades change rasterisation and scoring.

---

## 1. The gate (definition of done)

Measured by `scripts/diff.mjs` against `next start` (never `next dev`), at **390 / 768 / 1440**:

| Check | Requirement | Why |
|---|---|---|
| `matchExNoise` | **≥ 99.5%** per section and per page | 95% at 1440×900 ≈ 65,000 wrong pixels, which is a visibly different UI. dittu reaches 99.8–100% and ai-site-cloner hit 100% on 6 of 9 sections, so it's attainable with exact fonts and assets |
| every band (10 horizontal slices) | **≥ 98%** | an average can hide one broken strip |
| height / width delta | **≤ 1px / 0px** | images are **union-padded**, so missing or extra content always counts. The old min-crop hid a 60px-short clone behind a 99% score |
| noise | original differs from itself by **≤ 1%** | two captures of the reference build a noise mask (clocks, rotating logos). More than 1% means the capture isn't deterministic, so `unstable`: freeze more or `--hide` the widget |
| `strictMatch` | reported (threshold 0, anti-aliasing counted) | the "aiming higher" number. Not gated |

Supporting gates:

| Script | Proves |
|---|---|
| `fonts-check.mjs` | the **rendered** font files, weights and styles are identical (CDP `getPlatformFontsForNode`), catching silent fallback for a missing weight or unicode-range |
| `text-diff.mjs` | identical visible text **and identical line counts** per text element, the earliest signal of any typography drift |
| `interactions.mjs` | every `[data-qa-interaction]` control changes something observable. Inert look-alikes fail |
| `sweep.mjs` (opt-in) | layout parity at **every width from 320 to 1920px**, not just the three gate viewports. See below |
| `lint-components.mjs` | no `<style>`, no inline-CSS dumps, no `dangerouslySetInnerHTML`, no hard-coded copy, alt text or remote URLs |

### Between the viewports: `sweep.mjs`

The pixel gate scores 390, 768 and 1440. A clone can pass all three and still be wrong at 1100px: `md:` (768) where the reference switches at 769, a `clamp()` with a different slope, a column count that changes at the wrong width. `npm run qa:sweep` finds those ranges:

- Each side loads once and is resized through a 40px grid from 320 to 1920px, plus both sides of every breakpoint edge (the reference's `css.json` plus every stylesheet either page lets it read, which includes all of the clone's own).
- At each width it records every **visible word and media box** inside the section root, relative to the root. Words are aligned by text and media by file name, so different markup on the two sides doesn't matter.
- A width fails on: visible on one side only · root width >0.5px off or height >1px off · a word or media box off by more than `--tolerance` (1px) · a **wrap difference** (two words share a line on one side only) · a word or media item visible on one side only.
- Every pass/fail boundary is **bisected to 1px**, so the report reads `✗ 769–991px @840: height 556 vs 515 …`, followed by the first moved word.
- **Trust check:** afterwards, both sides are reloaded fresh at 390/768/1440 and compared with their own resized layout. If a site chooses its layout in JS at load time only, resizing can't reproduce it, and the sweep exits 3 (`UNTRUSTED`). Re-run with `--reload`, which loads each width fresh (slow, exact).

```bash
node scripts/sweep.mjs --original <url> --clone http://127.0.0.1:3100/ --selector "<ref css>" --clone-selector "[data-section=<name>]" --name <name>
node scripts/sweep.mjs --clone http://127.0.0.1:3100/ --route / [--only a,b]        # every section, one load per side
node scripts/qa-sections.mjs --clone http://127.0.0.1:3100/ --checks diff,text,fonts,sweep
```

It measures **geometry, not pixels**: colours, image bytes and anti-aliasing stay the pixel gate's job. Run it once a section passes at the three gate widths. Exit codes: 0 pass · 1 a range fails · 3 untrusted or infrastructure error. Details: `docs/research/qa/sweep-<name>.json`.

**Order:** fonts, then text and line counts, then pixels, then interactions. A downstream score never overrides an upstream failure (Perfect-Web-Clone's gate order). Never loosen a threshold or add a `--hide` to make something pass. A residual is reported instead.

## 2. Deterministic capture (what `scripts/lib.mjs` does for both sides)

- Context: DPR 1, `en-US`, `UTC`, `colorScheme: light`, `reducedMotion: no-preference`, service workers blocked, **real** Chromium UA ("HeadlessChrome" replaced with "Chrome"), sRGB forced (`--force-color-profile=srgb`).
- **No fixed clock** (`page.clock.setFixedTime`). We tested it: a frozen `Date` makes any "wait until `Date.now()` passes a deadline" loop spin forever, both in our settle waits and in reference-site scripts. Date-dependent widgets (countdowns, "x days ago") are caught by the noise floor and handled with `--hide`.
- Seeded `Math.random`: shuffled logos and random heroes pick the same item on both sides.
- `gotoAndSettle`: throws on HTTP ≥ 400 (an error page is never scored), then waits for `document.fonts.ready`, image decode and stable layout.
- `autoScroll`: **real wheel input** in half-viewport steps (Lenis/Locomotive and wheel listeners respond), falling back to `scrollBy` when the wheel doesn't move the page, then back to the top.
- `freezePage`:
  1. CSS animations jump to their end.
  2. Transitions are set to 0s.
  3. The caret is hidden.
  4. Videos are parked on a frame with content.
  5. WAAPI animations are `finish()`ed (Framer Motion and Motion One are untouched by CSS overrides).
  6. Last, `setTimeout`/`setInterval`/`requestAnimationFrame`/`requestIdleCallback` are stubbed (dittu `freeze.js`), so carousels and tickers can't advance between captures.
  7. `ResizeObserver` callbacks are held.
- Every screenshot uses `animations: "disabled", caret: "hide"`. (`page.screenshot` defaults to `animations: "allow"`, unlike `toHaveScreenshot`. https://playwright.dev/docs/api/class-page#page-screenshot)
- `--hide "sel,sel"` hides elements on **both** sides. `--accept-cookies` seeds consent cookies and localStorage. Always report what you hid.
- Headless Chromium runs with `--hide-scrollbars`, so layout width equals the viewport. Real Windows Chrome has 15–17px classic scrollbars: `100vw` and `w-screen` overflow there. Avoid `100vw` for widths and check `scrollWidth <= clientWidth`. https://developer.mozilla.org/en-US/docs/Web/CSS/scrollbar-gutter
- Cached reference shots expire after 24h. **Use `--fresh-original` after any Playwright or Chromium upgrade**, because glyph rasterisation changes between versions.
- Compare on the same machine, OS and browser build only. Headless uses software rasterisation, so blur, shadow and gradient dithering differ from headed GPU Chrome. https://playwright.dev/docs/test-snapshots

## 3. Fonts (the #1 source of drift)

- **Use the reference's own font files through `next/font/local`** (`src/app/fonts.ts`), with every weight and style it loads (`fonts.json` → `loaded`). Google "equivalents" are different builds (variable vs static, different hinting). Advance widths shift by fractions of a pixel, wraps move, and every band below drifts. Use `next/font/google` only when the reference itself loads from `fonts.gstatic.com`. https://nextjs.org/docs/app/api-reference/components/font
- `adjustFontFallback: false` during fidelity work: a failed load must look obviously wrong, not like a near-match Arial scoring 90%.
- Copy the `@font-face` metric overrides (`size-adjust`, `ascent-override`, `descent-override`, `line-gap-override`) via `declarations`. They drive `line-height: normal` and button and input heights. https://developer.chrome.com/blog/font-fallbacks
- Match computed `font-feature-settings`, `font-variant-numeric` (`tabular-nums` changes widths), `font-kerning`, ligatures, `font-optical-sizing` (an `opsz` axis reshapes glyphs per size) and `text-rendering` (`optimizeSpeed` disables kerning).
- Letter-spacing: copy px (`tracking-[-0.32px]`). Use em only when the ratio is constant across viewports.
- `-webkit-font-smoothing` (`antialiased`) only renders on macOS. The gate can't see it on Windows, but copy it when the reference sets it so Mac reviewers see the same thing. https://developer.mozilla.org/en-US/docs/Web/CSS/font-smooth
- A missing weight gets synthesised (faux bold). Set `font-synthesis: none` temporarily to expose gaps.

## 4. Tailwind v4 traps (https://tailwindcss.com/docs)

- **`text-*` utilities include a line-height** (`text-lg` = 18px/28px, `text-sm` = 14px/20px, `5xl` and up = 1). Arbitrary `text-[17px]` inherits html's **1.5**. Always set both: `text-[17px]/[24px]`.
- **Preflight differs from most sites' resets.** Check before building (globals.css `@layer base`):
  - `img, svg, video { display: block }` removes the ~4px inline baseline gap
  - margins are 0 and headings inherit size and weight
  - lists are unstyled
  - the border colour is `currentColor`
  - html `line-height: 1.5`
  - buttons get `cursor: default` (v4) and inherit font and letter-spacing
- **Breakpoints:** `md` is `width >= 48rem` (768px), which is exactly the QA iPad width. A reference using `min-width: 769px` or `max-width: 768px` puts 768 on the other side, so copy its media queries (`min-[769px]:` or `--breakpoint-*` overrides). Media-query `rem` is always 16px.
- `--spacing: 0.25rem`, and theme tracking values are em. rem values scale with the reference's root font-size **if** you reproduce it. Otherwise use px arbitrary values. `responsive.json` now records `rootFontSize` per viewport.
- Use `gap` rather than `space-y-*`. v4 changed `space-*` to margin on `:not(:last-child)`.
- Transforms are individual properties in v4 (`translate`, `scale`), so transition them explicitly: `transition-[opacity,translate]`.

## 5. Geometry and rendering

- Blink lays out in 1/64px units. Text is placed at sub-pixel positions, so a 0.5px offset (accumulated 22.5px line boxes, `translate(-50%)` on an odd width) re-antialiases every glyph below it. That alone can look "identical" and score about 85%. Copy the reference's **formulas** (`calc(100%/3)`, `%`) rather than rounded px. Walks and probes now keep 2-decimal rects.
- Fix the **first** diverging band. Later bands are usually a consequence.
- pixelmatch can't tell a shift from a style error. If a band is uniformly off, look for a vertical offset (compare `getBoundingClientRect` top/height) before chasing colours.
- `color-scheme` (meta or CSS) changes the canvas, form controls and scrollbars, so match the reference.

## 6. Images and SVG

- `next.config.ts` → `images.unoptimized: true` during fidelity work. The optimizer re-encodes (WebP, q75) and picks its own srcset candidate.
- Serve the reference's **bytes**. Downloads now send a browser `Accept` header (CDNs negotiate AVIF/WebP), and a `.png` URL that serves AVIF is saved with its real extension.
- `width`/`height` only set the aspect ratio. CSS decides the rendered size. `fill` needs a positioned parent and `sizes`. Never use `placeholder="blur"` on scored images, because it can show through transparent PNGs.
- `assets.json` now records `pictureSources` (art direction), `sizes`, the rendered box, `object-fit`/`position`, and every URL of multi-layer backgrounds.
- Inline SVGs are captured **in full** (the old 4,000-character cut broke complex paths), with `viewBox`, `preserveAspectRatio` and computed fill/stroke.

## 7. Motion and interaction fidelity

- Read exact timings from the reference: `getComputedStyle(el).transitionDuration/TimingFunction/Delay`, and `el.getAnimations().map(a => a.effect.getTiming())` for WAAPI. Encode them as `duration-[450ms] ease-[cubic-bezier(.22,1,.36,1)] delay-[80ms]`. Tailwind's `transition` default is 150ms `cubic-bezier(.4,0,.2,1)`, which never matches.
- Scroll-driven CSS (`animation-timeline`) needs `@supports (animation-timeline: view())` and must be declared after the `animation` shorthand. https://developer.chrome.com/docs/css-ui/scroll-driven-animations
- Lenis: scripted `window.scrollTo` bypasses it, so drive with the wheel. Copy its options (`lerp`, `duration`, easing) from `window.lenis` (see `.claude/skills/clone-website/references/framer-and-motion.md`).
- Verify motion by capturing states (`section.mjs --state`) and pixel-diffing each one. Videos and traces are for judgment only.
- Responsive layout must be CSS media queries. JS `matchMedia`/`useState` layouts flash after hydration.

## 8. Per-component checklist (builder runs this before "done")

1. `fonts-check.mjs` passes: same font files, weights and styles render.
2. Every text node has an explicit px font-size **and** line-height. No `text-lg` line-height leaks.
3. Breakpoints are copied from the reference. Check 767/768/769 and 1023/1024/1025 by eye.
4. Preflight differences are handled: image display, list styles, button font and cursor, border colour, html line-height.
5. Box sizes match the reference within 0.25px at all three widths (`compare.mjs`).
6. Images use the reference bytes at the same rendered size, with no blur placeholder and correct `sizes`.
7. `text-diff.mjs` passes: same text, same line counts at 390/768/1440.
8. `diff.mjs --viewport all` passes the gate (§1) against `next start` with a fresh original.
9. Every state (hover, focus, open, scrolled, each tab) is captured and diffed, timing and easing match, and `interactions.mjs` passes.
10. Remaining differences are named precisely as residuals. Never claim unmeasured parity.
