# lint-spec wrote backslash spec paths into the manifest (2026-11-27, Windows)

- **What happened:** `node scripts/lint-spec.mjs docs/research/components/home` (a directory) produced `docs\research\…` paths on Windows, and `markSpecd` saved them over the forward-slash paths in `manifest.json`. No stage changed, because stages only move forward.
- **Why it matters:** mixed separators break path comparisons in other scripts and churn the manifest diff.
- **Do this instead:** normalise with `path.sep` → `/` before storing any path (`lint-spec.mjs` now does). To fix data, use a script with `String.fromCharCode(92)`. Never type a backslash regex through a shell heredoc or `node -e` (see `2026-11-26-backslashes-in-heredoc-js-got-mangled.md`, which happened again here).
