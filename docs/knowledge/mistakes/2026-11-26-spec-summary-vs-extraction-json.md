# Spec summary vs extraction JSON (2026-11-26, FeatureCarousel)

- **What happened:**
  - The spec said "dots: centred row", but the JSON has `ul{display:block;text-align:center}` with `li{display:inline-block}`.
  - The spec gave `::before` as `top:16px;left:0`, but the JSON has `bottom:-2px; margin:16px 0`.
- **Resolution:** the JSON is ground truth. Equivalent geometry is fine when you measure it to be identical: flex gave the same li x/y and ul height, and `bottom:-2px` plus the margins resolves to `top:16px`. Always report the substitution.
