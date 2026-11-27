# Assumed the dev server was still running (2026-11-26, FeatureSplit refactor)

- **What happened:** I saved a "before" HTML snapshot from `http://localhost:3200/`, refactored, and fetched the page again. The second fetch came back empty (HTTP 000) because another agent's `next build` had stopped the dev server in between.
- **Why it matters:** an empty response compared against a snapshot gives a false "changed" result. A stale server gives a false "identical" result.
- **Do this instead:** before any capture, check that the server is alive and is this app: `netstat -ano | grep LISTEN | grep :3200` plus the process command line. Keep a server-independent fallback for markup equivalence too (see pattern 3.3).
