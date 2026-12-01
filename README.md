# PixelTwin

A pixel-perfect twin of any web page or component.

Clone any web page, or one component of it, **pixel-perfectly** into Next.js 15 + Tailwind v4. Give it a URL and you get a full page. Give it a URL and a CSS selector and you get one component.

Every section comes out as a **props-only component fed by typed data** (`src/data/`), so copy, images and lists never live in components. "Done" is measured, not eyeballed: ≥99.5% pixel match at 390 · 768 · 1440, with identical fonts, text and line counts, and every control live.

<p align="center">
  <img src="docs/assets/process-flow.svg" alt="Animated flow. Lane 1, full page: crawl, recon, foundation, one spec per section, parallel builders, QA gate for every section with a fidelity-fixer loop, report. Lane 2, one component: measure, spec, lint, build, register, QA gate, with loops back when lint or the gate fails." width="100%">
</p>

## Quick start

```bash
git clone https://github.com/HARSHTANDEL25/pixeltwin.git my-clone
cd my-clone
npm install
npm run setup        # one-time: Playwright Chromium for the extraction/QA scripts
npm run check        # lint + typecheck + build of the empty starter
```

One copy of the repo clones one site. Start a fresh copy for each new site.

## Clone a full page or a component

In Claude Code, from the repo folder:

```
/clone https://example.com                                  # full page
/clone https://example.com/pricing "section.pricing" Pricing  # one component
```

- **Full page** crawls the site, asks which pages to clone, detects every section, builds the foundation (fonts, tokens, icons, header/footer), then builds the sections in parallel with `section-builder` agents and runs the QA gate on each one.
- **One component** measures just that section, writes its spec, builds it, registers it on the page, and runs the same gate.

To find a selector, right-click the section in Chrome → Inspect → right-click the element → Copy → Copy selector. If you don't know it, describe the part ("just the hero") and Claude lists the page's sections and asks.

Without Claude Code, the measuring half runs on its own:

```bash
npm run clone -- https://example.com                                         # full page
npm run clone -- https://example.com --selector "section.hero" --name hero   # one component
```

That writes the manifest, the extraction JSON, screenshots, downloaded assets and spec scaffolds under `docs/research/`.

## POC: one section first, then the full page

For a client pitch, `/poc` proves **one** section first and stops for approval before cloning the whole page:

```
/poc https://example.com/            # discover → pilot (hero by default) → gate → private preview → STOP
/poc https://example.com/ site-header   # pick a different pilot section
/poc continue                         # the yes: full page, gate every section, scorecard, report
/poc status                           # where it is, time per phase, next command
/poc publish                          # only on request: makes the clone public (still noindex)
```

1. **Discover** the page's sections (`scripts/discover.mjs`) and show them with a thumbnail each.
2. **Pick a pilot:** the section you name, or the hero (the first non-global section at least 300px tall).
3. **Clone the pilot** with the component pipeline and the unchanged gate at 390 · 768 · 1440 (fidelity-fixer, 3 attempts).
4. **Show it:** gate table, original-vs-clone images, and a **private** Vercel preview link. Times are recorded per phase.
5. **Approval gate:** "Pilot section passes. Clone the full page?" Nothing continues without a yes.
6. **Full page**, gate on every section, a new private preview.
7. **Scorecard** (Lighthouse, original vs the private preview) with **what the clone leaves out**: every third-party host the live page requests and the clone doesn't.
8. **Report** in `docs/research/poc/<host>/POC.md` (pilot: `pilot.md`).

State lives in `docs/research/manifest.json` → `poc` and is driven by `node scripts/poc.mjs` (`status` prints the next command), so a POC survives a closed session.

**Private by default.** `scripts/vercel-deploy.mjs` creates a new Vercel project per POC (`poc-<site>`). Because a project's first deployment goes to production and production `*.vercel.app` aliases are public, it first deploys a static "Private" placeholder to production, then deploys the clone as a **preview**, which sits behind Vercel Authentication. It then checks anonymously that the preview redirects to the Vercel login and production shows only the placeholder, and (with an automation-bypass secret it never prints) that the clone sends noindex in both the meta tag and `X-Robots-Tag`. Any failed check stops the flow. It deploys with `--project`, so no `.vercel/` or `.env.local` is written into the repo. Team: `$PIXELTWIN_VERCEL_SCOPE`, default `team_VLCYy63YAxaKtx0IrffWWqqc`.

**Smaller images (opt-in, measured).** The default build serves the reference's own image bytes. Build with `PIXELTWIN_IMAGES=optimized` to serve `next/image` images as AVIF/WebP at the requested size (quality 90), then re-run `node scripts/poc.mjs gate`: it records which mode it measured, and `deploy` ships that mode. Keep it only when the gate still passes. CSS background images and raw `<img>` tags are not covered.

## The gate

A section is done when, at 390, 768 and 1440 against a production build (`npm run build && npm run qa:serve`):

| check | script | pass |
|---|---|---|
| pixels | `scripts/diff.mjs` | ≥99.5% match excluding noise, every band ≥98%, height within 1px, width equal |
| fonts | `scripts/fonts-check.mjs` | the same font **files** rendered on both sides |
| text | `scripts/text-diff.mjs` | identical text and line counts per element |
| interactions | `scripts/interactions.mjs` | no inert control |

Re-check a whole page with `npm run qa:sections -- --clone http://127.0.0.1:3100/`, or one component with `/qa-component <url> "<selector>" <name>`. A failing section goes to the `fidelity-fixer` agent (3 attempts). Thresholds are never loosened. What can't be fixed is reported as a named residual.

## Scorecard: same site, but faster

The gate proves the clone *looks* identical. The scorecard shows what the client gains: Lighthouse performance, accessibility, best practices and SEO for the original and the clone, side by side.

```bash
npm run build && npm run qa:serve     # serve the clone on 127.0.0.1:3100
npm run scorecard -- --original https://example.com/ --clone http://127.0.0.1:3100/
npm run scorecard -- --original https://example.com/                 # original only (clone not built yet)
```

It runs Lighthouse (pinned, on Playwright's Chromium) at the mobile and desktop presets, 3 runs per URL by default (`--runs 5` for more), and keeps the median of every score and metric: LCP, CLS, TBT, FCP, Speed Index, page weight and request count. Output is a JSON file and a self-contained HTML report in `docs/research/scorecard/` (or `--out <dir>`). A green difference means the clone is better. `--lh-reports` also saves each run's full Lighthouse report, and `--render <json>` rebuilds the HTML from a saved JSON without re-running. Numbers are lab data, so compare original and clone from the same report. Note that a clone served from `127.0.0.1` has no network latency to its own server, which flatters it a little: for a client-facing number, also score the clone deployed to a real host.

## How it works

```mermaid
flowchart TD
    URL[("URL (+ selector)")] --> MODE{"/clone"}
    MODE -- "URL only" --> PAGE["clone-page<br/>crawl · recon · every section"]
    MODE -- "URL + selector" --> COMP["clone-component<br/>one section"]
    PAGE --> MEAS
    COMP --> MEAS["<b>Measure</b> · scripts/clone.mjs<br/>page.mjs at 390 · 768 · 1440<br/>walks · tokens · fonts · assets · screenshots"]
    MEAS --> FND["<b>Foundation</b> (first run per site)<br/>fonts · tokens · breakpoints · icons"]
    MEAS --> SPEC["<b>Spec</b><br/>spec-scaffold.mjs + judgment<br/>states · props table"]
    SPEC --> LINT{"lint-spec.mjs"}
    LINT -- fail --> SPEC
    LINT -- pass --> BUILD["<b>Build</b><br/>section-builder agent(s)<br/>Component.tsx + src/data"]
    FND --> BUILD
    BUILD --> REG["<b>Register</b><br/>union · registry · pages.ts"]
    REG --> QA{"<b>QA gate</b><br/>pixels · fonts · text · interactions"}
    QA -- fail --> FIX["fidelity-fixer<br/>max 3 attempts"] --> QA
    QA -- pass --> DONE[("qa_passed")]
    DONE -. lessons .-> KB[("docs/knowledge/")]
```

More detail, including who owns which file: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## What's inside

- `.claude/skills/`: `clone` (entry point), `clone-page`, `clone-component`, `qa-component`
- `.claude/agents/`: `section-builder` (builds one section from an inline spec) and `fidelity-fixer` (repairs one failing section)
- `scripts/`: `clone.mjs`, plus the extraction and QA CLIs. Adapted from [ai-site-cloner](https://github.com/Mahanaicoach/ai-site-cloner) (MIT, see `scripts/LICENSE-ai-site-cloner`)
- `src/`: a neutral Next.js starter with the data layer (`src/lib/content`), the section registry and typed entries, and nothing cloned yet
- `docs/PIXEL_PERFECT.md`: the gate, capture determinism, and font/Tailwind/rendering traps
- `docs/BEST_PRACTICES.md`: what six open-source cloner repos taught us
- `docs/knowledge/`: mistakes, learnings, patterns and decisions from real clones (the first one was a 16-section car-brand home page, with every section passing). Add to it after every clone.
- `AGENTS.md`: the working rules for humans and agents (`CLAUDE.md` imports it)

## Ethics

Only clone sites you own or have permission to reproduce: migrations, a POC against a client's own site, or learning. Logos, brand assets and copy belong to their owners. Clones are noindex by default (meta robots plus an `X-Robots-Tag` header). Never use this for phishing or impersonation.

The animation is generated by `npm run docs:flow` (`scripts/docs/make-flow-svg.mjs`).
