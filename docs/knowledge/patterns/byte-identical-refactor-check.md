# Byte-identical refactor check

1. `curl -s <dev>/ > before.html` before editing.
2. Extract the `<section data-section="name">…</section>` subtree by counting `<section` depth, then `cmp` before and after.
