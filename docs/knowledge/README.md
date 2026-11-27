# Cloner knowledge

Lessons this tool has learned the hard way, so the next clone starts ahead. Every entry comes from something that actually happened during a real clone (the first one was isuzuute.com.au's home page: 16 sections, all passing the gate). **Add to it at the end of every clone.**

| folder | what goes in it | file naming |
|---|---|---|
| `mistakes/` | Something went wrong: what happened, why it mattered, what to do instead | `YYYY-MM-DD-<slug>.md`, one mistake per file |
| `learnings/` | Durable knowledge by topic (fidelity, the server/client split). Append to the topic file | `<topic>.md` |
| `patterns/` | Reusable recipes to copy: code shapes, verification tricks | `<pattern>.md` |
| `decisions/` | Choices made and why | `YYYY-MM-DD-<slug>.md` |
| `environment/` | Machine, tooling and workflow facts (ports, build folders, shell quirks) | `<topic>.md` |

## Entry template

```md
# <title> (YYYY-MM-DD, <site> · <component/area>)

- **What happened / decision:** …
- **Why it matters:** …
- **Do this instead / how to apply:** …
```

## Rules

- One mistake or decision per file. Topic files (`learnings/`, `environment/`) grow by appending.
- Be specific: name the file, script, selector or number involved.
- Don't repeat what `docs/PIXEL_PERFECT.md` or `docs/BEST_PRACTICES.md` already say. Link to them instead.
- Before starting a clone, skim `mistakes/` and `patterns/`.
