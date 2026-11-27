# Carousel client leaf (Slick replacement)

Reference implementations: `src/components/sections/HeroCarouselSlider.tsx` and `FeatureCarouselTrack.tsx`.
- **Positions:** `0` = clone of the last slide, `1…N` = real slides, `N+1` = clone of the first. At rest, `pos = index + 1`.
- **Moving:** `goTo` is ignored while `animRef` is set. `finalize` runs on `transitionend` (property `transform`, target = track), with a timeout fallback of `duration + 50ms`.
- **Inline style** only for the track `transform` and a CSS custom property for the phone height (`max-md:h-(--x)`).
- **Drag:** pointer events, a 5 px slop, and a threshold of viewport width / 5. Suppress the click after a drag.
- **QA hook:** listen for `qa:carousel-reset`: jump to slide 1, no animation, panels active.
