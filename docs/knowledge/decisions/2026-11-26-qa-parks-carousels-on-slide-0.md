# QA parks every carousel on slide 0 before capture (2026-11-26)

- **Decision:** `freezePage()` in `scripts/lib.mjs` first pauses every Slick carousel on the reference and jumps it to slide 0 (`slickPause` + `slickGoTo(0, true)`), then fires a `qa:carousel-reset` window event that the clone's carousel leaves listen for.
- **Why:** the hero autoplays every 5s, so the reference landed on whatever slide autoplay had reached. Even the section height changes per slide on phone (515 to 556px).
- **Scope:** this changes *when* we capture, not *what* is compared. No thresholds, masks or `--hide`.
- **After changing it:** use `--fresh-original`, because cached reference shots predate the hook.
