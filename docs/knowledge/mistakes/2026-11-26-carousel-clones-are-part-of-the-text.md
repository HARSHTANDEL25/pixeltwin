# Carousel clones are part of the section's text (2026-11-26, FeatureCarousel)

- **What happened:** feature-carousel passed pixels at 100% but failed text-diff. Slick renders 1 clone before the slides and a clone of EVERY slide after them (7 slides for 3). Our track rendered 1 + 3 + 1, so after the real slides the clone showed the dot labels "1 2 3" where the reference still had the "FOOTBALL AUSTRALIA…" clone text.
- **Why it matters:** clones are invisible, so only text-diff catches it. The hero builder copied Slick's measured clone order and passed; the feature-carousel builder simplified it and failed.
- **Do this instead:** count the reference's `.slick-slide` and `.slick-cloned` nodes and reproduce that exact sequence: `[last, ...slides, ...slides]` for Slick with `slidesToShow: 1` and `infinite`. Specs for any carousel should state the measured clone count.
