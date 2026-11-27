# A child's bottom margin escaped the section root (2026-11-26, HeroCarousel)

- **What happened:** the hero's carousel div has `mb-[30px]` (15px on phone). The clone's root `section` was a plain block, so the margin collapsed through it: the section measured 500px where the reference root measures 530/660px. On the reference the root is a Bootstrap row/col (flex), which contains the margin.
- **Why it matters:** QA measures the `[data-section]` box, so the section fails the height gate even though the page layout is identical.
- **Do this instead:** when a section's last child has a bottom margin (or its first child a top margin), make the root a formatting context (`flow-root`) whenever the reference's root contains it. Compare the root's `exactHeight` in `responsive.json` with the clone's `getBoundingClientRect().height`.
