# `diff.mjs --route --triage` can't capture our sections (2026-11-26, QA)

- **What happened:** page triage showed "NOT CAPTURED" for most sections. Triage reuses the reference's CSS selector (e.g. `section.container-fluid`) on the clone, but clone sections are tagged `[data-section=<name>]` and don't keep the reference's classes. Only sections that happen to share an id (`#partnerships`) were captured.
- **Why it matters:** triage looked like widespread failure. Its full-page numbers are valid, but its per-section rows aren't.
- **Do this instead:** use triage for the whole-page verdict only. For per-section results run `node scripts/qa-sections.mjs`, which pairs `--selector <reference css>` with `--clone-selector "[data-section=<name>]"` for every manifest section and records scores in the manifest.
