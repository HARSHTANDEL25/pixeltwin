# Fidelity

- **A refactor must prove its HTML is unchanged.** Save the section's server HTML before the change, extract the `[data-section=…]` subtree after it, then `cmp`. FeatureSplit: identical, 2351 bytes.
- **Adaptive height:** add the height transition class only while a slide change is animating. The initial height and ResizeObserver updates then apply instantly, with no animation on hydrate.
- **Carousel images:** `loading="eager"` for slides that will move into view. Lazy images clipped by `overflow:hidden` can flash blank during a 1 s slide. The trade-off is that hidden mobile/desktop variants also download.
- **Unofficial pixelmatch on a dev server is not the gate.** Residuals there were JPEG-resampling edges inside photos. Only `diff.mjs` against `next start` counts.
