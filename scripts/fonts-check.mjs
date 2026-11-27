#!/usr/bin/env node
// Font parity proof (site-cloner). Computed `font-family` only says what was
// REQUESTED. This asks Chromium (CDP CSS.getPlatformFontsForNode) which font
// file actually RENDERED each text element's glyphs, on the reference and on the
// clone, and fails on any mismatch, including silent fallback to Arial for a
// missing weight or unicode-range subset. Run it before pixel-tuning a section:
// a wrong rendered font makes every other fix pointless.
//
// Usage:
//   node scripts/fonts-check.mjs --original <url> --clone <url> --selector "css"
//        [--clone-selector css] [--viewport pc|ipad|phone|all] [--max 60]
// Exit 1 on any mismatch.
import { VIEWPORTS, openPage, closeBrowser, gotoAndSettle, autoScroll, parseArgs, applyCaptureArgs } from "./lib.mjs";

const args = parseArgs(process.argv.slice(2));
applyCaptureArgs(args);
if (!args.original || !args.clone || !args.selector) {
  console.error('Usage: node scripts/fonts-check.mjs --original <url> --clone <url> --selector "css" [--clone-selector css] [--viewport pc|all] [--max 60]');
  process.exit(1);
}
const MAX = Number(args.max || 60);
const vpArg = !args.viewport || args.viewport === true ? "pc" : String(args.viewport);
const vpNames = vpArg === "all" ? ["pc", "ipad", "phone"] : vpArg.split(",").map((s) => s.trim()).filter((v) => VIEWPORTS[v]);

// Mark text-bearing elements in document order so both sides can be aligned by index.
async function renderedFonts(url, selector, viewport) {
  const { page, close } = await openPage(viewport);
  try {
    await gotoAndSettle(page, url);
    await autoScroll(page);
    await page.evaluate(() => document.fonts?.ready);
    const count = await page.evaluate(
      ({ selector, max }) => {
        const root = document.querySelector(selector);
        if (!root) return -1;
        const SKIP = new Set(["STYLE", "SCRIPT", "NOSCRIPT", "TEMPLATE", "TITLE"]);
        const visible = (el) => {
          const cs = getComputedStyle(el);
          return cs.display !== "none" && cs.visibility !== "hidden" && el.getClientRects().length > 0;
        };
        const els = [root, ...root.querySelectorAll("*")].filter(
          (el) => !SKIP.has(el.tagName) && visible(el) && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
        );
        els.slice(0, max).forEach((el, i) => el.setAttribute("data-qa-font-idx", String(i)));
        return Math.min(els.length, max);
      },
      { selector, max: MAX }
    );
    if (count < 0) return { error: `selector not found: ${selector}` };
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("DOM.enable");
    await cdp.send("CSS.enable");
    const { root } = await cdp.send("DOM.getDocument", { depth: -1 });
    const out = [];
    for (let i = 0; i < count; i++) {
      const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: `[data-qa-font-idx="${i}"]` });
      if (!nodeId) continue;
      const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
      const meta = await page.evaluate((i) => {
        const el = document.querySelector(`[data-qa-font-idx="${i}"]`);
        const cs = getComputedStyle(el);
        const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(" ").slice(0, 40);
        return { tag: el.tagName.toLowerCase(), text, weight: cs.fontWeight, style: cs.fontStyle, size: cs.fontSize };
      }, i);
      out.push({ ...meta, fonts: fonts.map((f) => `${f.postScriptName || f.familyName}${f.isCustomFont ? "" : " (system)"}`).sort() });
    }
    return { items: out };
  } finally {
    await close();
  }
}

let mismatches = 0;
for (const vp of vpNames) {
  const [o, c] = await Promise.all([
    renderedFonts(args.original, args.selector, VIEWPORTS[vp]),
    renderedFonts(args.clone, args["clone-selector"] || args.selector, VIEWPORTS[vp]),
  ]);
  console.log(`\n## fonts @ ${vp}`);
  if (o.error || c.error) {
    console.log(`  ERROR ${o.error ? "original: " + o.error : ""} ${c.error ? "clone: " + c.error : ""}`);
    mismatches++;
    continue;
  }
  const n = Math.max(o.items.length, c.items.length);
  if (o.items.length !== c.items.length) {
    console.log(`  ! text element count differs: original ${o.items.length} vs clone ${c.items.length} (alignment by order may drift)`);
  }
  for (let i = 0; i < n; i++) {
    const a = o.items[i];
    const b = c.items[i];
    const same = a && b && a.fonts.join("|") === b.fonts.join("|") && a.weight === b.weight && a.style === b.style;
    if (!same) {
      mismatches++;
      console.log(`  ✗ #${i} <${a?.tag ?? "-"}> "${a?.text ?? ""}"`);
      console.log(`      original: ${a ? `${a.fonts.join(", ")} · ${a.weight} ${a.style} ${a.size}` : "(missing)"}`);
      console.log(`      clone:    ${b ? `${b.fonts.join(", ")} · ${b.weight} ${b.style} ${b.size}` : "(missing)"}`);
    }
  }
  if (!mismatches) console.log(`  ✓ ${o.items.length} text elements render with identical font files, weights and styles`);
}
await closeBrowser();
if (mismatches) {
  console.error(`\nFONT CHECK FAILED: ${mismatches} mismatch(es). Fix fonts (src/app/fonts.ts, exact files and weights) before pixel-tuning.`);
  process.exit(1);
}
