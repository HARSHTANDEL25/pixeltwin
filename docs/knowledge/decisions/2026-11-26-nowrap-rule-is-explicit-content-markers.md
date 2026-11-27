# No-break text is marked in content, not guessed by components (2026-11-26)

- **Decision:** `renderNowrap()` in `src/lib/text.tsx` keeps only runs that content marks with U+00A0 (no-break space) or U+2060 (word joiner) together, in a `whitespace-nowrap` span.
- **Why:** FeatureSplit's "keep every hyphenated word together" rule broke line parity in the news excerpts ("beach-bound", "sought-after"). The explicit markers matched the reference's line layout in 34 of 34 cases at all three widths.
- **Update (same day):** FeatureSlide (FeatureSplit + FeatureCarousel) now uses `renderNowrap` too, so every component follows one rule. A no-break space at the very END of a token is plain text, not a no-break run. The D-MAX BLADE entry marks `D-\u2060MAX`.
