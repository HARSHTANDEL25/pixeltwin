#!/usr/bin/env node
// Component cleanliness + data-driven gate (site-cloner).
// Cleanliness rules adapted from ericshang98/Perfect-Web-Clone core/gates/cleanliness.py (MIT);
// data-driven rules are our own. Runs in `npm run check`.
//
// Usage: node scripts/lint-components.mjs [dir=src/components]
// Exit 1 on any error.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.argv[2] || "src/components";
const MAX_INLINE_STYLE = 400; // chars inside style={{ ... }}

const files = [];
(function walk(dir) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(tsx|jsx)$/.test(e)) files.push(p);
  }
})(ROOT);

// Brace-depth scan for style={{ ... }} bodies.
function inlineStyleBodies(src) {
  const out = [];
  let i = 0;
  while ((i = src.indexOf("style={{", i)) !== -1) {
    let depth = 0;
    let j = i + "style={".length;
    for (; j < src.length; j++) {
      if (src[j] === "{") depth++;
      else if (src[j] === "}") {
        depth--;
        if (depth === 0) break;
      }
    }
    out.push({ at: i, body: src.slice(i, j + 1) });
    i = j;
  }
  return out;
}

const lineOf = (src, idx) => src.slice(0, idx).split("\n").length;
let errors = 0;
let warnings = 0;

for (const f of files) {
  const src = readFileSync(f, "utf8");
  const rel = relative(process.cwd(), f).replace(/\\/g, "/");
  const isSection = /\/sections\//.test(rel);
  const report = (level, idx, msg) => {
    const line = idx == null ? "" : `:${lineOf(src, idx)}`;
    console.log(`${level === "error" ? "✗" : "!"} ${rel}${line}  ${msg}`);
    if (level === "error") errors++;
    else warnings++;
  };

  // --- cleanliness (no CSS dumps: Tailwind tokens/utilities only) ---
  for (const m of src.matchAll(/<style[\s>]/g)) report("error", m.index, "<style> tag: put styles in Tailwind classes or globals.css tokens");
  for (const s of inlineStyleBodies(src)) {
    if (s.body.length > MAX_INLINE_STYLE) report("error", s.at, `inline style object ${s.body.length} chars (> ${MAX_INLINE_STYLE}): CSS dump, convert to classes`);
  }
  for (const m of src.matchAll(/className="[^"]*:[^"]*;[^"]*"/g)) report("error", m.index, "className contains raw CSS declarations");

  // --- data-driven (content comes from props) ---
  for (const m of src.matchAll(/dangerouslySetInnerHTML/g)) report("error", m.index, "dangerouslySetInnerHTML: HTML blobs can't be edited as data; render structured props");
  for (const m of src.matchAll(/\b(?:src|href)=["']https?:\/\//g)) report("error", m.index, "hard-coded remote URL: assets/links must come from props (content layer)");
  for (const m of src.matchAll(/\bhref=["']#["']/g)) report("warn", m.index, 'placeholder href="#": use the real link from content');

  if (isSection) {
    // JSX text with letters directly in markup = hardcoded copy. Content must be props.
    // Matches >Some words< outside of {expressions}; ignores whitespace and punctuation-only.
    for (const m of src.matchAll(/>\s*([^<>{}\n]*[A-Za-z]{2,}[^<>{}\n]*)\s*</g)) {
      const text = m[1].trim();
      if (!text || /^(?:&[a-z]+;|\s)+$/.test(text)) continue;
      report("error", m.index, `hard-coded copy in a section component: "${text.slice(0, 40)}" (move to src/data + props)`);
    }
    // Hard-coded alt text
    for (const m of src.matchAll(/\balt=["']([^"']+)["']/g)) report("error", m.index, `hard-coded alt "${m[1].slice(0, 30)}": alt text is content`);
  }
}

console.log(`\n${files.length} component file(s) · ${errors} error(s) · ${warnings} warning(s)`);
process.exit(errors ? 1 : 0);
