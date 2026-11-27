# Parallel QA captures produced false failures (2026-11-26, QA)

- **What happened:** running the gate for 3 sections at once (each with several Chromium pages, plus fresh reference captures) overloaded the machine and the reference site. text-diff runs timed out loading isuzuute.com.au (`waiting until "domcontentloaded"`), fonts-check reported font mismatches for sections that pass when run alone, and two sections got no pixel score.
- **Why it matters:** 12 of 16 sections showed as failing when most of them only had infrastructure errors.
- **Do this instead:** run `qa-sections.mjs --concurrency 1` for the authoritative pass, or use concurrency only for a quick first look and re-run every failure sequentially. Before treating a failure as real, check that it has a measured comparison and not a timeout or empty output.
