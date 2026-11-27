---
name: clone
description: The one entry point for cloning. Give it a URL to clone the full page, or a URL plus a CSS selector (and optional ComponentName) to clone one component. Routes to the clone-page or clone-component pipeline (scripted extraction → lint-gated spec → section-builder agents → measured pixel-perfect QA gate at 390/768/1440 → fix loop). Use whenever the user wants to clone, copy, replicate, rebuild or reverse-engineer a website, page, section or component.
argument-hint: "<url> [\"<css-selector>\" [ComponentName]] [extra instructions]"
user-invocable: true
---

# Clone

Clone **$ARGUMENTS** pixel-perfectly into this Next.js codebase.

## 1. Decide the mode

Parse the arguments:

| you got | mode | follow |
|---|---|---|
| `<url>` only | **full page** | `.claude/skills/clone-page/SKILL.md` |
| `<url> "<selector>"` (with or without a name) | **component** | `.claude/skills/clone-component/SKILL.md` |
| `<url>` plus words like "just the hero", "only the footer" | **component**, selector unknown | open the page with browser MCP, list its top-level sections (tag, classes, heading, height) and ask which one. Don't guess |

- No ComponentName? Derive one from the section (its heading, landmark or class, e.g. `HeroBanner`) and say which you picked.
- Several URLs? Full-page mode for each one, one manifest (same host only: one repo clones one site).
- A different host than `docs/research/manifest.json` → `site`? Stop and tell the user to start a fresh copy of this repo for that site.

## 2. Always first

1. `node scripts/manifest.mjs resume`. If this URL is already in the manifest, resume from the stage it shows instead of starting over.
2. Skim `docs/knowledge/mistakes/` and `docs/knowledge/patterns/` (titles at least). They're lessons from earlier clones.
3. `npm run build` must pass on the untouched base.

## 3. Measure with one command

```bash
node scripts/clone.mjs <url>                                     # full page
node scripts/clone.mjs <url> --selector "<css>" --name <kebab>   # component
```

It creates or extends the manifest, runs `scripts/extract/page.mjs` (site-wide files only on the first run for a host), and scaffolds the spec(s). Add `--hide "<cookie-banner-sel>"` / `--accept-cookies` when a banner covers the page, and report what you hid.

> Windows Git Bash: prefix with `MSYS_NO_PATHCONV=1`. `clone.mjs` sets it for the scripts it calls.

## 4. Continue in the chosen pipeline

Open the skill file from the table and continue from the step after extraction:

- **full page:** `clone-page` Phase 1 step 2 (review detected sections) → Phase 2 foundation → Phase 3 per-section loop → Phase 4 assembly → Phase 5 QA loop → Phase 6 handoff.
- **component:** `clone-component` Step 0.3 (foundation check) → Step 2 behaviour → Step 3 spec → Steps 4–7.

Both end at the same measured gate (`docs/PIXEL_PERFECT.md` §1): at 390, 768 and 1440, ≥99.5% match excluding noise, every band ≥98%, height within 1px, identical fonts and text/line counts, and no inert controls. Never loosen it.

## 5. Finish

- `npm run check` passes.
- Report the gate table per section × viewport, plus fonts, text and interactions results, and any residuals.
- File what you learned in `docs/knowledge/` (one mistake or decision per file).
