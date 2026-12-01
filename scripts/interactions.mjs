#!/usr/bin/env node
// Interaction gate (pixeltwin). Ported idea from ericshang98/Perfect-Web-Clone
// core/gates/interaction.py (MIT): "a visually similar but inert control fails".
//
// Builders mark every interactive control in the clone:
//   <button data-qa-interaction="faq-1" aria-expanded=…>   (the trigger)
//   <div    data-qa-controlled="faq-1">                     (what it changes)
// This script clicks each trigger (and clicks again for toggles) and asserts the
// observable state changed: aria-expanded/selected/pressed, <details open>,
// visibility/size of the controlled surface, its text or its media.
//
// Usage: node scripts/interactions.mjs --url http://127.0.0.1:3100/ [--viewport pc|ipad|phone|all]
// Exit 1 if any control is inert, or if no controls are marked while --require is set.
import { VIEWPORTS, openPage, closeBrowser, gotoAndSettle, parseArgs, applyCaptureArgs } from "./lib.mjs";

const args = parseArgs(process.argv.slice(2));
applyCaptureArgs(args);
if (!args.url) {
  console.error("Usage: node scripts/interactions.mjs --url <clone-url> [--viewport pc|all] [--require]");
  process.exit(1);
}
const vpArg = !args.viewport || args.viewport === true ? "pc" : String(args.viewport);
const vpNames = vpArg === "all" ? ["pc", "ipad", "phone"] : vpArg.split(",").map((s) => s.trim()).filter((v) => VIEWPORTS[v]);

// Observable snapshot of a trigger and its controlled surface.
const SNAPSHOT = (id) => {
  const q = (sel) => document.querySelector(sel);
  const trigger = q(`[data-qa-interaction="${CSS.escape(id)}"]`);
  const surface = q(`[data-qa-controlled="${CSS.escape(id)}"]`);
  const state = (el) => {
    if (!el) return null;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return {
      expanded: el.getAttribute("aria-expanded"),
      selected: el.getAttribute("aria-selected"),
      current: el.getAttribute("aria-current"),
      pressed: el.getAttribute("aria-pressed"),
      checked: el.getAttribute("aria-checked"),
      open: el.hasAttribute("open"),
      hidden: el.hidden || cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0,
      box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(","),
      transform: cs.transform,
      text: (el.innerText || "").replace(/\s+/g, " ").trim().slice(0, 300),
      media: [...el.querySelectorAll("img,video,source")].map((m) => m.currentSrc || m.src || "").join("|"),
    };
  };
  return { trigger: state(trigger), surface: state(surface), hasSurface: !!surface };
};

let inert = 0;
let total = 0;
for (const vp of vpNames) {
  const { page, close } = await openPage(VIEWPORTS[vp]);
  try {
    await gotoAndSettle(page, String(args.url));
    // Same determinism as the capture scripts (freezePage): park autoplaying carousels on
    // slide 0, or a dot can already be current by click time and read as "inert".
    await page.evaluate(() => window.dispatchEvent(new Event("qa:carousel-reset"))).catch(() => {});
    await page.waitForTimeout(300);
    const ids = await page.evaluate(() => [...new Set([...document.querySelectorAll("[data-qa-interaction]")].map((e) => e.getAttribute("data-qa-interaction")))]);
    console.log(`\n## interactions @ ${vp}: ${ids.length} control(s)`);
    // A trigger that is already in its target state (the current dot/tab) can't show a change
    // when clicked, so it goes to the back of the queue: by then another control has moved the
    // state away and its click is observable again. Deferred once only, so nothing loops.
    const queue = [...ids];
    const deferred = new Set();
    while (queue.length) {
      const id = queue.shift();
      const isCurrent = await page
        .locator(`[data-qa-interaction="${id}"]`)
        .first()
        .evaluate((el) => el.getAttribute("aria-current") === "true" || el.getAttribute("aria-selected") === "true")
        .catch(() => false);
      if (isCurrent && !deferred.has(id) && queue.length) {
        deferred.add(id);
        queue.push(id);
        continue;
      }
      total++;
      const loc = page.locator(`[data-qa-interaction="${id}"]`).first();
      if (!(await loc.isVisible().catch(() => false))) {
        console.log(`  - ${id}: not visible at ${vp} (skipped)`);
        continue;
      }
      const before = await page.evaluate(SNAPSHOT, id);
      await loc.click({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(600);
      const after = await page.evaluate(SNAPSHOT, id);
      const changed = JSON.stringify(before) !== JSON.stringify(after);
      if (!changed) {
        inert++;
        console.log(`  ✗ ${id}: INERT, nothing observable changed on click${before.hasSurface ? "" : " (no [data-qa-controlled] surface marked)"}`);
        continue;
      }
      // Toggle check: a second click on an expanded/open trigger should change state again.
      const isToggle = before.trigger?.expanded != null || before.trigger?.pressed != null || before.trigger?.open;
      if (isToggle) {
        await loc.click({ timeout: 3000 }).catch(() => {});
        await page.waitForTimeout(600);
        const again = await page.evaluate(SNAPSHOT, id);
        if (JSON.stringify(again) === JSON.stringify(after)) {
          inert++;
          console.log(`  ✗ ${id}: toggles open but never closes`);
          continue;
        }
      }
      console.log(`  ✓ ${id}`);
    }
  } finally {
    await close();
  }
}
await closeBrowser();
if (args.require && total === 0) {
  console.error("\nINTERACTION CHECK FAILED: no [data-qa-interaction] controls found but --require was set.");
  process.exit(1);
}
if (inert) {
  console.error(`\nINTERACTION CHECK FAILED: ${inert} inert control(s).`);
  process.exit(1);
}
