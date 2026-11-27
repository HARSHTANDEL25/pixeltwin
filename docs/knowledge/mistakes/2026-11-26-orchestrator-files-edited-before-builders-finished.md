# The production build was attempted while builders were mid-edit (2026-11-26, workflow)

- **What happened:** `next build` typechecks every file under `src/`, including half-written builder files (e.g. a wrong type import in `CardPair.tsx`), so the checkpoint build failed for reasons unrelated to the merged sections.
- **Why it matters:** there was no git and no worktrees, so builders share the main tree and one unfinished file blocks QA for everything.
- **Do this instead:** run the production checkpoint only once all running builders report done. To QA earlier, use a worktree (needs `git init`) or have builders write to a staging folder outside `src/`.
