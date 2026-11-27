---
component: <ComponentName>                 # PascalCase, e.g. HeroCarousel
target: src/components/sections/<ComponentName>.tsx
section_type: <sectionTypeId>              # e.g. sectionHeroCarousel, or none
page: </route>
instances: <a>, <b>                         # optional: every section this one component renders
viewports: pc                               # optional: only when the part exists at some widths only
screenshot: docs/design-references/<host>/<section>-pc.png
interaction_model: static | click-driven | scroll-driven | hover-driven | time-driven | mixed
states: default, hover, …
assets: public/images/…
responsive: phone, ipad, pc
---

<!--
COMPONENT SPEC TEMPLATE: one spec per component, covering both what it LOOKS like and what it DOES.
You don't write this by hand: `node scripts/spec-scaffold.mjs` generates the measured parts, and
`scripts/spec-visuals.mjs` and `scripts/extract/a11y.mjs --write-specs` add the generated blocks.
You (or the agent) fill only the <!-- AGENT: fill --> blocks, then `node scripts/lint-spec.mjs` must pass.

  section                 source                                       counts toward the 150-line budget?
  Purpose                 judgment                                     yes
  Visual Reference        generated: spec-visuals.mjs                  no
  Source Markup           generated (utility-CSS sites only)           no (fenced)
  Computed Styles         generated: spec-scaffold.mjs                 yes
  States & Behaviors      captures + judgment                          yes
  Per-State Content       judgment                                     yes
  Assets / Text Content   generated                                    yes
  Responsive Behavior     generated + probe block                      yes (probe block no)
  Accessibility           a11y.mjs facts block + judgment              yes (facts block no)
  Props                   judgment                                     yes
  Behaviour Rules         judgment                                     no
  Edge Cases              judgment                                     no
  Acceptance Criteria     judgment, Gherkin                            no
  Open Questions          judgment                                     no
  Notes                   judgment                                     yes

DOM Structure is gone on purpose: the nesting lives in the extraction JSON
(`node scripts/resolve-walk.mjs <json>`) and in the screenshots. The ARIA and landmark facts
that used to sit there are now measured in Accessibility.
-->

# <ComponentName> Specification

## Purpose
<!-- 2–3 sentences: what it does, for whom (visitor on mouse / touch / keyboard / screen reader, whoever edits src/data), why it's on the page. -->

## Visual Reference
<!-- generated: default state at phone 390 / iPad 768 / PC 1440, every captured state, every carousel slide, asset gallery -->

## Computed Styles
<!-- generated from the extraction walk -->

## States & Behaviors
<!-- per behaviour: Trigger / State A → State B (exact values) / Transition (duration, easing, delay) / implementation -->

## Per-State Content
<!-- content of every tab or state, or "N/A — static" -->

## Assets
## Text Content
## Responsive Behavior
<!-- measured numbers for phone, iPad and PC (never "same as desktop") + the generated probe table -->

## Accessibility
<!-- a11y:start … a11y:end: generated measured facts (landmark, headings, Tab order with focus indicator, controls, alt text, contrast, small targets, motion) -->

### Must do
| topic | requirement | WCAG |
|---|---|---|
| Keyboard | … | 2.1.1, 2.4.3 |
| Focus visible / not obscured | … | 2.4.7, 2.4.11 |
| Name, role, value | … | 4.1.2 |
| Motion | pause control, prefers-reduced-motion | 2.2.2, 2.3.3 |
| Target size | ≥ 24×24 CSS px | 2.5.8 |
| Contrast | text 4.5:1, UI 3:1 | 1.4.3, 1.4.11 |

### Gaps
<!-- reference defects: each one "copy for parity" or "fix"; a fix that changes pixels also goes to Open Questions -->

### Editors must
<!-- alt text, link labels … by prop name -->

## Props
| prop | TS type | req | notes | example (verbatim) |
|---|---|---|---|---|

## Behaviour Rules
| id | rule | input | output |
|---|---|---|---|
| FR-001 | The component MUST … | | |

## Edge Cases
| case | expected |
|---|---|
| Optional field empty | renders nothing, never an empty box |
| Copy +50% / −50% | no overflow, overlap or clipping |

## Acceptance Criteria
```gherkin
Feature: <ComponentName>

  Rule: FR-001 <rule>

    @auto
    Scenario: <title>
      Given <state, no action>
      When <one action>
      Then <observable outcome>
```
Also required: the pixel-perfect gate in `docs/PIXEL_PERFECT.md` §1 at 390, 768 and 1440.

## Open Questions
| # | question | owner |
|---|---|---|

## Notes
<!-- component split, client-only leaves, gotchas -->
