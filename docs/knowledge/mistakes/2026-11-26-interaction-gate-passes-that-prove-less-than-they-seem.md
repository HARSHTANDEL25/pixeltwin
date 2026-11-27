# Interaction gate passes that prove less than they seem (2026-11-26, carousels)

- **What happened:** `scripts/interactions.mjs` clicks controls 600 ms apart. Carousels ignore clicks while a 1000 ms slide is animating (Slick `waitForAnimate`), so the second click is ignored. It still "passes", because the surface's transform is mid-animation in the before snapshot. Dot 1 is a real no-op on the default slide, so it would be flagged INERT.
- **Do this instead:**
  - Leave `data-qa-interaction` off the control that represents the default state (the hero and feature carousels both do this).
  - Give each id its own surface that genuinely moves: next → the track, prev → real slide 1, dot-N → real slide N.
  - Read the gate's ✓ marks as "something changed", not "behaviour is correct". Check behaviour with a targeted Playwright script as well.
