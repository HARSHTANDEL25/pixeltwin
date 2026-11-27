# A temporary preview route left stale generated types (2026-11-26, FeatureCarousel)

- **What happened:** to check an unregistered section, I added `src/app/fc-preview-tmp/page.tsx` and later deleted it. `next dev` had already generated `.next-dev/types/app/fc-preview-tmp/page.ts`, so `npx tsc --noEmit` then failed with TS2307 on a route that no longer existed.
- **Why it matters:** it looks like a real type error, and it can block another builder's typecheck.
- **Do this instead:** delete the route *and* `.next-dev/types/app/<route>/`. Keep temporary routes short-lived, because other agents share the tree and may run `next build` at the same moment. Better still, ask the orchestrator to register the section first.
