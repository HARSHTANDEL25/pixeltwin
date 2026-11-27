# Run the gate for every section

```bash
# production build first, then serve it (this machine: port 3110)
npm run build && npx next start -p 3110 -H 127.0.0.1   # background
MSYS_NO_PATHCONV=1 node scripts/qa-sections.mjs --clone http://127.0.0.1:3110/ --concurrency 1 [--fresh-original] [--only a,b]
```

- Runs diff, text-diff and fonts-check at 390/768/1440 per manifest section, pairing the reference selector with `[data-section=<name>]`.
- Writes `docs/research/qa/summary-home.json` and records scores and `qa_passed` in the manifest.
- Use `--fresh-original` after changing capture logic (e.g. `freezePage`), because reference shots are cached for 24h.
- Quick way to find a height culprit: measure each `[data-section]` box on the clone and compare it with `responsive.json` → `exactHeight`. That pinpointed the hero in one step when the page was 131px short.
