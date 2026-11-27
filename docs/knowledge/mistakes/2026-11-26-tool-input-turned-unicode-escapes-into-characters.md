# Tool input turned `\u2060` escapes into invisible characters (2026-11-26, tooling)

- **What happened:** writing `/[\u2060]|\u00A0/` and `"\u00A0"` into source files through the agent's file and shell tools wrote the *characters* themselves (invisible word joiner / no-break space), not the escape text. The code worked but was unreadable and hard to edit. It was spotted with `od -c`.
- **Why it matters:** invisible characters in source are a maintenance trap, and an Edit `old_string` can't match them reliably.
- **Do this instead:** when a file must contain a `\uXXXX` escape, generate the backslash in a script (`String.fromCharCode(92) + "u2060"`) and check the bytes afterwards (`grep -nP '[\x{2060}\x{00A0}]' file` must print nothing).
