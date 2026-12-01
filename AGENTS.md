# PixelTwin — Agent Instructions

Single source of truth for every AI coding agent working in this repo (Claude Code reads it via `CLAUDE.md`).

## What this is

A tool that clones a reference web page, or one component of it, into a clean Next.js codebase, **pixel-perfect**. Give it a URL for a full page, or a URL plus a CSS selector for one component. Every section is built as a **props-only component fed by a typed data layer**, so copy, images and lists live in `src/data/`, never in components.

**The bar is pixel-perfect: no UI compromise.** A section is done only when the measured gate in `docs/PIXEL_PERFECT.md` passes.

One repo clones one site. For another site, start a fresh copy of this repo.

Background and reasoning:
- `docs/PIXEL_PERFECT.md` covers the gate, capture determinism, fonts, Tailwind traps and the per-component checklist.
- `docs/BEST_PRACTICES.md` summarises what we learned from six open-source cloner repos.
- `docs/knowledge/` holds lessons from real clones: mistakes, learnings, patterns, decisions.
- `docs/ARCHITECTURE.md` shows the pipeline and who owns what.

## Tech stack

- **Next.js 15.5** App Router, React 19, TypeScript strict
- **Tailwind CSS v4** (CSS-first config in `src/app/globals.css`, `@theme` tokens, no `tailwind.config.js`)
- `cn()` helper in `src/lib/utils.ts` (clsx + tailwind-merge)
- **Playwright 1.65.1 + pixelmatch 7.2.0** (devDependencies, **pinned exactly**, because upgrades change scores) power the extraction and QA scripts in `scripts/`

## Commands

- `npm run clone -- <url>` measures a full page. `npm run clone -- <url> --selector "<css>" --name <kebab>` measures one component. Both create or extend the manifest, extract, and scaffold specs.
- `npm run dev` / `npm run build` / `npm start`
- `npm run lint` / `npm run typecheck`
- `npm run check` runs lint, the component lint (`scripts/lint-components.mjs`), typecheck and build. **It must pass before you call any task done.**
- QA (against `npm run build && npm run qa:serve`):
  - `qa:diff`: the pixel gate
  - `qa:text`: text and line counts
  - `qa:fonts`: which font files actually rendered
  - `qa:interactions`: no inert controls
  - `qa:sections`: pixels, text and fonts for every manifest section of a route (`--checks diff,text,fonts,sweep` adds the width sweep)
  - `qa:sweep`: layout parity at every width from 320 to 1920px plus breakpoint edges, with failing ranges bisected to 1px (`docs/PIXEL_PERFECT.md` §1)
- `npm run scorecard -- --original <url> [--clone <url>]` runs Lighthouse on both (mobile + desktop, median of 3) and writes a side-by-side JSON + HTML report to `docs/research/scorecard/`. It is a client-facing comparison, not part of the gate.
- `node scripts/poc.mjs <cmd>` drives `/poc` (pilot section → approval gate → full page → scorecard → report; state in the manifest under `poc`). `node scripts/vercel-deploy.mjs preview|check|publish|private` is the private-by-default Vercel deploy it uses.
- `npm run setup` installs Playwright Chromium once. The scripts also auto-install it on first run.
- `npm run lint:specs` lints every component spec. `npm run clone:status` shows the pipeline manifest.

## Architecture rules (non-negotiable)

1. **Content never lives in components.** Components take typed props and render markup. Copy, image URLs, links and lists come from the data layer.
2. **One data layer.** Pages import content only from `src/lib/content`, which reads `src/data/*.ts`. If an API or CMS ever feeds the clone, only that layer changes.
3. **Typed entries.** Each section has an `XxxEntry` interface in `src/types/sections.ts` extending `SectionBase<"sectionXxx">` (`id` plus a `type` discriminator). Prop names equal the spec's `## Props` table. Shared primitives (`ImageAsset`, `LinkItem`, `SeoFields`) live in `src/types/content.ts`.
4. **Components never receive raw API or SDK objects.** Mapping happens in the data layer only.
5. **Register sections in one place.** `src/components/sections/SectionRenderer.tsx` maps section type to component. When you add a section, add it to the `SectionEntry` union *and* the registry. TypeScript enforces both. The starter's `sectionPlaceholder` is replaced by the first real section.
6. **Unknown section types render nothing in production.** A dev warning is fine, a crash is not.
7. **Server Components by default.** Add `"use client"` only to the leaf that needs state, effects or event handlers (carousel, tabs, menu toggle). Keep the section a Server Component and pass props down.
8. **Layout and style are not content.** Spacing, colours and breakpoints stay in Tailwind or tokens. At most, an explicit enum prop like `theme: "light" | "dark"` or `alignment`. Raw CSS values never are.
9. **Design for variable content.** No fixed heights on text containers. Test ±20–50% copy length, and handle optional props (no empty wrappers).
10. **Assets go through `next/image`** with explicit `width`/`height` from the asset and a `sizes` value that picks the same candidate as the reference.
    - Images are `unoptimized` (next.config.ts), so the reference bytes render.
    - Never use `placeholder="blur"` on scored images.
    - Alt text comes from data (`alt: ""` only when decorative).
11. **Fonts are the reference's own files** via `next/font/local` in `src/app/fonts.ts`, with every loaded weight and style (`fonts.json`) and `adjustFontFallback: false`. Use Google fonts only if the reference loads from `fonts.gstatic.com`.
12. **Clones are noindex.** `layout.tsx` sets robots noindex and `next.config.ts` sends `X-Robots-Tag`. Keep both.

## File layout

```
src/
  app/                    routes; page.tsx = getPage() → <Sections/>
  components/
    sections/             one file per section component + SectionRenderer (registry)
    ui/                   small shared client leaves (ActivateOnMount, RevealOnView …)
    icons.tsx             extracted SVGs as named components (orchestrator-owned, created at foundation)
  data/                   content in the exact entry shapes, verbatim from the reference
  lib/content/            data layer: getPage(), getAllPageSlugs() …
  lib/text.tsx            renderNowrap(): explicit no-wrap markers in copy
  lib/utils.ts            cn()
  types/                  content.ts (primitives), sections.ts (entries + union)
scripts/                  clone.mjs (entry point) + extraction and QA CLIs (Playwright)
.claude/
  skills/                 clone (entry point), clone-page, clone-component, qa-component
  agents/                 section-builder, fidelity-fixer
docs/
  PIXEL_PERFECT.md        the gate, capture determinism, rendering traps, checklist
  BEST_PRACTICES.md       learnings from the reference cloner repos
  ARCHITECTURE.md         pipeline + ownership diagrams
  knowledge/              lessons from real clones, added to after every clone
  research/               extraction artifacts, specs, manifest. Machine-written, don't hand-edit except specs
  design-references/      screenshots
public/images|videos|fonts|seo
```

## Code style

- TypeScript strict, no `any`. Named exports, PascalCase components, camelCase utils, 2-space indent
- Tailwind utilities only. No inline `style={}` and no `<style>` tags, except for dynamic values that cannot be classes. `lint-components.mjs` enforces this.
- Use arbitrary values (`text-[17px]`, `py-[72px]`, `w-[333.33px]`) when the extracted value is off Tailwind's scale. Never round to the nearest utility.
- **Every text element sets font-size AND line-height** (`text-[17px]/[24px]`). `text-lg` etc. carry their own line-height, and arbitrary sizes inherit 1.5.
- **Breakpoints copy the reference's media queries, all in px.** Tailwind `md` = 768px is exactly the QA iPad width, so a reference using 769px needs `min-[769px]:`. QA viewports: phone 390, iPad 768, PC 1440.
- Copy exact transition timing: `duration-[450ms] ease-[cubic-bezier(…)]`. Tailwind's default 150ms never matches.
- No extra wrapper divs, and keep `{" "}` between inline elements. DOM structure is layout.
- Interactive controls carry `data-qa-interaction="<id>"`, and the surface they change carries `data-qa-controlled="<id>"`.
- Every section root carries `data-section="<name>"`. QA pairs it with the reference selector.
- Semantic HTML (`header`/`nav`/`main`/`section`/`footer`, one `h1` per page), visible focus states, real `<button>`/`<a>` elements

## Cloning workflow rules (summary — full procedures in `.claude/skills/`)

- **Entry point:** `/clone <url>` for a full page, `/clone <url> "<selector>" [Name]` for one component. It routes to `clone-page` or `clone-component`. For a client POC use `/poc <url>`: one pilot section first, then an approval gate before the full page.
- **POC deploys are private.** Never deploy a clone with `--prod`; only `/poc publish` (an explicit user request) makes it public. Never commit `.vercel/` or `.env.local`.
- **Measure, never guess.** Every number comes from `scripts/` (computed styles, probes, pixel diffs), not from eyeballing a screenshot.
- **The extraction JSON is ground truth.** Specs summarise it. If they disagree, the JSON wins.
- **No spec, no build.** Every section gets `docs/research/components/<route>/<name>.spec.md`, including a `## Props` table. It must pass `node scripts/lint-spec.mjs` before anyone builds it.
- **Foundation first, sequentially:** fonts, tokens, types, icons, then shared header and footer. After that, sections can be built in parallel.
- **The orchestrator owns shared files:** `globals.css`, `layout.tsx`, `fonts.ts`, `icons.tsx`, `src/types/sections.ts` (the union) and `SectionRenderer.tsx`. Builders don't edit them. They report what they need added.
- **Builders get the spec inline** in their prompt, never "go read X". One section (or sub-component) per builder. A spec body over 150 lines means the section must be split.
- **Settle the interaction model first.** Scroll before you click, and capture every state (hover, scrolled, each tab, `::before`/`::after`).
- **Done means measured.** A section passes when, at 390, 768 and 1440 against `next start`:
  - `diff.mjs` reports match ≥99.5% excluding noise
  - every band is ≥98%
  - height is within 1px and width is equal
  - `fonts-check.mjs`, `text-diff.mjs` and `interactions.mjs` pass

  Never loosen thresholds or add `--hide` to pass. Report residuals instead, and never claim parity you haven't measured.
- **Run QA sequentially** (`--concurrency 1`) when results look flaky: parallel captures produced false failures before.
- **After every clone**, file lessons in `docs/knowledge/` (one mistake or decision per file).
- Agents: `.claude/agents/section-builder.md` builds one section, and `.claude/agents/fidelity-fixer.md` repairs one failing section (3-attempt budget).
- If you work in parallel with worktrees, each builder works on its own branch. Merge, then run `npm run typecheck && npm run lint` after each merge, and a full `npm run build` at checkpoints.

## Ethics

Only clone sites you own or have permission to reproduce (migration, a POC against a client's own site, learning). Logos, brand assets and copy belong to their owners. Clones stay noindex. Never use this for phishing or impersonation.
