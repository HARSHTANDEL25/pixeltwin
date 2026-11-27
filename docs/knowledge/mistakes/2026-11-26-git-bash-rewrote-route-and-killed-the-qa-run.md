# Git Bash rewrote `--route /` and the QA run died at startup (2026-11-26, tooling)

- **What happened:** the first full gate run crashed immediately with "route C:/Users/.../Git/ not in manifest". MSYS (Git Bash) converts a bare `/` argument into the Git install path. It's documented in CLAUDE.md, but the flag was left out of the background command.
- **Why it matters:** a long background run returned nothing, and it looked like a QA failure.
- **Do this instead:** always prefix Git Bash QA commands with `MSYS_NO_PATHCONV=1`. `scripts/qa-sections.mjs` now defaults to `/` and undoes the rewrite itself. Do the same in any new script that takes a route.
