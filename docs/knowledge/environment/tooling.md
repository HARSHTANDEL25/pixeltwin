# Tooling and workflow notes

- **QA port:** `npm run qa:serve` listens on 127.0.0.1:3100. If another local project already owns 3100, run `npx next start -p <free-port> -H 127.0.0.1` and pass that port in every `--clone` URL. Before QA, `curl -s http://127.0.0.1:<port>/` must serve *this* app.
- **Dev and QA builds are separate:** `next.config.ts` sends `next dev` output to `.next-dev`, so a running dev server can't corrupt the `.next` folder that `next start` serves. Never run `next build` while `next start` is serving `.next`.
- **Git Bash path rewriting:** MSYS turns `--route /` into `C:/Program Files/Git/`. Prefix commands with `MSYS_NO_PATHCONV=1` or run them from PowerShell.
- **`diff.mjs --route`** diffs EVERY manifest section. For one section, pass `--selector` / `--clone-selector` / `--name` without `--route`. For a whole page, `scripts/qa-sections.mjs` pairs each manifest selector with `[data-section=<name>]` on the clone.
- **Speed:** `next start` can take about 60s to become ready while several Playwright agents run. Poll the URL rather than sleeping.
- **Worktrees:** builders run with `isolation: "worktree"` only when the repo is a git repo. Otherwise builders share the main tree, so assign file ownership explicitly.
- **Reference sites:** `networkidle` never settles on many CMS sites. Use `waitUntil: "load"` plus a short wait in ad-hoc Playwright scripts.
