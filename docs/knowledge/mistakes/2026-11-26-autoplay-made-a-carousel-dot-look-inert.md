# Autoplay made a carousel dot look inert (2026-11-26, QA interactions)

- **What happened:** `interactions.mjs` reported `hero-dot-2` as INERT. The hero autoplays every 5s, so by the time the script clicked dot 2 the carousel was already on slide 2 and nothing changed. The control was fine.
- **Do this instead:** every QA script parks carousels before measuring. `interactions.mjs` now fires `qa:carousel-reset` after load, the same as `freezePage()` does for captures. Any new carousel must listen for that event.
