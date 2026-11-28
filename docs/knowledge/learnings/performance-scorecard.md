# Performance scorecard (Lighthouse, original vs clone)

## Lighthouse runs on Playwright's Chromium, but its variance needs several runs (2026-11-28, isuzuute.com.au · home)

- **What happened:** `scripts/scorecard.mjs` launches Playwright's own Chromium (`chromium.executablePath()`) through `chrome-launcher` with `--headless=new`, so there is no separate Chrome to install. On the Isuzu home page, three mobile runs gave LCP 17.9–18.6 s and Speed Index 15.2–23.7 s (a ±20% swing), and desktop LCP ranged 5.0–6.4 s. Category scores moved by only 2–3 points (performance 26–29 on mobile, 32–35 on desktop).
- **Why it matters:** a single Lighthouse run can show the clone "winning" or "losing" a metric by more than the real gap. Speed Index is the noisiest.
- **How to apply:** keep `--runs` at 3 or more (5 for a number going into a pitch) and quote medians. The scorecard interleaves original and clone runs so network drift hits both sides. Re-score original and clone in the same run instead of comparing against an older report.

## A clone on 127.0.0.1 is flattered (2026-11-28)

- **What happened / decision:** `qa:serve` serves the clone from loopback, so it has zero network latency to its own HTML and `_next/static` files, while the original pays real round-trips. Third-party requests the clone still makes (images on the reference CDN) do pay real latency.
- **How to apply:** fine for development comparisons. For a number shown to a client, also score the clone deployed to a real host (same region/CDN class as the original), and say which one the report shows.

## Isuzu original baseline (2026-11-28, Lighthouse 13.6.0, median of 3)

| | mobile | desktop |
|---|---|---|
| Performance | 28 | 33 |
| Accessibility | 82 | 73 |
| Best practices | 73 | 73 |
| SEO | 92 | 92 |
| LCP | 18.5 s | 5.1 s |
| TBT | 6.4 s | 1.2 s |
| Page weight | 13.97 MB | 16.68 MB |
| Requests | 132 | 135 |

Report: `docs/research/scorecard/www-isuzuute-com-au-20261128-1903.html`. Accessibility is 9 points lower on desktop than on mobile (not yet investigated: re-run with `--lh-reports` to see which audits fail).
