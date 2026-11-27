---
name: clone-page
description: Clone a reference website's full page (or several pages) into this Next.js codebase as data-driven sections. It crawls pages, runs scripted Playwright extraction (tokens, assets, computed styles, responsive layout at phone/iPad/PC) and writes lint-gated component specs that include a props contract. Sections are built as props-only components fed by src/data, and a scored pixel-diff QA loop runs until every section passes. Use it whenever the user wants to clone, replicate, rebuild or reverse-engineer a whole website or page. It's resumable and safe to re-run after an interruption.
argument-hint: "<url> [extra instructions]"
user-invocable: true
---

# Clone Page

Rebuild **$ARGUMENTS** as a pixel-accurate Next.js frontend. Every section must be a **props-only component whose content comes from the typed data layer** (`src/data/` read through `src/lib/content`), so copy and images can change without touching components.

You are the **foreman**: scripts measure, you judge, specs are the contract, builders construct, and the pixel-diff score decides when you're done. Extraction and building overlap. Dispatch a builder as soon as its section's spec passes lint, then keep extracting.

## Resume check (ALWAYS FIRST)

```bash
node scripts/manifest.mjs resume
```

If a manifest exists, this is a resumed run. The digest shows every section's stage and the exact next commands, so run them instead of re-deriving where you were. Otherwise start at Phase 0.

## Scope defaults (user instructions override)

- **Fidelity:** **pixel-perfect, no UI compromise**: layout, colours, spacing, typography, interactions and responsive behaviour at 390 / 768 / 1440. The gate is defined in `docs/PIXEL_PERFECT.md` §1.
- **In scope:** confirmed pages, real copy and assets, interactions, responsive behaviour, and a props contract per section
- **Out of scope:** auth, forms that actually submit (mock them), analytics, back-end data
- **Strategy:** **component rebuild, never markup port.** No `dangerouslySetInnerHTML` HTML blobs, because they can't be edited as data.

## Tooling: scripts measure, browser MCP observes

| Script | Purpose |
|---|---|
| `node scripts/extract/crawl.mjs <url> [--max 25]` | Discover pages (sitemap and nav) and write `docs/research/<host>/sitemap.json` |
| **`node scripts/extract/page.mjs <url> [--no-site-files]`** | **The workhorse. One call, 3 page loads.** It auto-detects sections and writes `tokens.json`, `css.json` (incl. `interactiveStates`), `assets.json`, downloads assets to `public/`, writes `responsive.json`, a computed-style walk per section (`sections/<name>.json`), and full-page and per-section screenshots at phone/iPad/PC. Use `--selector "css" --name x` pairs to override detection, and `--rename section-3=hero` to rename without reloading |
| `node scripts/extract/section.mjs <url> --selector "css" --name x --state scroll:600\|click:sel\|hover:sel` | Capture a second state and diff it from the default, including `::before`/`::after`. It waits for the real transition duration |
| `node scripts/extract/probe.mjs --route </r> [--selector "css" ...]` | Exact computed values at all 3 viewports as a markdown table with a **varies** column. Probe every section of a route in **one** call |
| `node scripts/extract/screenshot.mjs <url> [--selector css --name x]` | Extra screenshots |
| `node scripts/resolve-walk.mjs <sections-json> [--node <path>]` | Read the compact walk JSON: outline, or fully resolved styles for one node |
| **`node scripts/spec-scaffold.mjs --route <r> --section <name>`** (or `--all`) | Generate the mechanical spec sections from the JSON, leaving `<!-- AGENT: fill -->` blocks for judgment (incl. `section_type` and `## Props`). Never transcribe JSON values by hand |
| `node scripts/lint-spec.mjs <spec.md\|dir>` | Gate that must pass before any builder dispatch. It rejects unfilled AGENT blocks, a missing Props table, vague responsive notes, and specs over 150 lines |
| `node scripts/diff.mjs --original <url> --clone <url> [--route </r> --triage \| --selector css --name x] --viewport all` | Scored pixel diff with a band breakdown (which y-range fails). Original-side shots are cached for 24h |
| `node scripts/compare.mjs --original <url> --clone <url> --selector "css" --viewport vp` | Property-level diff of the two live DOMs, ordered geometry > typography > colour. Run it **before** editing a failing section |
| `node scripts/manifest.mjs <init\|add-page\|add-section\|set\|status\|next\|resume>` | Pipeline state, so a run can resume |
| `node scripts/fonts-check.mjs --original <url> --clone <url> --selector "css" --viewport all` | Proves which font **files** rendered on each side (CDP). Run it first when a section fails |
| `node scripts/text-diff.mjs --original <url> --clone <url> --selector "css" --viewport all` | Identical text **and line counts** per text element |
| `node scripts/interactions.mjs --url <clone-url> --viewport all` | Every `[data-qa-interaction]` control changes something observable |
| `node scripts/lint-components.mjs` | No CSS dumps, HTML blobs, hard-coded copy or remote URLs (part of `npm run check`) |

**Capture flags** (diff, page, probe, section, screenshot, compare, fonts-check, text-diff): `--hide "sel,sel"` hides elements on both sides, and `--accept-cookies` seeds consent. Always report what you hid. diff.mjs also takes `--fresh-original` (required after a Playwright upgrade) and `--no-noise`.

**Extraction outputs that matter for pixel parity:**
- `fonts.json`: every `@font-face` descriptor plus the faces that actually loaded
- `responsive.json`: `rootFontSize` and exact widths per viewport
- walks: 2-decimal rects and the full typography, border, outline, grid and SVG props
- `assets.json`: `pictureSources`, `sizes`, rendered box and object-fit, plus full inline SVGs

References: `references/inspection-guide.md` and `references/framer-and-motion.md` (motion-driver table, Framer/Lenis notes).

- Screenshots have a 640px `-review.png` twin. Use those for judgment, and full-res for pixelmatch and builder prompts.
- Browser MCP (Claude in Chrome / Playwright MCP) is for **judgment only**: watching scroll behaviour, discovering clickables, understanding motion. Numbers always come from the scripts.
- Chromium auto-installs on the first script run (`npm run setup` does it explicitly).

## Guiding principles

1. **A builder should never have to guess.** If a builder guesses a colour, size or padding, extraction failed. Extract one more property.
2. **Small tasks, perfect results.** One section or sub-component per builder. A spec body over 150 lines means split it. Never give one builder two sections.
3. **Real content, real assets.** Use verbatim text and every image layer (check `siblingImgs` and z-index in `assets.json`), and check for video, Lottie or canvas before hand-building a mockup.
4. **Foundation first.** Tokens, fonts, types, icons and shared chrome come before any page section.
5. **Capture how it looks and how it behaves.** Every interactive element needs before/after values, a trigger and a transition.
6. **Settle the interaction model before building.** Scroll slowly *without clicking* first. Only then click and hover. Scroll-driven vs click-driven is the most expensive mistake, because getting it wrong means a rewrite.
7. **Responsive is measured at all three widths.** Never write "same as desktop". Root font-size often steps at breakpoints, so every number changes.
8. **The JSON is ground truth.** The spec summarises `sections/<name>.json` and `responsive.json`. Builders follow the JSON on conflict and report it.
9. **Content is data.** Every piece of copy, every image and every list is a prop fed from `src/data/`. Each section's spec defines its section type and props.
10. **The build always compiles.** Builders run `npx tsc --noEmit`. The orchestrator runs `npm run typecheck && npm run lint` after every merge, and `npm run build` at checkpoints.
11. **Done is a number.** "Looks right" is not a score.

## Phase 0: Crawl, scope, fidelity ceiling

1. `npm run build` must pass on the untouched base.
2. `node scripts/extract/crawl.mjs <url> --max 25`. Show the user the pages and **ask which to clone**. Recommend the start page plus key templates, not every page. One page per distinct *template* beats many pages sharing a template.
3. **Flag the fidelity ceiling up front.** Name anything that can't be pixel-matched honestly, such as WebGL/canvas, heavy scroll choreography, third-party embeds or session-specific content.
4. `node scripts/manifest.mjs init <url>`, then `add-page --url <url> --route <r>` for each confirmed page.

## Phase 1: Recon

1. `node scripts/extract/page.mjs <start-url>`. For each other page, use `--no-site-files`.
2. Review the detected sections. Re-run with explicit `--selector/--name` pairs if detection merged or split wrongly, and use `--rename` if only the names are wrong.
3. **Interaction sweep** (browser MCP):
   - Scroll each page slowly top to bottom: header changes, reveal animations, auto-switching tabs, scroll-snap, smooth-scroll libraries (`tokens.json` flags Lenis/Locomotive).
   - Then click every tab, pill and accordion, and hover cards, buttons and links.
   - Use `css.json` → `interactiveStates` as the checklist. Drive the page with real wheel input where possible, because scripted `scrollTo` bypasses smooth-scroll libraries.
   - Write it to `docs/research/<host>/BEHAVIORS.md`.
4. **Shared chrome:** a header, nav or footer that repeats across pages becomes `SiteHeader`/`SiteFooter`. Mount them in `layout.tsx`.
5. **Topology** in `docs/research/<host>/PAGE_TOPOLOGY.md`: each section top to bottom with a name, selector, interaction model (static / click / scroll / hover / time / mixed) and layer notes. Register each one with `node scripts/manifest.mjs add-section --route <r> --name <n> --selector "<css>"`.
6. **Data model inventory** in `docs/research/<host>/DATA_MODEL.md`:
   - One row per section: section type id (camelCase, `section` prefix, e.g. `sectionHero`), purpose, and reused-on pages.
   - Repeated blocks (cards, logos, testimonials, nav links, stats) become **their own item types** in arrays. Don't model them as HTML or JSON blobs.
   - Sections that look different but carry the same props become **one section type** with a variant enum (e.g. `layout: "imageLeft" | "imageRight"`), not two types.
   - Global content (header nav, footer, SEO defaults) is singleton data (`navigation`, `footer`) read by `layout.tsx`.
   - Prefer plain strings. Inline emphasis becomes structured props, never HTML strings.

## Phase 2: Foundation (sequential, do it yourself)

1. **Fonts** in `src/app/fonts.ts`:
   - `next/font/local` with the reference's **own files** from `public/fonts/`.
   - One `src` entry per loaded face in `fonts.json` → `loaded`, with exact weight, style and unicode-range.
   - `adjustFontFallback: false`.
   - Copy any `size-adjust` / `*-override` descriptors via `declarations`.
   - Use `next/font/google` only if the reference itself loads from `fonts.gstatic.com`.
   - **No substitutions.** If a file can't be obtained, it's a Phase 0 fidelity-ceiling item, not a silent swap.
2. **`globals.css`** (it starts neutral):
   - The palette, radii and shadows go in `:root`, with `@theme inline` mappings.
   - Set the `--ref-*` parity values (html line-height, text-rendering, font-feature-settings) from `fonts.json` → `rendering`.
   - Breakpoints copied from the reference's media queries (`css.json`).
   - `@layer base` overrides wherever Preflight differs from the reference: inline images, button cursor, border colour, list styles.
   - Global keyframes, scroll-snap and smooth-scroll setup.
   - Then add `antialiased` / `color-scheme` / `themeColor` in `layout.tsx` only if the reference has them.
3. **Types:** add `XxxEntry` interfaces to `src/types/sections.ts` following the data model inventory, and add each to the `SectionEntry` union. Use `ImageAsset`/`LinkItem` from `src/types/content.ts`.
4. **Registry:** add each section type to `SectionRenderer.tsx`. Point it at a stub component first so the build stays green.
5. **Icons:** turn the deduplicated `inlineSvgs` from `assets.json` into named components in `src/components/icons.tsx`.
6. **SEO:** wire favicons and OG images from `public/seo/` into metadata.
7. `npm run build`, then build shared chrome first with the full spec → lint → build cycle.

The orchestrator **owns** `globals.css`, `layout.tsx`, `icons.tsx`, `src/types/sections.ts` and `SectionRenderer.tsx`. Builders never edit them. They report what they need added.

## Phase 3: Per-section loop (extract → spec → lint → dispatch → merge)

Work through `node scripts/manifest.mjs next` until nothing remains.

### 3a. Extract
- The default state is already on disk from Phase 1.
- The first time you enter a page, probe every section in one call: `node scripts/extract/probe.mjs --route <r>`. Add `--selector "<sel> h2"` etc. for key children.
- Run one `section.mjs --state` call per discovered behavior: `hover:".card"`, `scroll:600`, `click:".tab-2"` for **every** tab. A `:hover` rule in `interactiveStates` with no capture means extraction isn't done.

### 3b. Spec: scaffold first, judgment second
`node scripts/spec-scaffold.mjs --route <r> --section <name>` writes `docs/research/components/<route-slug>/<name>.spec.md`. Fill **only** the `<!-- AGENT: fill -->` blocks:

- `section_type:` in the frontmatter: the id from DATA_MODEL.md, or `none` for pure layout.
- `interaction_model:` in the frontmatter.
- `## States & Behaviors`: Trigger / State A / State B / Transition / implementation (CSS transition, IntersectionObserver, `animation-timeline` …).
- `## Per-State Content`: content for every tab or state, or "N/A — static".
- `## Props`: a table with one row per prop:

  | prop | TS type | req | notes | example (verbatim) |
  |---|---|---|---|---|
  | heading | string | yes | one line at pc | "Ship faster" |
  | body | string (multi-line) | no | | "…" |
  | image | ImageAsset | yes | ≥1440w | hero-bg.webp |
  | cards | FeatureCard[] | yes | 3–6 items | — |

  Below the table, name the props type (`HeroSectionEntry` in `src/types/sections.ts`) and the `src/data/` path that feeds it. **Styling values are never fields.**
- `## Notes`: component split, client-only leaves, gotchas.
- **The spec is ONE document per component**, covering both what it looks like and what it does (`docs/templates/component-spec.template.md`, with Props instead of Content Model). Generate the measured blocks with `node scripts/extract/state-shots.mjs`, then `node scripts/spec-visuals.mjs` (Visual Reference) and `node scripts/extract/a11y.mjs --write-specs` (accessibility facts). Then fill `## Purpose`, `## Accessibility` (`### Must do` WCAG 2.2 AA / `### Gaps` "copy for parity" or "fix" / `### Editors must`), `## Behaviour Rules`, `## Edge Cases`, `## Acceptance Criteria` (Gherkin) and `## Open Questions`.

### 3c. Lint gate
`node scripts/lint-spec.mjs <spec>`. If it fails, extract more. If it passes, dispatch (lint records `specd` in the manifest).

### Pre-dispatch checklist
- [ ] Every CSS value comes from the extraction JSON or a probe, not an estimate
- [ ] The interaction model is decided, and every state is captured with before/after values, trigger and transition
- [ ] All image layers are identified, and each one has a local path in `public/`
- [ ] Responsive values are measured for phone, iPad and PC
- [ ] Text is verbatim
- [ ] The Props table is complete and the entry type is added to the union and registry (by you)
- [ ] The spec is ≤150 lines. If it's longer, split it into sub-components plus a wrapper

### 3d. Dispatch builder (worktree)
Dispatch each builder as the **`section-builder` agent** (`.claude/agents/section-builder.md`; it carries the pixel rules), ideally with `isolation: "worktree"`. Every builder prompt contains, **inline** (never "go read the file"):
- the full spec contents
- screenshot paths for all 3 viewports
- the target file `src/components/sections/<Name>.tsx` and the entry type it receives as props
- the `src/data/` export to create or extend, with verbatim content in the exact entry shape
- the shared imports available: `cn()`, `icons.tsx`, `src/types/*`, `next/image`
- these rules:
  - Props only. No hardcoded copy, no fetching.
  - Server Component unless the spec needs state, and then extract just the interactive leaf into a `"use client"` file.
  - Tailwind only, with arbitrary values for off-scale numbers.
  - Don't edit orchestrator-owned files.
  - Handle optional fields without leaving empty wrappers.
- **the ground-truth rule:** "`docs/research/<host>/sections/<name>.json` and `responsive.json` are ground truth. If the spec contradicts them, follow the JSON and report the discrepancy." Builders resolve nodes with `node scripts/resolve-walk.mjs`.
- the finish rule: `npx tsc --noEmit` passes.

For a complex section (3+ distinct sub-components), give each sub-component its own builder, then one builder for the wrapper. **Don't wait for builders.** Extract the next section while they work.

### 3e. Merge
Merge the worktree, run `npm run typecheck && npm run lint`, fix anything that breaks, then run `node scripts/manifest.mjs set --route <r> --section <n> --stage merged`. Run one full `npm run build` checkpoint about halfway through each page.

## Phase 4: Page assembly
`src/app/<route>/page.tsx` calls `getPage(slug)` and renders `<Sections sections={page.sections} />`, plus `generateMetadata` from `page.seo`. Add the page entry to `src/data/pages.ts` with sections in topology order. Page-level behaviors (scroll-snap, smooth scroll, observers) go in a small client wrapper. Wire internal links to the cloned routes. `npm run build` must pass.

## Phase 5: Pixel-perfect QA loop

Serve a **production build**: `npm run build && npm run qa:serve` (in the background). After each fix batch, **stop the server, rebuild, then restart**. Use `--fresh-original` on the first QA run after any Playwright upgrade.

**The gate (per section and per page, at 390 / 768 / 1440):** `matchExNoise` ≥ **99.5%**, every band ≥ **98%**, height delta ≤ **1px**, width equal, and noise on the reference ≤ **1%**. `diff.mjs` applies it itself, prints PASS/FAIL with reasons, writes it to the manifest (`qa_passed` only when all three viewports pass), and exits 1 on any failure. The noise floor captures the reference twice and excludes pixels that differ between those two captures.

1. **Triage the whole page first:**
   `node scripts/diff.mjs --original <url> --clone http://127.0.0.1:3100<route> --route <r> --triage --viewport all`
   A passing viewport clears all of its sections. A failing one names the bands, and only the overlapping sections get diffed. A size or noise failure diffs every section.
2. **For each failing section, dispatch the `fidelity-fixer` agent** (`.claude/agents/fidelity-fixer.md`) with the route, section, selector, URLs and diff output. In order, it:
   1. runs `fonts-check.mjs`, then `text-diff.mjs`
   2. runs `compare.mjs`
   3. fixes the first diverging band, smallest owner first
   4. rebuilds, then re-diffs that section only

   It has **at most 3 attempts**, stops early after a non-improving attempt, keeps the best version, and otherwise returns a residual.
3. **Unstable reference (noise > 1%):** find the live widget in the diff image, then freeze it or add `--hide "<sel>"` on both sides, and report it. Never raise `--max-noise` to pass.
4. **Interactions:** `node scripts/interactions.mjs --url http://127.0.0.1:3100<route> --viewport all`. Inert controls fail. Also capture every hover, scrolled and tab state on both sides (`section.mjs --state`) and compare them.
5. **Font substitution is a defect, not a plateau.** If `fonts-check.mjs` shows a different rendered file, fix fonts before any pixel work.
6. **Content-flex check:** temporarily lengthen and shorten copy in `src/data/` by about ±40% and blank one optional field per section. Nothing may overflow, overlap or leave empty boxes. Revert afterwards and re-run the gate.

**Residual format** (one line per unresolved gap, in the completion report):
`<route> · <section> · <viewport> · <matchExNoise>% · cause (e.g. WebGL / third-party embed / unobtainable font file) · attempts n · evidence <diff png path>`

## Phase 6: Handoff

1. `docs/research/<host>/DATA_MODEL.md` finalised: every section type with its props, item types and which component renders it.
2. `src/data/*.ts` holds the content in the exact entry shapes. Whatever later feeds `src/lib/content` (a CMS, an API, JSON files) only has to produce these shapes.
3. **Snapshot baseline:** keep the final passing QA screenshots. If the data source ever changes, re-run `diff.mjs` clone-vs-snapshot with identical content. The target is **no regression**.
4. **Knowledge:** file what went wrong or what you learned in `docs/knowledge/` (mistakes, patterns, decisions).

## What NOT to do

- Don't build click tabs when the original is scroll-driven, or the reverse. Scroll first.
- Don't extract only the default state, and don't forget `::before`/`::after`.
- Don't miss layered images, and don't hand-build mockups of what is really video, Lottie or canvas.
- Don't approximate ("looks like `text-lg`"). Use exact values, with arbitrary Tailwind values when needed.
- Don't dispatch without a lint-passing spec, and don't point builders at docs instead of inlining the spec.
- Don't write "same as desktop" in Responsive.
- **Don't hardcode content in components**, and don't pass raw API/SDK shapes into components.
- Don't model repeated items as blobs, or style values as props.
- Don't port compiled markup as HTML blobs. They can't be edited as data.
- Don't QA against `next dev`, and don't rebuild under a running `next start`.
- Don't substitute fonts, re-encode images, rely on `text-lg`'s built-in line-height, or assume Tailwind's `md` matches the reference breakpoint.
- Don't lower thresholds, raise `--max-noise`, or extend `--hide` to make a section pass.
- Don't skip the `built`/`merged` manifest updates, because an untracked run can't resume.
- Don't declare done without QA scores, and never claim 100% unmeasured.

## Completion report

- Pages (routes), sections built, specs written (must match the section count), section types
- Assets downloaded, including failures
- Gate table per section × viewport: matchExNoise, strictMatch, worst band, height delta, PASS/FAIL (`node scripts/manifest.mjs status` plus the diff output). Include fonts-check, text-diff and interactions results.
- `npm run check` result
- Residuals in the format above, plus the fidelity-ceiling items from Phase 0
- Knowledge entries added in `docs/knowledge/`

---
*Adapted from [Mahanaicoach/ai-site-cloner](https://github.com/Mahanaicoach/ai-site-cloner) (MIT) and [mikulgohil/Morph](https://github.com/mikulgohil/Morph) (MIT), with ideas from JCodesMore/ai-website-cloner-template, ericshang98/Perfect-Web-Clone, Manish-Tamang/dittu and ogabrielalonso/website-cloner. See `docs/BEST_PRACTICES.md`.*
