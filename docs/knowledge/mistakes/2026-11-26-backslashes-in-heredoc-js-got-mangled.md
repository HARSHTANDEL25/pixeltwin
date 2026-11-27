# Backslashes in heredoc JS got mangled (2026-11-26, tooling)

- **What happened:** a Node script written through a Bash heredoc contained `.replace(/\\/g, "/")`. It arrived as `/\/g`, a syntax error, and a `sed` fix ran into the same escaping problem.
- **Do this instead:** avoid backslash-heavy regexes in shell-written scripts (`p.split(path.sep).join("/")` works). Fix broken files with the Edit tool rather than `sed`.
