# Server / client split with data-driven sections

- **A shared slide component with no hooks and no `"use client"`** (`FeatureSlide`) can be rendered by a Server Component (`FeatureSplit`) *and* imported by a client leaf (`FeatureCarouselTrack`). One markup source means one place to fix fidelity bugs.
- **A client leaf receives entries as props, so they are serialised to the browser.** Keep entries plain, serialisable typed objects. If a CMS or API ever feeds `src/lib/content`, map its responses into these types there, and never pass raw SDK objects to a client leaf.
- **Variant of a stateful child:** `active: "mount" | boolean`.
  - `"mount"` renders the existing `ActivateOnMount` leaf (standalone animate-in).
  - A boolean is controlled by the carousel.

  This kept FeatureSplit's HTML byte-identical while sharing the markup.
- **Clones for infinite wrap** carry `aria-hidden` and `inert`, and are keyed `${entry.id}-${position}`. Every copy whose logical index is current gets `data-active`, so the real slide and its clone animate together and the post-`transitionend` jump is invisible.
