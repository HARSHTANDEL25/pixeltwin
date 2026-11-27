---
name: clone-component
description: Clone ONE pixel-perfect, data-driven frontend component from a section of a reference page, end to end. Runs scripted extraction → spec with props contract → lint → build (section-builder agent) → register in the data layer → measured QA gate (fonts, text/line counts, ≥99.5% pixel match at 390/768/1440, interactions) → fix loop. Use whenever the user wants to build, rebuild, recreate or clone a single component or section (hero, header, footer, pricing table, card grid …) instead of a whole site.
argument-hint: "<page-url> <css-selector> <ComponentName> [extra instructions]"
user-invocable: true
---

# Clone Component

Clone **$ARGUMENTS** as one pixel-perfect section component.

Parse the arguments as follows:
- **page-url**: the reference page.
- **selector**: CSS selector of the section root on that page.
- **ComponentName**: PascalCase. Derive `name` (kebab-case, e.g. `hero-section`) and `sectionType` (camelCase with a `section` prefix, e.g. `sectionHero`) from it.

If the selector is missing, open the page with browser MCP, list the top-level sections (tag, classes, heading text, height), and ask the user which one to build. Don't guess.

**The bar:** the component isn't done until the gate in `docs/PIXEL_PERFECT.md` §1 passes. Read `AGENTS.md` rules once at the start if they aren't in context.

> **Windows/Git Bash:** prefix script commands with `MSYS_NO_PATHCONV=1`, or `--route /` gets rewritten to a Git install path. The PowerShell tool has no such issue.

Throughout: `<host>` = the page's hostname, `<route>` = the page's path (`/` for home), `<slug>` = `home` for `/`, otherwise the route without slashes.

---

## Step 0: Preconditions (once per reference site)

1. Run `npm run build`. It must pass before you start.
2. Initialise or extend the manifest so the QA tooling knows the section:
   ```bash
   node scripts/manifest.mjs status || node scripts/manifest.mjs init <page-url>
   node scripts/manifest.mjs add-page --url <page-url> --route <route>        # skip if listed
   node scripts/manifest.mjs add-section --route <route> --name <name> --selector "<selector>"
   ```
3. **Foundation check.** If `docs/research/<host>/fonts.json` doesn't exist, or `src/app/fonts.ts` still holds the Geist placeholders, the site foundation isn't done yet. Do it first, because every component depends on it:
   1. Run `node scripts/extract/page.mjs <page-url> --selector "<selector>" --name <name>`. This writes the site files too: `tokens.json`, `css.json`, `fonts.json`, `assets.json`.
   2. Follow `/clone-page` **Phase 2, steps 1, 2, 5 and 6** (`.claude/skills/clone-page/SKILL.md`):
      - fonts in `src/app/fonts.ts`
      - `globals.css` tokens, `--ref-*` values, the reference breakpoints and Preflight overrides
      - icons
      - SEO assets
   3. Run `npm run build`.

   If the foundation already exists, extract with `--no-site-files` in Step 1.

## Step 1: Extract (measure, never eyeball)

```bash
node scripts/extract/page.mjs <page-url> --selector "<selector>" --name <name> [--no-site-files] [--hide "<cookie-banner-sel>"] [--accept-cookies]
node scripts/extract/probe.mjs <page-url> --selector "<selector>" --selector "<selector> h1, <selector> h2" --selector "<selector> p" --selector "<selector> a, <selector> button"
```

- Outputs:
  - `docs/research/<host>/sections/<name>.json`: the computed-style walk with 2-decimal geometry
  - `responsive.json`: including `rootFontSize` per viewport
  - screenshots at phone, iPad and PC under `docs/design-references/<host>/`
  - assets downloaded to `public/`
- Paste the probe tables into the spec's Responsive section.
- Open `<name>-pc-review.png`, `-ipad-review.png` and `-phone-review.png` to understand the component visually.
- Check `assets.json` for every image layer (`siblingImgs`, z-index, `pictureSources`). Check for `<video>`, Lottie or canvas before planning any markup.

## Step 2: Behaviour (scroll first, then click, then hover)

1. With browser MCP, scroll slowly through the section *without clicking*, and note anything that changes on its own (sticky, reveal, auto-advance). Only then click and hover everything.
2. Use `docs/research/<host>/css.json` → `interactiveStates` as the checklist.
3. Capture every state:
   ```bash
   node scripts/extract/section.mjs <page-url> --selector "<selector>" --name <name>-hover --state hover:"<child-sel>"
   node scripts/extract/section.mjs <page-url> --selector "<selector>" --name <name>-scrolled --state scroll:600
   node scripts/extract/section.mjs <page-url> --selector "<selector>" --name <name>-tab2 --state click:"<tab-2-sel>"
   ```
4. Decide the **interaction model**: static, click-driven, scroll-driven, hover-driven, time-driven or mixed.
5. Read the exact timings (`transitionDuration`, `transitionTimingFunction`, WAAPI `getAnimations()`). See `.claude/skills/clone-page/references/framer-and-motion.md`.

## Step 3: Spec + props (the contract)

```bash
node scripts/spec-scaffold.mjs --route <route> --section <name> --host <host>
```

Fill **only** the `<!-- AGENT: fill -->` blocks in `docs/research/components/<slug>/<name>.spec.md`:

- `section_type: <sectionType>` (or `none` for pure layout/chrome)
- `interaction_model:` (from Step 2)
- `## States & Behaviors`: per behaviour, the trigger, state A → state B with exact values, the transition (duration, easing, delay) and the implementation approach
- `## Per-State Content`: the content of every tab or state, or "N/A — static"
- `## Props`: one row per prop:

  | prop | TS type | req | notes | example (verbatim) |
  |---|---|---|---|---|

  Rules:
  - Repeated items (cards, logos, links) become their own item type in an array (`cards: FeatureCard[]`).
  - Images are `ImageAsset`, links are `LinkItem` (`src/types/content.ts`).
  - Styling values are **never** props, except an explicit enum such as `variant` or `theme`.
  - Name the entry type (`<ComponentName>Entry`) and the `src/data` export.
- `## Notes`: component split, client-only leaves, gotchas (font substitution risk, layered images, breakpoint edges)

The spec is ONE document covering both what the component looks like and what it does (layout: `docs/templates/component-spec.template.md`; Props instead of Content Model). Generate the measured blocks first:

```bash
node scripts/extract/state-shots.mjs --only <name>        # screenshots of every state + carousel slide
node scripts/spec-visuals.mjs docs/research/components/<slug>/<name>.spec.md   # ## Visual Reference
node scripts/extract/a11y.mjs --only <name> --write-specs  # measured accessibility facts
```

Then fill the remaining judgment blocks:
- `## Purpose`: 2–3 sentences: what it does, for whom, why.
- `## Accessibility`: below the measured block, add `### Must do` (WCAG 2.2 AA table, following the WAI-ARIA APG pattern for carousels, tabs, menus and accordions), `### Gaps` (reference defects, each "copy for parity" or "fix"; a fix that changes pixels also goes to Open Questions) and `### Editors must`.
- `## Behaviour Rules` (FR-001… MUST/SHOULD), `## Edge Cases`, `## Acceptance Criteria` (Gherkin in a ```gherkin fence, @auto / @manual), `## Open Questions` (or "None").

Then lint:

```bash
node scripts/lint-spec.mjs docs/research/components/<slug>/<name>.spec.md
```

- If it fails, extract more and fix the spec, then re-lint.
- If the spec body is over 150 lines, split it: one spec per sub-component, plus a wrapper spec.

## Step 4: Wire the data layer (orchestrator-owned; do this yourself, not the builder)

1. `src/types/sections.ts`: add `export interface <ComponentName>Entry extends SectionBase<"<sectionType>"> { … }`. Field names must equal the Props table. Use `ImageAsset`/`LinkItem`, and make optional fields `?:`. Add it to the `SectionEntry` union.
2. `src/components/sections/SectionRenderer.tsx`: register `<sectionType>: <ComponentName>`. Point it at a one-line stub component first so the build stays green.
3. `src/data/pages.ts`: add the entry with **verbatim** content (non-breaking spaces, smart quotes and soft hyphens kept byte-for-byte) to the page whose `slug` matches the route, in the reference's section order. Create the page entry if needed, plus `src/app/<route>/page.tsx` that mirrors `src/app/page.tsx`.
4. Add anything the component needs to shared files now: tokens in `globals.css`, icons in `icons.tsx`, font weights in `fonts.ts`.
5. Run `npx tsc --noEmit`.

## Step 5: Build (section-builder agent)

Dispatch the **`section-builder`** agent with the Agent tool (`subagent_type: "section-builder"`). Its prompt contains, **inline**:

- the full spec file contents (never "go read the spec")
- the screenshot paths for all 3 viewports
- the target file `src/components/sections/<ComponentName>.tsx`, the props type `<ComponentName>Entry`, and the `src/data` entry id
- the root hook: put `data-section="<name>"` on the component's root element (layout-neutral; QA uses it as the clone selector)
- the ground-truth rule: "`docs/research/<host>/sections/<name>.json` and `responsive.json` are ground truth. If the spec contradicts them, follow the JSON and report the discrepancy."
- the shared imports available: `cn()`, `icons.tsx`, `next/image`, the font tokens

For a complex component (3+ distinct sub-components), dispatch one builder per sub-component first, then one for the wrapper. When builders finish, apply any shared additions they request and fix the spec for any discrepancies they report.

*(If subagents aren't available, build it yourself following every rule in `.claude/agents/section-builder.md`.)*

Then run `npm run check`. It must pass (lint, component lint, typecheck, build).

`node scripts/manifest.mjs set --route <route> --section <name> --stage merged`

## Step 6: Measured QA gate

Serve a production build in the background: `npm run build && npm run qa:serve`. **Stop the server, rebuild, then restart after every fix**, and never QA against `next dev`.

Set `CLONE=http://127.0.0.1:3100<route>`. Run the checks in this order, because an upstream failure makes downstream scores meaningless:

```bash
node scripts/fonts-check.mjs --original <page-url> --clone $CLONE --selector "<selector>" --clone-selector "[data-section=<name>]" --viewport all
node scripts/text-diff.mjs   --original <page-url> --clone $CLONE --selector "<selector>" --clone-selector "[data-section=<name>]" --viewport all
node scripts/diff.mjs        --original <page-url> --clone $CLONE --selector "<selector>" --clone-selector "[data-section=<name>]" --name <name> --viewport all
node scripts/interactions.mjs --url $CLONE --viewport all          # if the component has controls
```

Also capture each state from Step 2 on the clone and compare it against the reference capture: same trigger, then a pixel diff.

- **All pass** (fonts identical, text and line counts identical; `diff.mjs` PASS at pc, iPad and phone with ≥99.5% excluding noise, every band ≥98%, height within 1px; no inert controls):
  - run `node scripts/manifest.mjs set --route <route> --section <name> --stage qa_passed`
  - go to Step 7.
- **Anything fails:** dispatch the **`fidelity-fixer`** agent with the route, name, selectors, URLs and the failing output. It has a 3-attempt budget, works first band first, and fixes the smallest owner first. Re-run the full gate afterwards.
- **Noise > 1%** (unstable reference): find the live widget in the diff image, freeze it or add `--hide` on both sides, and report it.
- **Never** lower thresholds, raise `--max-noise`, or extend `--hide` to make it pass.

## Step 7: Content-flex check + report

1. **Content flex:** temporarily lengthen and shorten the copy in `src/data` by about 40%, and blank each optional field. Rebuild, and check by eye at 390, 768 and 1440 (`-review.png` screenshots via `scripts/extract/screenshot.mjs $CLONE --selector "[data-section=<name>]" --name <name>-flex`). There must be no overflow, overlap or empty boxes. **Revert**, then re-run the Step 6 gate once.
2. **Report:**
   - files created and changed
   - the section type and its props (from the Props table)
   - a gate table: viewport × (matchExNoise, strictMatch, worst band, height delta, PASS/FAIL), plus the fonts-check, text-diff and interactions results
   - anything hidden with `--hide`
   - residuals in the form `<route> · <name> · <vp> · <score>% · cause · attempts n · evidence <png>`

## Don't

- Build from a screenshot or from memory. Numbers come from the scripts.
- Hardcode copy, alt text or URLs in the component (`lint-components.mjs` will fail).
- Substitute fonts, re-encode images, use bare `text-lg` (it carries its own line-height), or assume Tailwind's `md` matches the reference breakpoint.
- Add wrapper divs, or let JSX swallow spaces between inline elements.
- Declare it done without the measured gate.
