@AGENTS.md

## Claude Code specifics

**Skills (slash commands):**
- **`/clone <url>`** clones a full page. **`/clone <url> "<css-selector>" [ComponentName]`** clones one component. This is the entry point. It routes to the two pipelines below.
- `/clone-page <url>` is the full-page pipeline (many sections, parallel builders). It's resumable: always start with `node scripts/manifest.mjs resume`.
- `/clone-component <page-url> "<css-selector>" <ComponentName>` is the one-component pipeline: extract, spec with props, build, register, QA gate, fix.
- `/qa-component <page-url> "<css-selector>" <name> [--fix]` re-runs the measured gate for an existing component.
- **`/poc <url> [section]`** is a client POC: discover, clone ONE pilot section (default the hero) to the gate, deploy it as a PRIVATE Vercel preview, then STOP for approval. `/poc continue` does the full page, scorecard and report; `/poc publish` is the only way to go public. State: `node scripts/poc.mjs status`.

Every built section root carries `data-section="<name>"`. QA targets it with `--clone-selector "[data-section=<name>]"`.
- Browser MCP (Claude in Chrome / Playwright MCP) is for **judgment only**: watching scroll behaviour, finding what's clickable, understanding animations. All numbers come from `scripts/`.
- Dispatch builders as the `section-builder` agent (`.claude/agents/section-builder.md`), with `isolation: "worktree"` when the repo is a git repo. Paste the full spec inline, plus the entry type, the `src/data` export and a clone URL if one is running. Use the `fidelity-fixer` agent for each section that fails the gate.
- Open the `-review.png` (640px) screenshots for visual judgment. Full-res files are for pixelmatch and builder prompts.
- **Windows / Git Bash:** MSYS rewrites `--route /` into `C:/Program Files/Git/`. Either run the scripts from PowerShell, or prefix the command with `MSYS_NO_PATHCONV=1`.
- **QA server = `npm run qa:serve` on 127.0.0.1:3100**, never port 3000. If another local project owns 3100, use `npx next start -p <free-port> -H 127.0.0.1` and pass that port in every `--clone` URL. Before QA, check that `curl -s http://127.0.0.1:<port>/` serves *this* app.
- On Windows, stopping a background `qa:serve` task can leave the `next start` node process running. Find it by its full command line (`Get-CimInstance Win32_Process | ? CommandLine -like '*pixeltwin*next*start -p <port>*'`) and stop only that PID. A broader filter also matches the dev server.
- Never run `next build` while `next start` is serving the same `.next` folder. Stop the server, build, then restart. `next dev` builds into `.next-dev`, so a dev server can run alongside QA.
