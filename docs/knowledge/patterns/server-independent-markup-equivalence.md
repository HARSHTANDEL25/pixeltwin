# Server-independent markup equivalence

When no server is available:
1. Transpile the old and new TSX with `typescript.transpileModule` (CJS, `react-jsx`) and rewrite `@/` imports.
2. Set `NODE_PATH` to the project `node_modules`.
3. Render both with `react-dom/server` `renderToStaticMarkup` for several prop variants and compare.
