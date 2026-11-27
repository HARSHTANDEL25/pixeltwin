# Best Practices & Learnings

This file collects what six open-source "AI website cloner" repos taught us, filtered for a **pixel-perfect, data-driven cloner**. The working rules are in `AGENTS.md`, and the step-by-step pipelines are in `.claude/skills/clone/SKILL.md` (entry point), `clone-page/SKILL.md` and `clone-component/SKILL.md`. This file explains *why* they are the way they are.

Companion docs: **`docs/PIXEL_PERFECT.md`** (the gate and rendering traps) and **`docs/knowledge/`** (lessons from real clones).

Reviewed November 2026: `mikulgohil/Morph`, `Mahanaicoach/ai-site-cloner`, `JCodesMore/ai-website-cloner-template`, `ericshang98/Perfect-Web-Clone`, `Manish-Tamang/dittu`, `ogabrielalonso/website-cloner`.

---

## 1. What each repo contributes

| Repo | Licence | Approach | What we took |
|---|---|---|---|
| **Morph** | MIT | CLI and agent pipeline: recon → foundation → spec + parallel worktree builders → assembly → visual QA | The guiding principles (completeness over speed, small tasks, the interaction model first, every state), the spec template idea, the "What NOT to do" list, the `AGENTS.md`-as-single-source pattern, the oklch/Tailwind v4 token approach, and Server/Client classification rules |
| **ai-site-cloner** (Mahanaicoach) | MIT | Scripted Playwright extraction, lint-gated specs, worktree builders, and a scored pixel-diff (≥95% at 3 viewports) | **Our base.** All of `scripts/` (copied, see `scripts/LICENSE-ai-site-cloner`), "content in `src/data`, components take props", the JSON-is-ground-truth rule, the manifest for resumable runs, triage QA, and `compare.mjs` property diffs |
| **ai-website-cloner-template** (JCodesMore) | MIT | A deliberately slim 61-line skill: map → observe → build → compare/repair → deliver | "Each observation is one sample of a rule": test wider and narrower than the design, and drive with real wheel/touch input (scripted scroll bypasses Lenis). A CDN `.png` may actually be AVIF. Name remaining differences precisely |
| **Perfect-Web-Clone** | MIT | Measured capture → section plan → clean React → gated repair, with a run ledger | Gate ordering (structure and interactions before pixels, and a visual score never overrides a broken interaction), a repair budget (stop after 2 non-improving attempts), a residual format, an up-front fidelity ceiling, and a cleanliness gate (no `<style>` dumps or inline CSS) |
| **dittu** | MIT | Deterministic capture → transform → verify, ≥95% at 1440 and 390 | Union-size diffing (a height mismatch counts as a diff), freezing timers and animation for stable captures, **repeated-block detection → typed props and data arrays** (the basis of our data-model inventory), and "fix the first diverging band, later bands are consequences" |
| **website-cloner** (ogabrielalonso) | **PolyForm Noncommercial**, ideas only, no code copied | Port compiled CSS and markup, then a pixel gate, then tokenize and componentize | Noise-floor diffing (capture the original twice and subtract animation noise), exit codes (0 pass / 1 regression / 3 infra error), a text-content fidelity gate, and "editing mode" (diff against your own snapshot after refactors, which became our data-swap regression gate). We rejected markup-port because HTML blobs can't be edited as data |

> **Licence note:** don't copy code or skill text from `ogabrielalonso/website-cloner` into client or commercial work. Its ideas are re-implemented here in our own words.

---

## 2. Practices that recur across repos (ranked)

1. **Measure, never guess.** Use computed styles, real font files and exact token values. Scripts do the measuring and the LLM does the judging. "Looks like `text-lg`" is how clones drift.
2. **An objective multi-viewport pixel gate, run as a loop.** Use a threshold, a repair budget (3 tries) and honestly reported residuals. The repos use 95%. We gate at **≥99.5% excluding noise, every band ≥98% and height within 1px** at 390/768/1440, because 95% still allows about 65k wrong pixels at 1440×900. See `docs/PIXEL_PERFECT.md`.
3. **Stable capture.** Wait for `document.fonts.ready`, scroll the page so lazy images and reveal animations settle, freeze timers and video when needed, and QA against a **production build** (`next start`).
4. **The spec file is the contract.** Write one per section, lint it before building, paste it *inline* into the builder prompt, and keep it ≤150 lines (if it's longer, split the section).
5. **Foundation first, then parallel.** Fonts, tokens, types, icons and shared header/footer come first. The orchestrator owns shared files, so builders never touch `globals.css` or `icons.tsx`.
6. **The interaction model before code.** Scroll first, then click, then hover. Capture every state, including scrolled header, each tab, hover and `::before`/`::after`.
7. **Real content and every asset layer.** Copy is verbatim. A "hero image" is often background + overlay + foreground. Check for video, Lottie or canvas before hand-building anything.
8. **Resumable state.** A manifest (`docs/research/manifest.json`) records each section's stage: discovered → extracted → specd → built → merged → qa_passed.
9. **Token economy.** Compact JSON walks, 640px review screenshots, and whole-page triage diffs before per-section diffs.
10. **Cheap checks per merge, expensive checks at checkpoints.** Run `tsc --noEmit` and lint after every merge, and `next build` at milestones.

## 3. Failure modes the repos warn about

| Failure | Prevention |
|---|---|
| Building click tabs for a scroll-driven section, which forces a rewrite | Scroll before clicking, and record `interaction_model` in the spec |
| Extracting only the default state | `section.mjs --state` for every hover, scroll and tab state, checked against `css.json` `interactiveStates` |
| Missing overlay or layered images | Check `assets.json` `siblingImgs` and z-index |
| Hand-coded HTML mockups of what is really video, Lottie or canvas | Inspect the DOM first |
| "Same as desktop" in responsive notes | The linter demands measured values for phone, iPad and PC. Root font-size usually steps at breakpoints |
| Pointing a builder at docs instead of inlining the spec | Inline the spec, always |
| One builder handling two sections | One section (or sub-component) per builder |
| Font-load races causing ~5% false diffs | Wait for `fonts.ready`. **We don't accept font substitutions**: use the reference's own files, and `fonts-check.mjs` proves which file rendered |
| Running `next build` under a running `next start`, so the page renders unstyled | Stop, build, restart |
| JSX whitespace collapse, or wrapper `<div>`s that shift layout | Keep `{" "}` and add no extra wrappers |
| Controls that look right but do nothing | Test behaviours by hand, since a pixel score can't see motion |
| Claiming "100%" without measuring | Only report scores you measured |

---

## 4. Data-driven clones (our additions)

The cloner repos optimise for *visual* fidelity. A clone you can keep using also needs *content* fidelity: the page has to keep looking right when the copy, images or lists change. Rules:

### Architecture
- **Component rebuild, never markup port.** Every visible string, image and list is a prop.
- **One data layer** (`src/lib/content`). Pages import only from here. It reads `src/data/*.ts`. If an API or CMS ever feeds the clone, only this layer changes: it **maps responses into the same plain types**, and components never see raw SDK shapes.
- **Typed entries.** `XxxEntry { id; type: "sectionXxx"; ...props }` in `src/types/sections.ts`, with the props named in the spec's `## Props` table.
- **A section registry with a discriminated union** (`SectionRenderer.tsx`). A page holds `sections: SectionEntry[]`, rendered in order. TypeScript forces every section type to have a component. Unknown types render `null` in production.
- **`src/data` holds verbatim content** in the exact entry shapes.

### Data modelling
- **Repeated blocks become their own item types** (cards, logos, testimonials, links), in arrays. This is dittu's repeat detection.
- **Same props with a different look means one type plus a variant enum** (`layout`, `theme`), not two types.
- **Style values are never props.** Spacing, colours and font sizes stay in Tailwind. The only exceptions are explicit enums.
- **Plain strings over markup.** HTML strings are harder to pixel-match and can't be edited safely. Inline emphasis becomes structured props.
- **Global content is singleton data** (navigation, footer, SEO defaults) read by `layout.tsx`.

### Designing for variable content
- No fixed heights on text containers, and no layouts that rely on an exact line count.
- Optional fields render nothing, never an empty box.
- **Content-flex check** (QA Phase 5): change copy length by ±40% and blank optional fields. Nothing may overflow or overlap. (This extends ai-site-cloner's "±20% copy length" rule from `/restyle`.)
- Images go through `next/image` with width and height from the asset and alt text from the data.

### The data-swap regression gate (from ogabrielalonso's "editing mode")
If the data source ever changes (an API, a CMS, generated JSON), diff the new render against the final QA screenshots with identical content. **The expected diff is zero.** Any difference is a mapping or whitespace bug in the data layer, not a component bug. Pair this with `text-diff.mjs`.

---

## 5. Design-token conventions (from Morph and ai-site-cloner)

- Tailwind v4 is CSS-first. Tokens go in `src/app/globals.css` under `:root` and are exposed via `@theme inline` (`--color-*`, `--font-*`, `--radius-*`).
- Prefer **oklch** for extracted colours, because it is Tailwind v4 native and perceptually uniform.
- Snap spacing to the 4px scale **only when the measured value is on it**. Otherwise use arbitrary values (`py-[72px]`).
- Fonts go through `next/font` (google or local) as CSS variables, so there's no layout shift and they are self-hosted.

## 6. Server vs Client components (Morph's classification)

| Element | Kind | Why |
|---|---|---|
| Static sections, footer, plain nav | Server | No interactivity |
| Forms | Client | Validation and state |
| Modals and dialogs | Client | Focus trap and portal |
| Carousels and sliders | Client | Swipe and autoplay |
| Tabs, accordions, dropdowns | Client | Active state and outside-click handling |
| Scroll-driven effects | Client (small wrapper) | IntersectionObserver and scroll listeners |

Keep the section (the data boundary) a Server Component and push `"use client"` down to the smallest interactive leaf. Pass serialisable props only.

Accessible patterns to follow (Morph's pattern library is based on WAI-ARIA APG): native `<dialog>` with focus return, tabs with arrow/Home/End keys and `tablist`/`tab`/`tabpanel` roles, carousels with pause-on-hover and `aria-roledescription`, and visible focus rings.

## 7. Manual inspection checklist (when scripts can't reach a page)

Adapted from Morph's `INSPECTION_GUIDE.md`. Use it for auth-gated or blocked pages.

- **Visual:** desktop, tablet and mobile screenshots, plus hover, open-menu, modal, empty and error states
- **Tokens:** colours (bg/text/muted/accent/border/states), type scale (family, size, weight, line-height, letter-spacing), spacing scale, radii, shadows, breakpoints
- **Components:** name, structure, variants, states, responsive behaviour, interactions, animations
- **Layout:** grid/flex, columns per breakpoint, content max-width, sticky elements, z-index layers
- **Stack:** framework hints (`__NEXT_DATA__`, `__NUXT__`), CSS approach, animation library (GSAP, Framer Motion, Lottie, Lenis), image CDN and formats

## 8. Agent-orchestration learnings

- **Model tiers:** ogabrielalonso measured a stronger model as orchestrator as *cheaper overall* ($24 vs $46), because better specs mean fewer repair loops. Use the strongest model to orchestrate and write specs, and cheaper ones for mechanical builds.
- **Parallelism cap:** about 8 concurrent builders, dispatched in dependency order (sub-components before wrappers, shared chrome before page sections).
- **Not every repo agrees:** Perfect-Web-Clone deliberately uses *one* agent for the whole page to avoid integration drift. For a small POC page (≤8 sections), building sequentially yourself from lint-passing specs is fine. Every gate still applies.
- **Single source of agent instructions:** `AGENTS.md` (read natively by Codex and others), with `CLAUDE.md` importing it via `@AGENTS.md`.
