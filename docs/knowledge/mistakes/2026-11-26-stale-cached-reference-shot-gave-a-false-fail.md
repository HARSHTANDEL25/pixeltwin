# A stale cached reference shot gave a false FAIL (2026-11-26, FeatureSplit QA)

- **What happened:** `diff.mjs` failed feature-split at iPad (89.81%) with a 1px height mismatch. The fixer reran it 8 times and got 100% every time without changing code. The failing run had compared against a cached reference screenshot (cached for 24h) taken while the page was still settling: 598px tall instead of 599.
- **Why it matters:** we nearly "fixed" a component that was already correct, and the manifest recorded a bad score.
- **Do this instead:** when a section fails with bands collapsing from one point down and no code reason, re-run with `--fresh-original` before touching code. Record manifest scores from a fresh single-section run.
