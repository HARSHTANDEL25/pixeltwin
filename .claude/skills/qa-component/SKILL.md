---
name: qa-component
description: Re-run the pixel-perfect QA gate for one already-built component against its reference section: fonts-check, text/line-count diff, union-padded pixel diff (≥99.5% ex-noise, bands ≥98%, height ±1px at 390/768/1440) and interaction check, then fix failures with the fidelity-fixer agent. Use after editing a component, after a Playwright upgrade, or whenever the user asks "does X still match?".
argument-hint: "<page-url> <css-selector> <name> [--fix]"
user-invocable: true
---

# QA Component

Measure **$ARGUMENTS** against the reference. The component root in the clone carries `data-section="<name>"`. The route comes from the manifest (`node scripts/manifest.mjs status`), or `/` if it's not listed.

> **Git Bash:** prefix the commands with `MSYS_NO_PATHCONV=1`.

1. **Serve a production build:** stop any running `qa:serve`, run `npm run build`, then `npm run qa:serve` in the background. Set `CLONE=http://127.0.0.1:3100<route>`.
2. **Gate, in order** (pass `--fresh-original` to diff.mjs if Playwright was upgraded or the reference changed):
   ```bash
   node scripts/fonts-check.mjs --original <page-url> --clone $CLONE --selector "<selector>" --clone-selector "[data-section=<name>]" --viewport all
   node scripts/text-diff.mjs   --original <page-url> --clone $CLONE --selector "<selector>" --clone-selector "[data-section=<name>]" --viewport all
   node scripts/diff.mjs        --original <page-url> --clone $CLONE --selector "<selector>" --clone-selector "[data-section=<name>]" --name <name> --viewport all
   node scripts/interactions.mjs --url $CLONE --viewport all
   ```
3. **Report** a table: viewport × (matchExNoise, strictMatch, worst band, height delta, PASS/FAIL), plus the fonts-check, text-diff and interactions results. Open the `docs/research/qa/<name>-<vp>-diff-review.png` files for failing viewports.
4. **If anything failed and `--fix` was given (or the user asks):** dispatch the `fidelity-fixer` agent (`subagent_type: "fidelity-fixer"`) with the route, name, selectors, URLs and the failing output, then re-run step 2.
5. **Never** lower thresholds, raise `--max-noise`, or add `--hide` to make it pass. Report residuals instead: `<route> · <name> · <vp> · <score>% · cause · attempts n · evidence <png>`.
