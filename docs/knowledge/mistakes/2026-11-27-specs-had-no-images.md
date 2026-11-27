# Specs had no images, so they couldn't stand alone (2026-11-27, all specs)

- **What happened:** all 17 specs passed lint with zero embedded images. They named one screenshot path in frontmatter. State captures (hover, dot clicks) were JSON only, and carousel slides 2–N had no visual at all.
- **Why it matters:** a builder fed only the spec can't see slide 3, a hover state or the asset art. It has to guess or go digging, which breaks "the spec is the contract".
- **Do this instead:** run `node scripts/extract/state-shots.mjs` (it screenshots every captured state and every one-at-a-time carousel slide), then `node scripts/spec-visuals.mjs`. That writes `## Visual Reference` (viewports, states, slides, asset gallery). `lint-spec.mjs` now fails a spec without it. Use `viewports: pc` in frontmatter for parts that only exist at some widths.
