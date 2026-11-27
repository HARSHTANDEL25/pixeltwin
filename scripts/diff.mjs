#!/usr/bin/env node
// Scored visual diff: original vs clone. Three modes:
//
// File mode:    node scripts/diff.mjs --a original.png --b clone.png [--out diff.png]
// Live mode:    node scripts/diff.mjs --original <url> --clone <url> [--selector css]
//                 [--clone-selector css] [--viewport pc|ipad|phone|all|pc,phone] [--name hero]
// Batched mode: node scripts/diff.mjs --original <url> --clone <url> --viewport all
//                 --section hero=section.hero --section features=#features
//                 (or --route / to pull every section of that route from the manifest)
//
// Triage mode:  node scripts/diff.mjs --original <url> --clone <url> --route /
//                 --triage --viewport all
//               Whole-page diff FIRST per viewport; a passing viewport (match +
//               every band ≥ threshold, heights agree) skips its per-section
//               diffs entirely, a failing one per-section-diffs ONLY the
//               sections overlapping the failing bands. Sections it never
//               touched get an inferred score (worst overlapping page band).
//               This is the default QA sweep — a good clone costs 2 loads per
//               viewport instead of 2 + 2×N.
//
// Batched mode loads each side ONCE per viewport and screenshots every section
// from that load — an 8-section sweep costs 6 page loads instead of 48. Use it
// when you want individual scores for every section regardless of page result;
// fix iterations should stay single-section.
//
// The original side of a live/batched run is cached: a PNG + .meta.json sidecar
// under docs/research/qa/ is reused when the url/selector/viewport match and the
// shot is <24h old, so fix iterations only re-render the clone. --fresh-original
// forces a re-shoot (use it if the live site itself changed mid-run).
//
// --selector applies to both sides; --clone-selector overrides it for the clone
// when your component's markup uses different hooks than the target's. Batched
// mode applies each section's selector to both sides (fall back to single mode
// for per-side selector overrides).
// --viewport takes one name, a comma list, or "all" (= pc,ipad,phone). Default: pc.
//
// Prints ONE JSON object to stdout:
//   live/file:  { name, viewports: { pc: {...}, ipad: {...} } }
//   batched:    { route, sections: { hero: { viewports: {...} }, ... } }
// Each viewport carries a 10-band breakdown so the caller learns WHERE the
// mismatch lives, not just how much of it there is.
// Exit code 1 if ANY result fails the pixel-perfect gate (see gate()): match ≥99.5% ex-noise,
// every band ≥98%, |height delta| ≤1px, equal width, original noise ≤1%. Tunable via
// --threshold --min-band --max-height-delta --pm-threshold --max-noise; --no-noise skips the
// second original capture (noise floor).
// Live-mode artifacts land in docs/research/qa/.
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from "node:fs";
import { PNG } from "pngjs";
import pixelmatch from "pixelmatch";
import {
  VIEWPORTS,
  openPage,
  closeBrowser,
  gotoAndSettle,
  autoScroll,
  freezePage,
  shootSectionsFromFullPage,
  writeReviewPng,
  reviewPathFor,
  slugify,
  parseArgs,
  toList,
  applyCaptureArgs,
} from "./lib.mjs";
import { selfReport, findPage, findSection, advanceStage, updatePageStatus } from "./manifest-lib.mjs";

const args = parseArgs(process.argv.slice(2));
applyCaptureArgs(args); // --hide "sel,sel" / --accept-cookies (site-cloner)

const DIR = "docs/research/qa";
const ORIGINAL_FRESH_MS = 24 * 3600 * 1000;

// Pixel-perfect gate defaults (site-cloner). Override per run only with a
// written reason in the QA report — never to make a failing section pass.
const num = (v, d) => (v === undefined || v === true ? d : Number(v));
const THRESHOLD = num(args.threshold, 99.5); // % match per section/page, noise excluded
const MIN_BAND = num(args["min-band"], 98); // % — no tenth of the image may fall below this
const MAX_HEIGHT_DELTA = num(args["max-height-delta"], 1); // px
const PM_THRESHOLD = num(args["pm-threshold"], 0.1); // pixelmatch per-pixel colour threshold
const MAX_NOISE_PCT = num(args["max-noise"], 1); // % of the original that may differ between two captures
const NOISE = !args["no-noise"]; // capture the original twice to build a noise mask

// ---------------------------------------------------------------------------
// Original-side shot cache. The original site never changes between QA fix
// iterations, so re-rendering it every time was pure waste. The sidecar (not
// the filename) is the invalidation key — it catches a reused --name pointing
// at a different url/selector/viewport.
// ---------------------------------------------------------------------------
const metaPathFor = (pngPath) => pngPath.replace(/\.png$/, ".meta.json");

function originalCached(pngPath, url, viewport, selector) {
  if (args["fresh-original"]) return false;
  try {
    const m = JSON.parse(readFileSync(metaPathFor(pngPath), "utf8"));
    return (
      existsSync(pngPath) &&
      m.url === url &&
      (m.selector || null) === (selector || null) &&
      m.viewport?.width === viewport.width &&
      m.viewport?.height === viewport.height &&
      Date.now() - m.capturedAt < ORIGINAL_FRESH_MS
    );
  } catch {
    return false;
  }
}

function writeOriginalMeta(pngPath, url, viewport, selector, frac = null) {
  writeFileSync(
    metaPathFor(pngPath),
    JSON.stringify({ url, selector: selector || null, viewport, capturedAt: Date.now(), ...(frac ? { frac } : {}) }, null, 2) + "\n"
  );
}

// Noise-floor companion capture of the ORIGINAL (separate context). With
// --no-noise any stale companion is deleted so it can't produce a wrong mask.
function companion(pathA) {
  return pathA.replace(/-original\.png$/, "-original-b.png");
}
function dropCompanion(pathA) {
  rmSync(companion(pathA), { force: true });
}

// Sub-pixel phase matching (site-cloner). A section on the reference page sits
// at a fractional page offset inherited from everything above it (e.g. y=1701.59).
// Rendered in isolation, the clone sits at an integer offset, so the browser
// resamples images and re-antialiases every glyph: an identical component can
// score ~90%. `shoot()` measures the element's fractional page offset; for the
// clone, `applyOffset` nudges the element by the reference's fraction with
// position:relative (layout-level, no transform) so both rasterise at the same
// sub-pixel phase. The component is untouched; the offset is printed and stored.
// Disable with --no-phase-match.
const PHASE_MATCH = !args["no-phase-match"];

async function shoot(url, path, viewport, selector, { applyOffset = null } = {}) {
  const { page, close } = await openPage(viewport);
  let frac = null;
  try {
    await gotoAndSettle(page, url);
    // Full-page shots must include lazy content; section shots need only the section.
    await autoScroll(page, { force: !selector });
    await freezePage(page); // deterministic pixels: no animations, paused videos
    if (selector) {
      const loc = page.locator(selector).first();
      if (applyOffset && (applyOffset.x || applyOffset.y)) {
        await loc.evaluate((el, o) => {
          const r = el.getBoundingClientRect();
          const cur = { x: (r.left + scrollX) % 1, y: (r.top + scrollY) % 1 };
          const dx = +(o.x - cur.x).toFixed(3);
          const dy = +(o.y - cur.y).toFixed(3);
          if (getComputedStyle(el).position === "static") el.style.position = "relative";
          el.style.left = `${dx}px`;
          el.style.top = `${dy}px`;
        }, applyOffset);
      }
      await loc.scrollIntoViewIfNeeded();
      frac = await loc.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return { x: +((r.left + scrollX) % 1).toFixed(3), y: +((r.top + scrollY) % 1).toFixed(3) };
      });
      await loc.screenshot({ path, animations: "disabled", caret: "hide" });
    } else {
      await page.screenshot({ path, fullPage: true, animations: "disabled", caret: "hide" });
    }
  } finally {
    await close();
  }
  return { path, frac };
}

function readOriginalFrac(pngPath) {
  try {
    return JSON.parse(readFileSync(metaPathFor(pngPath), "utf8")).frac || null;
  } catch {
    return null;
  }
}

// Whole-page shot for triage mode; optionally measures each selector's page-Y
// box from the same load, so failing diff bands can be mapped to the sections
// that occupy them without any extra navigation.
async function shootPageWithBoxes(url, path, viewport, selectors = null) {
  const { page, close } = await openPage(viewport);
  try {
    await gotoAndSettle(page, url);
    await autoScroll(page, { force: true });
    await freezePage(page);
    await page.screenshot({ path, fullPage: true, animations: "disabled", caret: "hide" });
    if (!selectors) return null;
    return await page.evaluate((sels) => {
      window.scrollTo(0, 0);
      const out = {};
      for (const sel of sels) {
        const el = document.querySelector(sel);
        if (!el) {
          out[sel] = null;
          continue;
        }
        const r = el.getBoundingClientRect();
        out[sel] = { y: Math.round(r.y + scrollY), h: Math.round(r.height) };
      }
      return out;
    }, selectors);
  } finally {
    await close();
  }
}

// Batched capture: one load, one forced scroll, one freeze — then every section
// cropped out of ONE full-page screenshot (pixel-identical to a per-section
// locator chain, minus N scroll+shoot round-trips). A section the crop can't
// produce falls back to a locator shot inside the helper; anything neither
// path captures is reported and skipped, not fatal.
async function shootSectionsOnce(url, viewport, sections, pathFor) {
  const { page, close } = await openPage(viewport);
  const captured = {};
  try {
    await gotoAndSettle(page, url);
    await autoScroll(page, { force: true });
    await freezePage(page);
    const { failed } = await shootSectionsFromFullPage(page, sections, {
      pathFor: (s) => pathFor(s.name),
      review: false, // QA captures feed pixelmatch, not eyes
    });
    for (const { name } of sections) captured[name] = !failed.includes(name);
    for (const name of failed) console.error(`  ! section shot failed: ${name} @ ${viewport.width}px`);
  } finally {
    await close();
  }
  return captured;
}

const BAND_COUNT = 10;

// Compare two PNGs (union-padded, see below). The diff runs once per horizontal band instead of once overall:
// band-level numbers tell the caller WHICH tenth of the page drifted, and the
// total is the sum of the bands so both numbers always agree — a separate
// whole-image pass could disagree slightly at band seams, where pixelmatch's
// anti-aliasing detection loses its vertical neighbors.
//
// site-cloner change (pixel-perfect gate): images are PADDED to their UNION
// size instead of cropped to the shared area. Cropping let a clone that is 60px
// short (missing content / wrong spacing) still score ~99%. Each side is padded
// with a different opaque colour (A magenta, B cyan) so padded area can never
// "match" itself — every missing pixel counts against the score (dittu's
// union-size approach). A second, strict pass (threshold 0, anti-aliasing
// included) is reported as `strictMatch` alongside the gate score.
function padTo(img, width, height, [r, g, b]) {
  if (img.width === width && img.height === height) return img;
  const out = new PNG({ width, height });
  for (let i = 0; i < out.data.length; i += 4) {
    out.data[i] = r;
    out.data[i + 1] = g;
    out.data[i + 2] = b;
    out.data[i + 3] = 255;
  }
  PNG.bitblt(img, out, 0, 0, img.width, img.height, 0, 0);
  return out;
}

// Noise floor (site-cloner, own implementation): when a second capture of the
// ORIGINAL exists (`*-original-b.png`, shot in a separate context), pixels that
// differ between the two original captures are live noise (clocks, rotating
// logos, video frames). That mask is dilated by 2px and excluded from
// `matchExNoise`. If the original itself is >1% noisy the result is flagged
// `unstable` — freeze more or --hide the widget; it can never pass as-is.
const noisePathFor = (pathA) => pathA.replace(/-original\.png$/, "-original-b.png");

function noiseMask(imgA, pathA2, width, height) {
  if (!existsSync(pathA2)) return null;
  const imgA2 = padTo(PNG.sync.read(readFileSync(pathA2)), width, height, [255, 0, 255]); // same fill as A: padding is not noise
  const out = new PNG({ width, height });
  pixelmatch(imgA.data, imgA2.data, out.data, width, height, { threshold: PM_THRESHOLD, diffMask: true, diffColor: [255, 0, 0], aaColor: [0, 0, 0], alpha: 0 });
  const raw = new Uint8Array(width * height);
  for (let i = 0; i < raw.length; i++) if (out.data[i * 4 + 3] === 255 && out.data[i * 4] === 255) raw[i] = 1;
  // dilate by 2px
  const mask = new Uint8Array(width * height);
  const R = 2;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!raw[y * width + x]) continue;
      for (let dy = -R; dy <= R; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= height) continue;
        for (let dx = -R; dx <= R; dx++) {
          const xx = x + dx;
          if (xx >= 0 && xx < width) mask[yy * width + xx] = 1;
        }
      }
    }
  }
  return mask;
}

function compare(pathA, pathB, outPath) {
  const rawA = PNG.sync.read(readFileSync(pathA));
  const rawB = PNG.sync.read(readFileSync(pathB));
  const width = Math.max(rawA.width, rawB.width);
  const height = Math.max(rawA.height, rawB.height);
  const imgA = padTo(rawA, width, height, [255, 0, 255]);
  const imgB = padTo(rawB, width, height, [0, 255, 255]);
  const mask = noiseMask(imgA, noisePathFor(pathA), width, height);

  const diffImg = new PNG({ width, height });
  const bands = [];
  let mismatched = 0;
  let strictMismatched = 0;
  let exNoiseMismatched = 0;
  for (let i = 0; i < BAND_COUNT; i++) {
    const y0 = Math.floor((height * i) / BAND_COUNT);
    const y1 = i === BAND_COUNT - 1 ? height : Math.floor((height * (i + 1)) / BAND_COUNT);
    const bandH = y1 - y0;
    const label = { band: `${i * 10}-${(i + 1) * 10}%`, yRange: `${y0}-${y1}px` };
    if (bandH <= 0) {
      // Image shorter than 10px: report the empty band as perfect instead of
      // handing pixelmatch a zero-height buffer.
      bands.push({ ...label, match: 100 });
      continue;
    }
    const sliceA = new PNG({ width, height: bandH });
    const sliceB = new PNG({ width, height: bandH });
    const sliceDiff = new PNG({ width, height: bandH });
    PNG.bitblt(imgA, sliceA, 0, y0, width, bandH, 0, 0);
    PNG.bitblt(imgB, sliceB, 0, y0, width, bandH, 0, 0);
    const bandMismatch = pixelmatch(sliceA.data, sliceB.data, sliceDiff.data, width, bandH, { threshold: PM_THRESHOLD });
    // Reassemble the band diffs into one full-size diff image at their offsets,
    // so the artifact looks identical to a single whole-image pass.
    PNG.bitblt(sliceDiff, diffImg, 0, 0, width, bandH, 0, y0);
    mismatched += bandMismatch;
    strictMismatched += pixelmatch(sliceA.data, sliceB.data, null, width, bandH, { threshold: 0, includeAA: true });

    let bandExNoise = bandMismatch;
    if (mask) {
      const m = new PNG({ width, height: bandH });
      pixelmatch(sliceA.data, sliceB.data, m.data, width, bandH, { threshold: PM_THRESHOLD, diffMask: true, diffColor: [255, 0, 0], aaColor: [0, 0, 0], alpha: 0 });
      bandExNoise = 0;
      for (let p = 0, n = width * bandH; p < n; p++) {
        if (m.data[p * 4 + 3] === 255 && m.data[p * 4] === 255 && !mask[(y0 * width) + p]) bandExNoise++;
      }
    }
    exNoiseMismatched += bandExNoise;
    bands.push({ ...label, match: Number((100 - (bandExNoise / (width * bandH)) * 100).toFixed(2)) });
  }
  const total = width * height;
  if (outPath) writeFileSync(outPath, PNG.sync.write(diffImg));
  let noisePct = null;
  if (mask) {
    let n = 0;
    for (let i = 0; i < mask.length; i++) n += mask[i];
    noisePct = Number(((n / total) * 100).toFixed(2));
  }
  const r = {
    match: Number((100 - (mismatched / total) * 100).toFixed(2)),
    matchExNoise: Number((100 - (exNoiseMismatched / total) * 100).toFixed(2)),
    strictMatch: Number((100 - (strictMismatched / total) * 100).toFixed(2)),
    noisePct,
    unstable: noisePct !== null && noisePct > MAX_NOISE_PCT,
    mismatchedPixels: mismatched,
    width,
    height,
    originalWidth: rawA.width,
    cloneWidth: rawB.width,
    originalHeight: rawA.height,
    cloneHeight: rawB.height,
    widthDelta: rawB.width - rawA.width,
    heightDelta: rawB.height - rawA.height,
    diffImage: outPath || null,
    bands,
  };
  return gate(r);
}

// The pixel-perfect gate. ONE definition used by every mode, the manifest and
// --threshold exit codes. Defaults: score ≥99.5% (noise excluded), every band
// ≥98%, height within 1px, identical width, original stable (noise ≤1%).
function gate(r) {
  const reasons = [];
  if (r.matchExNoise < THRESHOLD) reasons.push(`match ${r.matchExNoise}% < ${THRESHOLD}%`);
  const lowBands = r.bands.filter((b) => b.match < MIN_BAND);
  if (lowBands.length) reasons.push(`band(s) < ${MIN_BAND}%: ${lowBands.map((b) => `${b.band}=${b.match}%`).join(", ")}`);
  if (Math.abs(r.heightDelta) > MAX_HEIGHT_DELTA) reasons.push(`height delta ${r.heightDelta}px (max ±${MAX_HEIGHT_DELTA}px)`);
  if (r.widthDelta !== 0) reasons.push(`width delta ${r.widthDelta}px`);
  if (r.unstable) reasons.push(`original unstable: ${r.noisePct}% noise > ${MAX_NOISE_PCT}% — freeze/--hide the live widget`);
  r.pass = reasons.length === 0;
  r.failReasons = reasons;
  return r;
}

// --section name=css (repeatable) plus --route </r> (reads the manifest).
function parseSections() {
  const out = [];
  for (const item of toList(args.section).map(String)) {
    const eq = item.indexOf("=");
    if (eq < 1) {
      console.error(`Bad --section "${item}" — use --section name=css-selector`);
      process.exit(1);
    }
    out.push({ name: slugify(item.slice(0, eq).trim()), selector: item.slice(eq + 1).trim() });
  }
  if (args.route && args.route !== true) {
    let manifest;
    try {
      manifest = JSON.parse(readFileSync("docs/research/manifest.json", "utf8"));
    } catch {
      console.error("No readable docs/research/manifest.json — --route needs an initialized manifest");
      process.exit(1);
    }
    const p = manifest.pages.find((p) => p.route === args.route);
    if (!p) {
      console.error(`Route ${args.route} not in manifest. Routes: ${manifest.pages.map((p) => p.route).join(", ")}`);
      process.exit(1);
    }
    for (const s of p.sections) {
      const name = slugify(s.name);
      if (!out.some((o) => o.name === name)) out.push({ name, selector: s.selector });
    }
  }
  return out;
}

function parseViewports() {
  const vpArg = !args.viewport || args.viewport === true ? "pc" : String(args.viewport);
  const vpNames = vpArg === "all" ? ["pc", "ipad", "phone"] : vpArg.split(",").map((s) => s.trim()).filter(Boolean);
  const unknown = vpNames.filter((v) => !VIEWPORTS[v]);
  if (!vpNames.length || unknown.length) {
    console.error(`Unknown viewport(s): ${unknown.join(", ") || vpArg} — use ${Object.keys(VIEWPORTS).join(", ")}, a comma list, or "all"`);
    process.exit(1);
  }
  return vpNames;
}

let output; // final stdout JSON
const flat = []; // [scope, viewportName, result] for the stderr summary + threshold

// Manifest self-report shared by batched and triage modes: record per-viewport
// scores and advance qa_passed when all three viewports clear the threshold.
function reportScores(route, sections, sectionResults, vpNames) {
  if (!route) return;
  let scored = 0, passed = 0;
  selfReport((m) => {
    const p = findPage(m, route);
    if (!p) return false;
    let changed = false;
    for (const s of sections) {
      const sec = findSection(p, s.name);
      if (!sec) continue;
      for (const vp of vpNames) {
        const r = sectionResults[s.name]?.viewports[vp];
        if (r && !r.error && typeof r.match === "number") {
          sec.scores[vp] = r.matchExNoise ?? r.match;
          sec.gate = { ...(sec.gate || {}), [vp]: r.pass === true };
          changed = true;
          scored++;
        }
      }
      if (["pc", "ipad", "phone"].every((v) => sec.gate?.[v] === true)) {
        if (advanceStage(sec, "qa_passed")) passed++;
        changed = true;
      }
    }
    if (changed) updatePageStatus(p);
    return changed;
  });
  if (scored) console.error(`  ✓ manifest: ${scored} score(s) recorded${passed ? `, ${passed} section(s) → qa_passed` : ""}`);
}

if (args.original && args.clone) {
  const vpNames = parseViewports();
  mkdirSync(DIR, { recursive: true });
  const sections = parseSections();

  if (args.triage && sections.length) {
    // ── Triage mode: whole-page first, sections only where the page fails ──
    // A passing viewport (match ≥ threshold, every band ≥ threshold, heights
    // agree) proves its sections without N per-section diffs. A failing one
    // names the bands that failed; only sections overlapping those bands get
    // individually diffed. Untouched sections receive an inferred score (the
    // worst page band they overlap) so the manifest still fills in.
    const thr = THRESHOLD;
    const routeSlug = slugify(String(args.route || "page"));
    const sectionResults = {};
    for (const s of sections) sectionResults[s.name] = { viewports: {} };
    const triage = {};

    await Promise.all(
      vpNames.map(async (vp) => {
        const viewport = VIEWPORTS[vp];
        const origPath = `${DIR}/page-${routeSlug}-${vp}-original.png`;
        const clonePath = `${DIR}/page-${routeSlug}-${vp}-clone.png`;
        const cloneJob = shootPageWithBoxes(args.clone, clonePath, viewport, sections.map((s) => s.selector));
        let origJob = Promise.resolve();
        if (originalCached(origPath, args.original, viewport, null)) {
          console.error(`  reusing cached original page shot [${vp}]`);
        } else {
          origJob = Promise.all([
            shootPageWithBoxes(args.original, origPath, viewport),
            NOISE ? shootPageWithBoxes(args.original, companion(origPath), viewport) : dropCompanion(origPath),
          ]).then(() => writeOriginalMeta(origPath, args.original, viewport, null));
        }
        const [boxes] = await Promise.all([cloneJob, origJob]);
        const r = compare(origPath, clonePath, `${DIR}/page-${routeSlug}-${vp}-diff.png`);
        flat.push([`page${args.route && args.route !== true ? args.route : ""}`, vp, r]);

        const heightOk = Math.abs(r.heightDelta) <= MAX_HEIGHT_DELTA && r.widthDelta === 0;
        const bandY = (i) => [
          Math.floor((r.height * i) / BAND_COUNT),
          i === BAND_COUNT - 1 ? r.height : Math.floor((r.height * (i + 1)) / BAND_COUNT),
        ];
        const failing = r.bands.map((b, i) => ({ ...b, i })).filter((b) => b.match < thr);
        const pass = r.pass;

        const overlapsFailing = (sel) => {
          const box = boxes?.[sel];
          // Not locatable — or matching a zero-height element (Next.js injects
          // empty divs at the top of <body>, so a positional selector can hit
          // one) — means the box proves nothing: don't guess, diff the section.
          if (!box || box.h < 1) return true;
          return failing.some((b) => {
            const [y0, y1] = bandY(b.i);
            return box.y < y1 && box.y + box.h > y0;
          });
        };
        // Failing gate with no band below thr (height/width/noise failure) → diff every section.
        const need = pass ? [] : failing.length ? sections.filter((s) => overlapsFailing(s.selector)) : sections;
        triage[vp] = { page: r, pass, heightOk, failingBands: failing.map((b) => b.band), sectionsDiffed: need.map((s) => s.name) };

        const needNames = new Set(need.map((s) => s.name));
        for (const s of sections) {
          if (needNames.has(s.name)) continue;
          const box = boxes?.[s.selector];
          if (!box || box.h < 1) continue;
          const overlapped = r.bands.filter((_, i) => {
            const [y0, y1] = bandY(i);
            return box.y < y1 && box.y + box.h > y0;
          });
          if (!overlapped.length) continue;
          const worstBand = Math.min(...overlapped.map((b) => b.match));
          sectionResults[s.name].viewports[vp] = {
            match: worstBand,
            pass: worstBand >= thr,
            inferred: "worst overlapping page band",
          };
        }

        if (need.length) {
          const origPathFor = (n) => `${DIR}/${n}-${vp}-original.png`;
          const jobs = [shootSectionsOnce(args.clone, viewport, need, (n) => `${DIR}/${n}-${vp}-clone.png`)];
          const missing = need.filter((s) => !originalCached(origPathFor(s.name), args.original, viewport, s.selector));
          if (missing.length) {
            jobs.push(
              shootSectionsOnce(args.original, viewport, need, origPathFor).then((captured) => {
                for (const s of need) {
                  if (captured[s.name]) writeOriginalMeta(origPathFor(s.name), args.original, viewport, s.selector);
                }
              })
            );
            if (NOISE) jobs.push(shootSectionsOnce(args.original, viewport, need, (n) => companion(origPathFor(n))));
            else need.forEach((s) => dropCompanion(origPathFor(s.name)));
          }
          await Promise.all(jobs);
          for (const s of need) {
            const a = origPathFor(s.name);
            const b = `${DIR}/${s.name}-${vp}-clone.png`;
            if (!existsSync(a) || !existsSync(b)) {
              sectionResults[s.name].viewports[vp] = { error: `missing ${!existsSync(a) ? "original" : "clone"} shot` };
              flat.push([s.name, vp, null]);
              continue;
            }
            const sr = compare(a, b, `${DIR}/${s.name}-${vp}-diff.png`);
            sectionResults[s.name].viewports[vp] = sr;
            flat.push([s.name, vp, sr]);
          }
        }
      })
    );
    await closeBrowser();
    output = { route: args.route && args.route !== true ? args.route : null, triage, sections: sectionResults };
    reportScores(output.route, sections, sectionResults, vpNames);
  } else if (sections.length) {
    // Batched mode: per (side × viewport) ONE load covers every section. All six
    // loads run concurrently on the shared browser.
    await Promise.all(
      vpNames.flatMap((vp) => {
        const origPathFor = (n) => `${DIR}/${n}-${vp}-original.png`;
        const jobs = [
          shootSectionsOnce(args.clone, VIEWPORTS[vp], sections, (n) => `${DIR}/${n}-${vp}-clone.png`),
        ];
        const missing = sections.filter((s) => !originalCached(origPathFor(s.name), args.original, VIEWPORTS[vp], s.selector));
        if (missing.length) {
          // Re-shoot ALL sections from the one load (marginal cost ~0) so every
          // sidecar carries the same capture time.
          jobs.push(
            shootSectionsOnce(args.original, VIEWPORTS[vp], sections, origPathFor).then((captured) => {
              for (const s of sections) {
                if (captured[s.name]) writeOriginalMeta(origPathFor(s.name), args.original, VIEWPORTS[vp], s.selector);
              }
            })
          );
          if (NOISE) jobs.push(shootSectionsOnce(args.original, VIEWPORTS[vp], sections, (n) => companion(origPathFor(n))));
          else sections.forEach((s) => dropCompanion(origPathFor(s.name)));
        } else {
          console.error(`  reusing ${sections.length} cached original shots [${vp}]`);
        }
        return jobs;
      })
    );
    await closeBrowser();
    const sectionResults = {};
    for (const s of sections) {
      sectionResults[s.name] = { viewports: {} };
      for (const vp of vpNames) {
        const a = `${DIR}/${s.name}-${vp}-original.png`;
        const b = `${DIR}/${s.name}-${vp}-clone.png`;
        if (!existsSync(a) || !existsSync(b)) {
          sectionResults[s.name].viewports[vp] = { error: `missing ${!existsSync(a) ? "original" : "clone"} shot` };
          flat.push([s.name, vp, null]);
          continue;
        }
        const r = compare(a, b, `${DIR}/${s.name}-${vp}-diff.png`);
        sectionResults[s.name].viewports[vp] = r;
        flat.push([s.name, vp, r]);
      }
    }
    output = { route: args.route && args.route !== true ? args.route : null, sections: sectionResults };
    reportScores(output.route, sections, sectionResults, vpNames);
  } else {
    // Single live mode. The original is shot FIRST (or read from cache) so the clone
    // can be phase-matched to the original's sub-pixel offset (see shoot()).
    const name = args.name || slugify(args.selector || "page");
    const phase = {};
    await Promise.all(
      vpNames.map(async (vp) => {
        const origPath = `${DIR}/${name}-${vp}-original.png`;
        let frac = null;
        if (originalCached(origPath, args.original, VIEWPORTS[vp], args.selector) && (!args.selector || readOriginalFrac(origPath))) {
          console.error(`  reusing original ${name}-${vp}-original.png`);
          frac = readOriginalFrac(origPath);
        } else {
          const jobs = [shoot(args.original, origPath, VIEWPORTS[vp], args.selector)];
          if (NOISE) jobs.push(shoot(args.original, companion(origPath), VIEWPORTS[vp], args.selector));
          else dropCompanion(origPath);
          const [orig] = await Promise.all(jobs);
          frac = orig.frac;
          writeOriginalMeta(origPath, args.original, VIEWPORTS[vp], args.selector, frac);
        }
        const applyOffset = PHASE_MATCH && args.selector ? frac : null;
        const cl = await shoot(args.clone, `${DIR}/${name}-${vp}-clone.png`, VIEWPORTS[vp], args["clone-selector"] || args.selector, { applyOffset });
        phase[vp] = { original: frac, clone: cl.frac };
        if (applyOffset && (applyOffset.x || applyOffset.y)) {
          console.error(`  [${vp}] phase-matched clone to reference sub-pixel offset x+${applyOffset.x} y+${applyOffset.y} (clone now x${cl.frac?.x} y${cl.frac?.y})`);
        }
      })
    );
    await closeBrowser();
    const results = {};
    for (const vp of vpNames) {
      // --out keeps its old single-run meaning; multi-viewport runs would clobber
      // one file with every diff, so they always use the per-viewport path.
      const outPath = vpNames.length === 1 && args.out ? args.out : `${DIR}/${name}-${vp}-diff.png`;
      results[vp] = compare(`${DIR}/${name}-${vp}-original.png`, `${DIR}/${name}-${vp}-clone.png`, outPath);
      if (phase[vp]) results[vp].subpixelPhase = phase[vp];
      flat.push([name, vp, results[vp]]);
    }
    output = { name, viewports: results };
  }
} else if (args.a && args.b) {
  const name = args.name || "file";
  const r = compare(args.a, args.b, args.out || null);
  flat.push([name, "file", r]);
  output = { name, viewports: { file: r } };
} else {
  console.error(
    "Usage: diff.mjs --a orig.png --b clone.png  OR  --original <url> --clone <url> [--selector css | --section name=css ... | --route /] [--viewport pc|ipad|phone|all|pc,phone]"
  );
  process.exit(1);
}

console.log(JSON.stringify(output, null, 2));

for (const [scope, vp, r] of flat) {
  if (!r) {
    console.error(`[${scope} ${vp}] NOT CAPTURED`);
    continue;
  }
  const worst = r.bands.reduce((w, b) => (b.match < w.match ? b : w));
  const heightNote =
    r.originalHeight !== r.cloneHeight || r.originalWidth !== r.cloneWidth
      ? ` · SIZE MISMATCH: original ${r.originalWidth}×${r.originalHeight} vs clone ${r.cloneWidth}×${r.cloneHeight} (union-padded — missing area counts as diff)`
      : "";
  const noiseNote = r.noisePct !== null ? ` · noise ${r.noisePct}%` : " · noise n/a";
  // Failing diffs get a 640px review copy — that's the image an agent opens to
  // inspect the failing band; the full-res artifact stays for pixel work.
  let reviewNote = "";
  if (!r.pass && r.diffImage && writeReviewPng(r.diffImage, reviewPathFor(r.diffImage))) {
    reviewNote = ` · review: ${reviewPathFor(r.diffImage)}`;
  }
  console.error(
    `[${scope} ${vp}] ${r.pass ? "PASS" : "FAIL"} · match ${r.matchExNoise.toFixed(2)}% ex-noise (raw ${r.match.toFixed(2)}%, strict ${r.strictMatch.toFixed(2)}%)${noiseNote} · worst band ${worst.band} (y ${worst.yRange}) ${worst.match}%${heightNote}${reviewNote}` +
      (r.pass ? "" : `\n    ↳ ${r.failReasons.join("\n    ↳ ")}`)
  );
}

// Exit 1 when ANY measured result fails the pixel-perfect gate (or was not captured).
// Inferred triage scores only count when they carry pass:false.
const failedAny = flat.some(([, , r]) => !r || r.pass === false);
if (failedAny) {
  console.error(`\nGATE FAILED — thresholds: match ≥${THRESHOLD}%, bands ≥${MIN_BAND}%, |height delta| ≤${MAX_HEIGHT_DELTA}px, width equal, noise ≤${MAX_NOISE_PCT}%`);
  process.exit(1);
}
