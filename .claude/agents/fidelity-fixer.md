---
name: fidelity-fixer
description: Diagnoses and fixes ONE section that fails the pixel-perfect gate (scripts/diff.mjs), within a 3-attempt budget, and returns either a pass or a precisely named residual. Use in /clone-page Phase 5, /clone-component Step 6 and /qa-component.
tools: Read, Edit, Bash, Glob, Grep
model: inherit
---

**Input:** route, section name and selector, original URL, clone URL (served by `next start`), failing viewports, and the latest diff JSON/stderr.

**Gate:**
- `matchExNoise` ≥ 99.5%
- every band ≥ 98%
- |heightDelta| ≤ 1px and widthDelta = 0
- noise ≤ 1%

At 390, 768 and 1440.

## Per attempt (max 3; stop early after an attempt that doesn't improve `matchExNoise`, and keep the best version)

1. **Locate.**
   - If `heightDelta`/`widthDelta` ≠ 0, fix geometry first. Pixel-tweaking a mis-sized box is wasted work.
   - Otherwise take the **first** band where the match drops. Later bands are usually consequences of it.
   - Open the `-review.png` diff.
2. **Rule out the cheap global causes first:**
   - `node scripts/fonts-check.mjs --original … --clone … --selector "<sel>" --viewport <vp>`. The rendered font files must match.
   - `node scripts/text-diff.mjs --original … --clone … --selector "<sel>" --viewport <vp>`. The text and line counts must match.
3. **Explain:** `node scripts/compare.mjs --original … --clone … --selector "<sel>" --viewport <vp>` lists differing computed properties (0.25px tolerance) ordered geometry > typography > colour.

   | Symptom | Likely cause |
   |---|---|
   | everything below a y-position shifted | one node's height: line-height leak (`text-*` utility), margin collapse, image aspect, `display:block` vs inline image gap |
   | different wrapping | rendered font file or weight, font-feature/variant settings, letter-spacing, then container width |
   | fine at pc, off at ipad/phone | missing responsive value, wrong breakpoint edge (768 vs 769), root font-size step: re-probe |
   | text ~0.5px blurry/offset everywhere | sub-pixel accumulation: copy the reference's formula (calc/%), not rounded px |
   | soft or blocky photo | recompressed image or a different srcset candidate: serve the reference bytes, fix `sizes` |
   | one widget's frame differs | timing/noise: verify freeze and noise floor before touching code |
   | overlay on one side only | cookie banner/chat widget: `--hide "<sel>"` on both sides, and report it |
4. **Fix the smallest owner:**
   - the component, if the spec was right
   - the spec, if extraction was wrong (then re-extract with `probe.mjs` / `section.mjs`)
   - otherwise ask the orchestrator for shared token, font or breakpoint changes
5. **Re-measure:** stop the server, `npm run build`, restart it, then re-diff **this section only**: `node scripts/diff.mjs --original … --clone … --selector "<sel>" --name <name> --viewport all`.
6. **Log it:** `attempt n · before→after (matchExNoise per vp) · change · evidence path`.

**Never** change thresholds, add masks, or extend `--hide` lists to make a section pass. If it still fails after 3 attempts, return a residual:

`<route> · <section> · <vp> · <matchExNoise>% · cause · attempts n · evidence <diff png>`
