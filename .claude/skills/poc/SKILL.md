---
name: poc
description: Client POC in two halves with an approval gate between them. Discover a page's sections, clone ONE pilot section (default the hero) to the measured pixel gate, deploy it as a PRIVATE Vercel preview, then STOP and ask "Pilot section passes. Clone the full page?". On yes (/poc continue) clone the rest of the page, gate every section, run the Lighthouse scorecard against the private preview and write the POC report. Use for "/poc <url>", "/poc continue", "/poc status", "/poc publish", or whenever the user wants a proof of concept / pitch clone of a client's site.
argument-hint: "<url> [pilot-section-name] | continue | status | publish"
user-invocable: true
---

# POC

Run a proof of concept for **$ARGUMENTS**.

The owner's rule: **prove ONE section is good first, then go to the full page.** The flow stops at an approval gate after the pilot and never crosses it without the user's yes. Everything is resumable: state, timings and the preview URL live in `docs/research/manifest.json` → `poc`, driven by `scripts/poc.mjs`.

> Windows: run the scripts from PowerShell, or prefix with `MSYS_NO_PATHCONV=1` in Git Bash.
> Memory: run one heavy job at a time (npm ci, build, gate, Lighthouse).

## 0. Route the arguments

| arguments | do |
|---|---|
| `<url> [section]` | `node scripts/poc.mjs start <url>` (add `--hide "<sel>"` / `--accept-cookies` for a banner), then step 1. If a POC is already in progress, it prints where it is: continue from there. |
| `continue` | `node scripts/poc.mjs status`. If the phase is `awaiting_approval`, the user saying "continue" IS the yes: run `node scripts/poc.mjs approve` and go to step 6. Otherwise follow the printed NEXT. |
| `status` | `node scripts/poc.mjs status` and report it. Nothing else. |
| `publish` | Step 9. Only on this explicit request. |

## 1. Discover

```bash
node scripts/discover.mjs <url> --pages <route>     # one page; the POC is one page
node scripts/poc.mjs sections                        # table: order, name, component, height, selector, thumbnail
```

Show the user the table and open the `-review.png` thumbnails (one per section) so they see what each one is.

## 2. Pick the pilot

```bash
node scripts/poc.mjs pick [<section-name>]
```

- The user named a section → use it. Otherwise the default is the hero: the first non-global section at least 300px tall.
- If the default is very heavy (a video, or a carousel whose slides change layout), say so and suggest the next-best section (often the site header). Let the user choose; don't swap silently.
- `pick` closes the discover timer and starts the pilot timer.

## 3. Clone the pilot

Run the existing component pipeline, unchanged: `.claude/skills/clone-component/SKILL.md` with `<url> "<selector>" <ComponentName>` from `pick` (foundation check, extract, behaviour, spec + lint, data layer, **section-builder** agent, `npm run check`). Use the manifest section name that `pick` printed as the `data-section` value.

Then serve a production build (never `next dev`), and gate it:

```bash
npm run build && npm run qa:serve          # background; stop, rebuild, restart after every fix
node scripts/poc.mjs gate                   # fonts, text + lines, pixels, interactions at 390 / 768 / 1440
```

- `gate` prints a table per width and writes side-by-side captures (original left, clone right) to `docs/research/poc/<host>/shots/`.
- **FAIL** → dispatch the **fidelity-fixer** agent with the failing output (3-attempt budget), rebuild, re-gate. Thresholds are never loosened and `--hide` is never added to pass. After 3 attempts, record the residual and go on: the report shows it.

### Image optimisation (measured, opt-in)

The default build serves the reference's own image bytes. To ship smaller images, build with `PIXELTWIN_IMAGES=optimized` (next/image optimizer: AVIF/WebP, resized, quality 90) and re-run `gate`. `gate` detects which mode the build serves and records it, and `deploy` ships that mode. Keep the optimized mode only if the gate still passes; otherwise rebuild without it.

```powershell
$env:PIXELTWIN_IMAGES="optimized"; npm run build; Remove-Item Env:PIXELTWIN_IMAGES   # PowerShell
```

It only covers images rendered through `next/image`. CSS `background-image` and raw `<img>` keep their original bytes.

## 4. Deploy the pilot privately

```bash
node scripts/poc.mjs deploy
```

`scripts/vercel-deploy.mjs` does, in this order (each rule was learned the hard way):

1. Team `team_VLCYy63YAxaKtx0IrffWWqqc`, a **new project per POC**: `poc-<site-slug>`.
2. A project's first deployment goes to production, and production `*.vercel.app` aliases are **public**. So a new project gets a static **"Private" placeholder** deployed `--prod` from an empty temp folder first.
3. Framework preset → Next.js; Vercel Authentication (SSO) on; an automation-bypass secret for the authenticated checks and Lighthouse (never printed).
4. The clone is deployed as a **preview** (never `--prod`). Previews sit behind Vercel Authentication.
5. Anonymous checks: the preview must answer 401/403 or redirect to the Vercel login; every production alias must show only the placeholder. Authenticated (bypass) checks: the preview serves the clone with noindex in both the `<meta name="robots">` tag and `X-Robots-Tag`.

If any check fails, it exits 1: **stop, report to the user, share no URL.**

It deploys with `--project`, so it links nothing and writes no `.vercel/` or `.env.local` into the repo. Both are gitignored; never commit them.

## 5. Show the pilot, then STOP

```bash
node scripts/poc.mjs review
```

It writes `docs/research/poc/<host>/pilot.md` (gate table, side-by-side shots, preview link, anonymous-check results, time per phase), closes the pilot timer and sets the phase to `awaiting_approval`. Show the user:

- the gate table (pixels %, fonts, text, interactions per width) and any residuals
- the side-by-side images (open the PNGs)
- the private preview URL (they open it while logged in to Vercel)
- the time taken for steps 1–4

Then ask exactly: **"Pilot section passes. Clone the full page?"** (if it doesn't pass, say so plainly and ask whether to continue anyway, fix more, or stop). **End your turn.** Don't continue without a yes. A no → `node scripts/poc.mjs decline`.

## 6. Full page (after `approve`)

Run `.claude/skills/clone-page/SKILL.md` for the remaining sections of the same page (the manifest already holds them from discovery, and the pilot is `qa_passed`, so `node scripts/manifest.mjs resume` skips it). Foundation is already done. Then:

```bash
npm run build && npm run qa:serve
node scripts/poc.mjs gate-all           # the same per-width gate for every section
node scripts/poc.mjs deploy             # new private preview of the full page + checks
```

Fix failing sections with the fidelity-fixer (3 attempts each), never by loosening the gate.

## 7. Scorecard

```bash
node scripts/poc.mjs scorecard          # Lighthouse, mobile + desktop, median of 3, original vs the PRIVATE preview
```

It runs `npm run scorecard` against the deployed preview (real network on both sides, not localhost), sending the bypass secret as a header on the clone's runs only. The report (`docs/research/poc/<host>/scorecard/*.html`) includes **"What the clone leaves out"**: every host the live page requested that the clone did not (tag managers, analytics, ad pixels, embeds, CMS CDN), grouped by Lighthouse entity, plus the clone's own host list, which should be its own domain only. The clone's lower SEO score is the deliberate noindex: say so wherever the number is shown.

## 8. Report

```bash
node scripts/poc.mjs report             # docs/research/poc/<host>/POC.md
```

Sections passed, residuals, scorecard table, what the clone leaves out, time per phase, preview link. Then `npm run check`, and file lessons in `docs/knowledge/`.

## 9. Publish (only on `/poc publish`)

Going public is a separate, explicit user choice, never automatic. Confirm once ("This makes the clone public at https://poc-<slug>.vercel.app/, still noindex. Go?"), then:

```bash
node scripts/poc.mjs publish --yes-public
```

To make it private again: `node scripts/vercel-deploy.mjs private` (puts the placeholder back on production).

## Don't

- Cross the approval gate without the user's yes, or publish without `/poc publish`.
- Deploy the clone with `--prod`, or share a URL whose anonymous check failed.
- Loosen thresholds, add `--hide`, or call a section done without the measured gate.
- Commit `.vercel/`, `.env.local`, or print the bypass secret.
