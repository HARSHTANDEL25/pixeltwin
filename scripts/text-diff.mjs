#!/usr/bin/env node
// Text + line-wrap parity (site-cloner; idea from ogabrielalonso/website-cloner's
// content-fidelity gate, implemented independently).
//
// For one section, compares on reference vs clone:
//   1. normalised visible text, token by token (missing/extra/changed words)
//   2. per text element: the NUMBER OF RENDERED LINES (distinct line boxes from
//      Range.getClientRects()). A different wrap is the earliest, most precise
//      fidelity signal: it points at font, letter-spacing, width or font-size
//      before the pixel diff even runs, and it is immune to animation noise.
// Reused later for a data-swap gate (seeded content must render
// the same text with the same wraps).
//
// Usage:
//   node scripts/text-diff.mjs --original <url> --clone <url> --selector "css"
//        [--clone-selector css] [--viewport pc|ipad|phone|all]
// Exit 1 on any text or line-count difference.
import { VIEWPORTS, openPage, closeBrowser, gotoAndSettle, autoScroll, parseArgs, applyCaptureArgs } from "./lib.mjs";

const args = parseArgs(process.argv.slice(2));
applyCaptureArgs(args);
if (!args.original || !args.clone || !args.selector) {
  console.error('Usage: node scripts/text-diff.mjs --original <url> --clone <url> --selector "css" [--clone-selector css] [--viewport pc|all]');
  process.exit(1);
}
const vpArg = !args.viewport || args.viewport === true ? "pc" : String(args.viewport);
const vpNames = vpArg === "all" ? ["pc", "ipad", "phone"] : vpArg.split(",").map((s) => s.trim()).filter((v) => VIEWPORTS[v]);

async function capture(url, selector, viewport) {
  const { page, close } = await openPage(viewport);
  try {
    await gotoAndSettle(page, url);
    await autoScroll(page);
    return await page.evaluate((selector) => {
      const root = document.querySelector(selector);
      if (!root) return { error: `selector not found: ${selector}` };
      const visible = (el) => {
        const cs = getComputedStyle(el);
        return cs.display !== "none" && cs.visibility !== "hidden" && el.getClientRects().length > 0;
      };
      const blocks = [];
      const all = [root, ...root.querySelectorAll("*")];
      for (const el of all) {
        if (!visible(el)) continue;
        const textNodes = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
        if (!textNodes.length) continue;
        const tops = new Set();
        for (const n of textNodes) {
          const range = document.createRange();
          range.selectNodeContents(n);
          for (const r of range.getClientRects()) if (r.width > 0 && r.height > 0) tops.add(Math.round(r.top));
        }
        blocks.push({
          tag: el.tagName.toLowerCase(),
          text: textNodes.map((n) => n.textContent).join(" ").replace(/\s+/g, " ").trim(),
          lines: tops.size,
        });
      }
      return { text: (root.innerText || "").replace(/\s+/g, " ").trim(), blocks };
    }, selector);
  } finally {
    await close();
  }
}

// Minimal LCS-free token diff: report the first divergence with context.
function firstTokenDiff(a, b) {
  const ta = a.split(" ");
  const tb = b.split(" ");
  const n = Math.max(ta.length, tb.length);
  for (let i = 0; i < n; i++) {
    if (ta[i] !== tb[i]) {
      return { index: i, original: ta.slice(i, i + 8).join(" "), clone: tb.slice(i, i + 8).join(" ") };
    }
  }
  return null;
}

let failures = 0;
for (const vp of vpNames) {
  const [o, c] = await Promise.all([
    capture(args.original, args.selector, VIEWPORTS[vp]),
    capture(args.clone, args["clone-selector"] || args.selector, VIEWPORTS[vp]),
  ]);
  console.log(`\n## text @ ${vp}`);
  if (o.error || c.error) {
    console.log(`  ERROR ${o.error || ""} ${c.error || ""}`.trim());
    failures++;
    continue;
  }
  const td = firstTokenDiff(o.text, c.text);
  if (td) {
    failures++;
    console.log(`  ✗ text differs at token ${td.index}`);
    console.log(`      original: "${td.original}"`);
    console.log(`      clone:    "${td.clone}"`);
  } else {
    console.log(`  ✓ visible text identical (${o.text.split(" ").length} tokens)`);
  }
  // Align blocks by text content (order-insensitive), then compare line counts.
  const cloneByText = new Map();
  for (const b of c.blocks) {
    if (!cloneByText.has(b.text)) cloneByText.set(b.text, []);
    cloneByText.get(b.text).push(b);
  }
  let wrapDiffs = 0;
  for (const a of o.blocks) {
    const b = cloneByText.get(a.text)?.shift();
    if (!b) continue; // text mismatch already reported above
    if (a.lines !== b.lines) {
      wrapDiffs++;
      console.log(`  ✗ wrap: <${a.tag}> "${a.text.slice(0, 50)}" ${a.lines} line(s) on original vs ${b.lines} on clone (<${b.tag}>)`);
    }
  }
  if (wrapDiffs) failures += wrapDiffs;
  else console.log(`  ✓ line counts identical for ${o.blocks.length} text element(s)`);
}
await closeBrowser();
if (failures) {
  console.error(`\nTEXT CHECK FAILED: ${failures} difference(s). Wrap differences come from font file, letter-spacing, font-size or container width (in that order).`);
  process.exit(1);
}
