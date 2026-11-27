#!/usr/bin/env node
// Reference screenshots for everything a builder can't see in the default capture:
//   1. every captured STATE (sections/<section>-<state>.json with a `trigger`):
//      hover / click / scroll replayed on the reference, shot at the capture's viewport
//   2. every SLIDE of a one-slide-at-a-time carousel (Slick or Swiper), at phone/iPad/PC
//
// Output: docs/design-references/<host>/<section>-<state>-<vp>.png
//         docs/design-references/<host>/<section>-slide-<n>-<vp>.png   (n = 2…N; slide 1 = the default shot)
// plus a 640px -review.png twin of each. spec-visuals.mjs embeds them in the specs.
//
// Usage:
//   node scripts/extract/state-shots.mjs [--route /] [--only hero-carousel,card-pair-offers]
//     [--no-states] [--no-slides] [--viewport pc|ipad|phone|all (slides; default all)]
//     [--hide "sel,sel"] [--accept-cookies]
//
// Each shot is clipped to the section box plus anything visible the trigger opened
// outside it (dropdowns, popovers), clipped by overflow ancestors and the viewport width.
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  VIEWPORTS,
  openPage,
  closeBrowser,
  gotoAndSettle,
  autoScroll,
  hostOf,
  parseArgs,
  applyCaptureArgs,
  writeReviewPng,
} from "../lib.mjs";

const args = parseArgs(process.argv.slice(2));
applyCaptureArgs(args);

const manifestPath = "docs/research/manifest.json";
if (!existsSync(manifestPath)) {
  console.error("No manifest: run scripts/clone.mjs or manifest.mjs init first.");
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const host = hostOf(manifest.site);
const only = typeof args.only === "string" ? new Set(args.only.split(",").map((s) => s.trim())) : null;
const routes = typeof args.route === "string" ? [args.route] : manifest.pages.map((p) => p.route);
const slideVps =
  !args.viewport || args.viewport === "all" ? ["phone", "ipad", "pc"] : String(args.viewport).split(",");
const outDir = `docs/design-references/${host}`;
const capDir = `docs/research/${host}/sections`;
mkdirSync(outDir, { recursive: true });

let shots = 0;
const failures = [];

for (const route of routes) {
  const page = manifest.pages.find((p) => p.route === route);
  if (!page) continue;
  const sections = page.sections.filter((s) => !only || only.has(s.name));
  if (!sections.length) continue;

  // ── 1. states ──
  if (!args["no-states"] && existsSync(capDir)) {
    const names = page.sections.map((s) => s.name).sort((a, b) => b.length - a.length);
    const caps = [];
    for (const f of readdirSync(capDir)) {
      if (!f.endsWith(".json")) continue;
      const stem = f.slice(0, -5);
      const owner = names.find((n) => stem.startsWith(n + "-"));
      if (!owner || (only && !only.has(owner))) continue;
      let cap;
      try {
        cap = JSON.parse(readFileSync(join(capDir, f), "utf8"));
      } catch {
        continue;
      }
      if (!cap.trigger) continue;
      const sec = page.sections.find((s) => s.name === owner);
      caps.push({ stem, sec, cap, vp: cap.viewport || "pc" });
    }
    for (const vp of [...new Set(caps.map((c) => c.vp))]) {
      const { page: pg, close } = await openPage(VIEWPORTS[vp]);
      try {
        for (const { stem, sec, cap } of caps.filter((c) => c.vp === vp)) {
          try {
            await load(pg, page.url);
            const el = pg.locator(sec.selector).first();
            await el.scrollIntoViewIfNeeded({ timeout: 5000 });
            await pg.waitForTimeout(250);
            await applyTrigger(pg, cap.trigger);
            await pg.waitForTimeout(Math.min(4000, (cap.settleMs || 300) + 250));
            await finishAnimations(pg);
            await shoot(pg, sec.selector, `${outDir}/${stem}-${vp}.png`);
          } catch (e) {
            failures.push(`${stem} @${vp}: ${e.message.split("\n")[0]}`);
          }
        }
      } finally {
        await close();
      }
    }
  }

  // ── 2. carousel slides ──
  if (!args["no-slides"]) {
    for (const vp of slideVps) {
      const { page: pg, close } = await openPage(VIEWPORTS[vp]);
      try {
        await load(pg, page.url);
        for (const sec of sections) {
          let n;
          try {
            n = await slideCount(pg, sec.selector);
          } catch {
            n = 0;
          }
          if (n < 2) continue;
          for (let i = 1; i < n; i++) {
            try {
              await goToSlide(pg, sec.selector, i);
              await pg.locator(sec.selector).first().scrollIntoViewIfNeeded({ timeout: 5000 });
              await pg.waitForTimeout(1500); // slide-in / text reveal animations
              await finishAnimations(pg);
              await shoot(pg, sec.selector, `${outDir}/${sec.name}-slide-${i + 1}-${vp}.png`);
            } catch (e) {
              failures.push(`${sec.name} slide ${i + 1} @${vp}: ${e.message.split("\n")[0]}`);
            }
          }
          await goToSlide(pg, sec.selector, 0).catch(() => {});
        }
      } finally {
        await close();
      }
    }
  }
}

await closeBrowser();
console.log(`\n✓ ${shots} reference screenshot(s) → ${outDir}/`);
if (failures.length) {
  console.log(`✗ ${failures.length} failed:\n  ${failures.join("\n  ")}`);
  process.exitCode = 1;
}

// ─────────────────────────────────────────────────────────────────────────────

async function load(pg, url) {
  await gotoAndSettle(pg, url);
  await autoScroll(pg);
  await pg.evaluate(() => window.scrollTo(0, 0));
  // Park autoplaying carousels on slide 1 (timers stay live so triggers still work).
  await pg
    .evaluate(() => {
      const $ = window.jQuery;
      if ($?.fn?.slick) {
        $(".slick-initialized").each(function () {
          try {
            $(this).slick("slickPause").slick("slickGoTo", 0, true);
          } catch {
            /* not drivable */
          }
        });
      }
      for (const el of document.querySelectorAll(".swiper, .swiper-container")) {
        const s = el.swiper;
        if (s) {
          s.autoplay?.stop?.();
          (s.params?.loop ? s.slideToLoop : s.slideTo).call(s, 0, 0);
        }
      }
    })
    .catch(() => {});
  await pg.waitForTimeout(700);
}

async function applyTrigger(pg, trigger) {
  const [kind, ...rest] = String(trigger).split(":");
  const target = rest.join(":");
  if (kind === "scroll") await pg.evaluate((y) => window.scrollTo(0, Number(y)), target || "600");
  else if (kind === "click") await pg.locator(target).first().click({ timeout: 5000 });
  else if (kind === "hover") await pg.locator(target).first().hover({ timeout: 5000 });
  else throw new Error(`unknown trigger "${trigger}"`);
}

async function finishAnimations(pg) {
  await pg
    .evaluate(() => {
      for (const a of document.getAnimations?.() || []) {
        try {
          a.finish();
        } catch {
          a.pause();
        }
      }
    })
    .catch(() => {});
}

// Real slides of a one-at-a-time carousel inside the section (0 = none / multi-item).
async function slideCount(pg, selector) {
  return pg.evaluate((sel) => {
    const root = document.querySelector(sel);
    if (!root) return 0;
    const $ = window.jQuery;
    const slick = root.matches(".slick-initialized") ? root : root.querySelector(".slick-initialized");
    if (slick && $?.fn?.slick) {
      const inst = $(slick).slick("getSlick");
      if ((inst?.options?.slidesToShow ?? 1) !== 1) return 0;
      return inst?.slideCount ?? 0;
    }
    const sw = root.matches(".swiper, .swiper-container") ? root : root.querySelector(".swiper, .swiper-container");
    const s = sw?.swiper;
    if (s) {
      if ((s.params?.slidesPerView ?? 1) !== 1) return 0;
      return s.params?.loop ? s.slides.length - (s.loopedSlides || 0) * 2 : s.slides.length;
    }
    return 0;
  }, selector);
}

async function goToSlide(pg, selector, i) {
  await pg.evaluate(
    ([sel, idx]) => {
      const root = document.querySelector(sel);
      const $ = window.jQuery;
      const slick = root.matches(".slick-initialized") ? root : root.querySelector(".slick-initialized");
      if (slick && $?.fn?.slick) return $(slick).slick("slickGoTo", idx, true);
      const sw = root.matches(".swiper, .swiper-container") ? root : root.querySelector(".swiper, .swiper-container");
      const s = sw?.swiper;
      if (s) (s.params?.loop ? s.slideToLoop : s.slideTo).call(s, idx, 0);
    },
    [selector, i],
  );
}

// Section box ∪ visible descendants that overflow it (opened dropdowns), each clipped by its
// overflow-clipping ancestors, then clamped to the viewport width and the document.
async function shoot(pg, selector, path) {
  const box = await pg.evaluate((sel) => {
    const root = document.querySelector(sel);
    if (!root) return null;
    const r0 = root.getBoundingClientRect();
    let { left, top, right, bottom } = r0;
    for (const el of root.querySelectorAll("*")) {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility !== "visible" || Number(cs.opacity) === 0) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      if (r.left >= r0.left && r.right <= r0.right && r.top >= r0.top && r.bottom <= r0.bottom) continue;
      let c = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
      for (let a = el.parentElement; a && c.right > c.left && c.bottom > c.top; a = a.parentElement) {
        const acs = getComputedStyle(a);
        if (/(hidden|clip|auto|scroll)/.test(acs.overflowX + acs.overflowY)) {
          const ar = a.getBoundingClientRect();
          c = {
            left: Math.max(c.left, ar.left),
            top: Math.max(c.top, ar.top),
            right: Math.min(c.right, ar.right),
            bottom: Math.min(c.bottom, ar.bottom),
          };
        }
        if (a === document.body) break;
      }
      if (c.right - c.left < 1 || c.bottom - c.top < 1) continue;
      left = Math.min(left, c.left);
      top = Math.min(top, c.top);
      right = Math.max(right, c.right);
      bottom = Math.max(bottom, c.bottom);
    }
    left = Math.max(0, left);
    right = Math.min(document.documentElement.clientWidth, right);
    return { x: left + scrollX, y: Math.max(0, top + scrollY), width: right - left, height: bottom - Math.max(top, -scrollY) };
  }, selector);
  if (!box || box.width < 1 || box.height < 1) throw new Error("section not visible");
  await pg.screenshot({
    path,
    fullPage: true,
    clip: { x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width), height: Math.round(box.height) },
  });
  writeReviewPng(path, path.replace(/\.png$/, "-review.png"));
  shots++;
  console.log(`  ✓ ${path}`);
}
