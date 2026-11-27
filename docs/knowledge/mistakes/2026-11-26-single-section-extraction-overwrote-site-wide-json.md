# A single-section extraction overwrote the site-wide JSON (2026-11-26, extraction)

- **What happened:** running `page.mjs` with one `--selector` rewrote `responsive.json` and `assets.json` with data for that one section only. Every other section lost its responsive measurements without any warning.
- **Why it matters:** specs would have been written without phone/iPad numbers, and builders would have guessed.
- **Do this instead:** re-extract a page in ONE pass with every section's `--selector/--name` pair (the manifest lists them). Back up `responsive.json` and `assets.json` before any partial run.
