# Architecture

**Scripts measure, agents build from a written spec, and a scored gate decides when it's done.** The same pipeline serves both modes. A full page runs it once per section, in parallel after the foundation. A component runs it once.

## Entry point and modes

```mermaid
flowchart LR
    U["/clone &lt;url&gt; [selector] [Name]"] --> R{selector?}
    R -- no --> P["clone-page<br/>.claude/skills/clone-page"]
    R -- yes --> C["clone-component<br/>.claude/skills/clone-component"]
    R -- "'just the hero'" --> ASK["list sections<br/>(browser MCP) → ask"] --> C
    P --> CLI["scripts/clone.mjs<br/>manifest · page.mjs · spec-scaffold"]
    C --> CLI
```

## Delivery pipeline (per section)

```mermaid
flowchart TD
    REF[("Reference URL")] --> REC["<b>1 · Measure</b><br/>page.mjs at 390 · 768 · 1440<br/>walks · tokens · fonts · assets · screenshots"]
    REC --> FND["<b>2 · Foundation</b> (orchestrator, once per site)<br/>fonts.ts · globals.css · icons.tsx · header/footer"]
    REC --> BEH["<b>Behaviour</b><br/>browser MCP: scroll, then click, then hover<br/>section.mjs --state captures"]
    BEH --> SPEC["<b>3 · Spec</b><br/>spec-scaffold.mjs + judgment<br/>states · per-state content · props table"]
    SPEC --> LINT{"lint-spec.mjs"}
    LINT -- fail --> SPEC
    LINT -- pass --> WIRE["<b>Wire</b> (orchestrator)<br/>XxxEntry · SectionEntry union · registry · pages.ts"]
    WIRE --> BUILD["<b>Build</b><br/>section-builder agent<br/>Component.tsx + src/data/sections/*.ts"]
    FND --> BUILD
    BUILD --> CHECK["npm run check<br/>lint · lint-components · tsc · build"]
    CHECK --> QA{"<b>4 · QA gate</b> (next start)<br/>pixel ≥99.5% · bands ≥98% · height ±1px<br/>fonts · text · interactions"}
    QA -- fail --> FIX["fidelity-fixer agent<br/>max 3 attempts"]
    FIX --> QA
    FIX -- "still failing" --> RES["named residual<br/>(thresholds never loosened)"]
    QA -- pass --> DONE[("qa_passed")]
    DONE -. lessons .-> KB[("docs/knowledge/")]
```

## Runtime

```mermaid
flowchart LR
    DATA["src/data/*.ts<br/>verbatim content"] --> LAYER["src/lib/content<br/>getPage · getAllPageSlugs"]
    LAYER --> PAGE["app/**/page.tsx"] --> REG["SectionRenderer<br/>type → component"]
    REG --> COMP["props-only Server Components<br/>+ small 'use client' leaves"]
    TYPES[("src/types/sections.ts<br/>SectionEntry union")] --- LAYER
```

The data layer is the only seam. If an API or CMS ever feeds the clone, `src/lib/content` maps its responses into the same types and nothing else changes. Re-running `diff.mjs` then proves nothing moved.

## Who owns what

| file / folder | owner | notes |
|---|---|---|
| `src/app/globals.css`, `fonts.ts`, `layout.tsx` | orchestrator | foundation; builders request additions |
| `src/components/icons.tsx` | orchestrator | deduplicated inline SVGs from `assets.json` |
| `src/types/sections.ts`, `SectionRenderer.tsx` | orchestrator | union + registry, TypeScript-enforced |
| `src/data/pages.ts` | orchestrator | page assembly in reference order |
| `src/components/sections/<Name>.tsx` | section-builder | one builder per section or sub-component |
| `src/data/sections/<name>.ts` | section-builder | verbatim content in the entry shape |
| `docs/research/**` | scripts | machine-written; only specs are hand-filled |
| `docs/knowledge/**` | everyone | append after every clone |

## Manifest stages

`discovered → extracted → specd → built → merged → qa_passed` in `docs/research/manifest.json`. Scripts only move a section forward. `node scripts/manifest.mjs resume` prints where a run stopped and the exact next commands.
