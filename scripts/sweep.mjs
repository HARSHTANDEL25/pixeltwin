#!/usr/bin/env node
// Width sweep: layout parity BETWEEN the three gate viewports.
//
// The pixel gate (diff.mjs) scores 390, 768 and 1440 only. A clone can pass all
// three and still be wrong at 1100px: an `md:` (768) where the reference switches
// at 769, a clamp() with a different slope, a column count that changes at the
// wrong width. This script finds those ranges and names them to the pixel.
//
// How: each side is loaded ONCE, then resized through a grid of widths plus both
// sides of every breakpoint edge (from the reference's css.json and from every
// stylesheet either page lets us read, including all of the clone's own). At each width,
// inside each section root, it records the position of every VISIBLE word and
// every visible image/video/svg/background image, relative to the root. Words are
// aligned by text (copy is verbatim) and media by file name, so differing markup
// on the two sides doesn't matter. A width fails when:
//   - the section is visible on one side only
//   - root width differs by >0.5px, or root height by >1px (the gate's rule)
//   - a word or media box moved/resized by more than --tolerance (default 1px)
//   - two consecutive words share a line on one side but not the other (a wrap)
//   - a visible word or media item exists on one side only
// Every pass/fail boundary is then bisected down to 1px, so the report says
// "fails 769–991px", not "fails somewhere between 760 and 800".
//
// This measures geometry, not pixels: colour, image bytes and anti-aliasing are
// the pixel gate's job. Run it after the pixel gate passes at 390/768/1440.
//
// Usage:
//   node scripts/sweep.mjs --original <url> --clone <url> --selector "css"
//        [--clone-selector "[data-section=hero]"] [--name hero]
//   node scripts/sweep.mjs --clone http://127.0.0.1:3100/ --route / [--only a,b]
//        (every manifest section of the route; clone side = [data-section=<name>])
// Options:
//   --from 320 --to 1920 --step 40   grid (always includes 390, 768, 1440)
//   --widths 1000,1024,1100          explicit widths instead of the grid
//   --no-edges                       skip breakpoint-edge widths
//   --no-bisect                      don't refine pass/fail boundaries
//   --tolerance 1                    px allowed per word/media coordinate
//   --settle 300                     ms to wait after each resize (debounced handlers)
//   --reload                         load each width fresh instead of resizing (slow, exact)
//   --hide / --accept-cookies        as in every capture script
// Output: summary on stdout, details in docs/research/qa/sweep-<name>.json.
// Exit 0 pass · 1 a range fails · 3 infrastructure error (selector missing, page error).
import { existsSync, readFileSync } from "node:fs";
import {
  openPage,
  closeBrowser,
  gotoAndSettle,
  autoScroll,
  freezePage,
  parkCarousels,
  settleLayout,
  imagesSettled,
  hostOf,
  slugify,
  writeJson,
  parseArgs,
  applyCaptureArgs,
} from "./lib.mjs";

const args = parseArgs(process.argv.slice(2));
applyCaptureArgs(args);

// Git Bash (MSYS) rewrites a bare "/" argument into the Git install path. Undo that.
let route = typeof args.route === "string" ? args.route : null;
if (route && /^[A-Za-z]:[\\/]/.test(route) && /Git/i.test(route)) route = "/";

const num = (v, d) => (v === undefined || v === true ? d : Number(v));
const FROM = num(args.from, 320);
const TO = num(args.to, 1920);
const STEP = num(args.step, 40);
const TOL = num(args.tolerance, 1);
const SETTLE = num(args.settle, 300);
const LOAD_WIDTH = num(args["load-width"], 1440);
const GATE_WIDTHS = [390, 768, 1440];
const MAX_BISECT = 400; // measurements, across all boundaries (guards against flicker)

// ---------------------------------------------------------------------------
// Targets
// ---------------------------------------------------------------------------
let original, cloneUrl, targets, reportName;
if (route) {
  const manifest = JSON.parse(readFileSync("docs/research/manifest.json", "utf8"));
  const pg = manifest.pages.find((p) => p.route === route);
  if (!pg) fatal(`route ${route} not in docs/research/manifest.json`);
  const only = typeof args.only === "string" ? args.only.split(",") : null;
  original = typeof args.original === "string" ? args.original : pg.url;
  cloneUrl = new URL(route, String(args.clone || "http://127.0.0.1:3100/")).href;
  targets = pg.sections
    .filter((s) => !only || only.includes(s.name))
    .map((s) => ({ name: s.name, selector: s.selector, cloneSelector: `[data-section=${s.name}]` }));
  reportName = route === "/" ? "home" : slugify(route);
} else {
  if (!args.original || !args.clone || !args.selector) {
    console.error(
      'Usage: node scripts/sweep.mjs --original <url> --clone <url> --selector "css" [--clone-selector css] [--name x]\n' +
        "       node scripts/sweep.mjs --clone http://127.0.0.1:3100/ --route / [--only a,b]"
    );
    process.exit(3);
  }
  original = String(args.original);
  cloneUrl = String(args.clone);
  const selector = String(args.selector);
  const name = typeof args.name === "string" ? args.name : slugify(selector);
  targets = [{ name, selector, cloneSelector: args["clone-selector"] ? String(args["clone-selector"]) : selector }];
  reportName = name;
}
if (!targets.length) fatal("no sections to sweep");

function fatal(msg) {
  console.error(`sweep: ${msg}`);
  process.exit(3);
}

// QA heights per width band: phone 844, iPad 1024, desktop 900. Both sides always
// share the exact viewport, so the choice only matters for vh-based layouts.
const heightFor = (w) => (w < 768 ? 844 : w < 1024 ? 1024 : 900);

// ---------------------------------------------------------------------------
// In-page measurement (one evaluate per width, all sections at once)
// ---------------------------------------------------------------------------
function measureInPage(secs) {
  const vw = document.documentElement.clientWidth;
  const visMemo = new Map();
  const visible = (el) => {
    if (visMemo.has(el)) return visMemo.get(el);
    const v = el.checkVisibility ? el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : el.getClientRects().length > 0;
    visMemo.set(el, v);
    return v;
  };
  const base = (u) => {
    if (!u) return "";
    if (u.startsWith("data:")) return "data:" + u.slice(5, u.search(/[;,]/));
    let p = u;
    try {
      p = new URL(u, location.href).pathname;
    } catch {}
    let b = p.split("/").pop() || "";
    try {
      b = decodeURIComponent(b);
    } catch {}
    return b.toLowerCase().replace(/\.[a-z0-9]+$/, "").replace(/-[0-9a-f]{6}$/, "");
  };
  const norm = (t) => t.normalize("NFKC").replace(/[​-‍﻿­]/g, "").toLowerCase();

  const out = {};
  for (const { name, selector } of secs) {
    const root = document.querySelector(selector);
    if (!root) {
      out[name] = { error: `selector not found: ${selector}` };
      continue;
    }
    const rr = root.getBoundingClientRect();
    if (!visible(root) || (rr.width === 0 && rr.height === 0)) {
      out[name] = { hidden: true };
      continue;
    }
    // Clip rect per element: the viewport's horizontal extent, narrowed by every
    // ancestor (root included) whose overflow isn't visible. Keeps parked
    // carousels' off-screen slides and collapsed panels out of the comparison.
    const clipMemo = new Map();
    const clipOf = (el) => {
      if (clipMemo.has(el)) return clipMemo.get(el);
      const c =
        el === root || !el.parentElement || !root.contains(el.parentElement)
          ? { l: 0, r: vw, t: -Infinity, b: Infinity }
          : { ...clipOf(el.parentElement) };
      const cs = getComputedStyle(el);
      if (cs.overflowX !== "visible" || cs.overflowY !== "visible") {
        const r = el.getBoundingClientRect();
        if (cs.overflowX !== "visible") (c.l = Math.max(c.l, r.left)), (c.r = Math.min(c.r, r.right));
        if (cs.overflowY !== "visible") (c.t = Math.max(c.t, r.top)), (c.b = Math.min(c.b, r.bottom));
      }
      clipMemo.set(el, c);
      return c;
    };
    const inClip = (r, el) => {
      const c = clipOf(el);
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      return cx >= c.l && cx <= c.r && cy >= c.t && cy <= c.b;
    };
    const rel = (r) => ({
      x: +(r.left - rr.left).toFixed(2),
      y: +(r.top - rr.top).toFixed(2),
      w: +r.width.toFixed(2),
      h: +r.height.toFixed(2),
    });

    // Words
    const words = [];
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      const el = n.parentElement;
      if (!el || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(el.tagName) || !n.data.trim()) continue;
      if (!visible(el)) continue;
      for (const m of n.data.matchAll(/\S+/g)) {
        range.setStart(n, m.index);
        range.setEnd(n, m.index + m[0].length);
        const r = [...range.getClientRects()].find((x) => x.width > 0 && x.height > 0);
        if (!r || !inClip(r, el)) continue;
        words.push({ t: norm(m[0]), ...rel(r) });
      }
    }

    // Media: <img>, <video>, <canvas>, <iframe>, top-level <svg>, background images
    const media = [];
    for (const el of [root, ...root.querySelectorAll("*")]) {
      const tag = el.tagName.toLowerCase();
      let key = null;
      if (tag === "img") key = "img:" + base(el.currentSrc || el.src);
      else if (tag === "video") key = "video:" + base(el.currentSrc || el.src || el.poster);
      else if (tag === "canvas") key = "canvas";
      else if (tag === "iframe") key = "iframe:" + base(el.src);
      else if (tag === "svg" && !el.parentElement?.closest("svg")) key = "svg";
      else {
        const bg = getComputedStyle(el).backgroundImage;
        const m = bg && bg !== "none" ? bg.match(/url\(["']?([^"')]+)["']?\)/) : null;
        if (m) key = "bg:" + base(m[1]);
      }
      if (!key || !visible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || !inClip(r, el)) continue;
      media.push({ k: key, ...rel(r) });
    }

    out[name] = { w: +rr.width.toFixed(2), h: +rr.height.toFixed(2), words, media };
  }
  return out;
}

// ---------------------------------------------------------------------------
// Breakpoint edges: integer widths on both sides of every min/max-width query
// ---------------------------------------------------------------------------
function edgesFromQueries(queries) {
  const out = new Set();
  for (const q of queries) {
    for (const m of String(q).matchAll(/\(\s*(min|max)-width\s*:\s*([\d.]+)\s*(px|em|rem)\s*\)/g)) {
      const v = Number(m[2]) * (m[3] === "px" ? 1 : 16);
      // min-width X: inactive at ceil(X)-1, active at ceil(X). max-width Y: active at floor(Y), not at +1.
      const a = m[1] === "min" ? Math.ceil(v) - 1 : Math.floor(v);
      out.add(a);
      out.add(a + 1);
    }
  }
  return [...out];
}
async function liveQueries(page) {
  return page
    .evaluate(() => {
      const qs = [];
      const visit = (rules) => {
        for (const r of rules) {
          if (r.media) qs.push(r.media.mediaText);
          if (r.cssRules) visit(r.cssRules);
        }
      };
      for (const sh of document.styleSheets) {
        try {
          if (sh.media?.mediaText) qs.push(sh.media.mediaText);
          visit(sh.cssRules);
        } catch {
          /* cross-origin sheet: covered by css.json */
        }
      }
      return qs;
    })
    .catch(() => []);
}

// ---------------------------------------------------------------------------
// Sides
// ---------------------------------------------------------------------------
async function prepare(page, url) {
  await gotoAndSettle(page, url);
  await autoScroll(page);
  await freezePage(page, { clocks: false });
  // A resize swaps <picture>/srcset candidates. Native lazy images below the fold
  // would never fetch the new one (the section measured 331px instead of 667px
  // with no images at 390 on isuzuute's card-pair), so make every image eager.
  await page.evaluate(() => {
    for (const img of document.querySelectorAll('img[loading="lazy"]')) img.loading = "eager";
  });
}
async function settleAfterResize(page, sels) {
  await parkCarousels(page);
  await page.waitForTimeout(SETTLE);
  // Bring each section into view once, so IntersectionObserver lazy-loaders
  // (data-src, lazysizes) load this width's candidates too. Then back to the top.
  // Observers only run between frames, so wait two after each scroll.
  await page.evaluate(async (sels) => {
    const frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    for (const { selector } of sels) {
      document.querySelector(selector)?.scrollIntoView({ block: "start" });
      await frames();
    }
  }, sels);
  await page.waitForTimeout(100);
  await page.evaluate(() => window.scrollTo(0, 0));
  await Promise.all([imagesSettled(page, { timeout: 3000 }), settleLayout(page, { timeout: 1500, quietMs: 100 })]);
}

function makeSide(url, sels) {
  let live = null;
  return {
    async open() {
      if (args.reload) return [];
      live = await openPage({ width: LOAD_WIDTH, height: heightFor(LOAD_WIDTH) });
      await prepare(live.page, url);
      return liveQueries(live.page);
    },
    async measure(width) {
      const vp = { width, height: heightFor(width) };
      if (args.reload) {
        const p = await openPage(vp);
        try {
          await prepare(p.page, url);
          await p.page.evaluate(() => window.scrollTo(0, 0));
          return await p.page.evaluate(measureInPage, sels);
        } finally {
          await p.close();
        }
      }
      await live.page.setViewportSize(vp);
      await settleAfterResize(live.page, sels);
      return live.page.evaluate(measureInPage, sels);
    },
    async close() {
      if (live) await live.close();
    },
  };
}

// ---------------------------------------------------------------------------
// Comparison
// ---------------------------------------------------------------------------
// Align two token arrays: common prefix/suffix, LCS on the (usually tiny) middle.
function align(a, b, key) {
  const pairs = [];
  let s = 0;
  while (s < a.length && s < b.length && key(a[s]) === key(b[s])) pairs.push([s, s]), s++;
  let ea = a.length, eb = b.length;
  const tail = [];
  while (ea > s && eb > s && key(a[ea - 1]) === key(b[eb - 1])) tail.push([--ea, --eb]);
  const n = ea - s, m = eb - s;
  if (n && m && n * m <= 4e6) {
    const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--)
      for (let j = m - 1; j >= 0; j--)
        dp[i][j] = key(a[s + i]) === key(b[s + j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    for (let i = 0, j = 0; i < n && j < m; ) {
      if (key(a[s + i]) === key(b[s + j])) pairs.push([s + i, s + j]), i++, j++;
      else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
      else j++;
    }
  }
  pairs.push(...tail.reverse());
  const ia = new Set(pairs.map((p) => p[0]));
  const ib = new Set(pairs.map((p) => p[1]));
  return { pairs, onlyA: a.filter((_, i) => !ia.has(i)), onlyB: b.filter((_, i) => !ib.has(i)) };
}

const sameLine = (p, q) => Math.abs(p.y - q.y) < Math.min(p.h, q.h) * 0.5 && q.x > p.x;
const fmt = (v) => (v > 0 ? "+" : "") + +v.toFixed(2);

function compare(o, c) {
  const res = { ok: true, issues: [] };
  const fail = (msg) => ((res.ok = false), res.issues.push(msg));
  if (o.hidden && c.hidden) return { ...res, hidden: true };
  if (o.hidden || c.hidden) return fail(`visible on ${o.hidden ? "clone" : "original"} only`), res;
  res.size = { original: [o.w, o.h], clone: [c.w, c.h] };
  if (Math.abs(o.w - c.w) > 0.5) fail(`width ${o.w} vs ${c.w} (Δ${fmt(c.w - o.w)})`);
  if (Math.abs(o.h - c.h) > 1) fail(`height ${o.h} vs ${c.h} (Δ${fmt(c.h - o.h)})`);

  // Words
  const wa = align(o.words, c.words, (w) => w.t);
  let moved = 0, first = null, worst = null;
  const wraps = [];
  for (let k = 0; k < wa.pairs.length; k++) {
    const [i, j] = wa.pairs[k];
    const a = o.words[i], b = c.words[j];
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.max(Math.abs(dx), Math.abs(dy));
    if (d > TOL) {
      moved++;
      first ||= { t: a.t, dx, dy };
      if (!worst || d > worst.d) worst = { t: a.t, dx, dy, d };
    }
    const next = wa.pairs[k + 1];
    if (next && next[0] === i + 1 && next[1] === j + 1) {
      const sa = sameLine(a, o.words[i + 1]), sb = sameLine(b, c.words[j + 1]);
      if (sa !== sb) wraps.push(`"${a.t} ${o.words[i + 1].t}" ${sa ? "share a line on original, break on clone" : "break on original, share a line on clone"}`);
    }
  }
  res.words = { original: o.words.length, clone: c.words.length, matched: wa.pairs.length, moved, wraps: wraps.length };
  if (moved) fail(`${moved} word(s) moved >${TOL}px · first "${first.t}" Δx${fmt(first.dx)} Δy${fmt(first.dy)}` + (worst.t !== first.t ? ` · worst "${worst.t}" Δx${fmt(worst.dx)} Δy${fmt(worst.dy)}` : ""));
  if (wraps.length) fail(`${wraps.length} wrap difference(s) · ${wraps[0]}`);
  if (wa.onlyA.length) fail(`${wa.onlyA.length} word(s) visible on original only · "${wa.onlyA.slice(0, 6).map((w) => w.t).join(" ")}"`);
  if (wa.onlyB.length) fail(`${wa.onlyB.length} word(s) visible on clone only · "${wa.onlyB.slice(0, 6).map((w) => w.t).join(" ")}"`);

  // Media: by file name first, then leftovers by kind in document order
  const used = new Set();
  const mpairs = [];
  const left = [];
  for (const a of o.media) {
    const j = c.media.findIndex((b, k) => !used.has(k) && b.k === a.k);
    if (j >= 0) used.add(j), mpairs.push([a, c.media[j]]);
    else left.push(a);
  }
  const missing = [];
  for (const a of left) {
    const kind = a.k.split(":")[0];
    const j = c.media.findIndex((b, k) => !used.has(k) && b.k.split(":")[0] === kind);
    if (j >= 0) used.add(j), mpairs.push([a, c.media[j]]);
    else missing.push(a);
  }
  const extra = c.media.filter((_, k) => !used.has(k));
  let mmoved = 0, mfirst = null;
  for (const [a, b] of mpairs) {
    const d = { dx: b.x - a.x, dy: b.y - a.y, dw: b.w - a.w, dh: b.h - a.h };
    if (Object.values(d).some((v) => Math.abs(v) > TOL)) {
      mmoved++;
      mfirst ||= { k: a.k, ...d };
    }
  }
  res.media = { original: o.media.length, clone: c.media.length, moved: mmoved, missing: missing.length, extra: extra.length };
  if (mmoved) fail(`${mmoved} media box(es) off · first ${mfirst.k} Δx${fmt(mfirst.dx)} Δy${fmt(mfirst.dy)} Δw${fmt(mfirst.dw)} Δh${fmt(mfirst.dh)}`);
  if (missing.length) fail(`${missing.length} media visible on original only · ${missing.slice(0, 3).map((m) => m.k).join(", ")}`);
  if (extra.length) fail(`${extra.length} media visible on clone only · ${extra.slice(0, 3).map((m) => m.k).join(", ")}`);
  return res;
}

// ---------------------------------------------------------------------------
// Run
// ---------------------------------------------------------------------------
const origSide = makeSide(original, targets.map((t) => ({ name: t.name, selector: t.selector })));
const cloneSide = makeSide(cloneUrl, targets.map((t) => ({ name: t.name, selector: t.cloneSelector })));

let exitCode = 0;
try {
  console.error(`sweep: loading original + clone at ${LOAD_WIDTH}px …`);
  const [qo, qc] = await Promise.all([origSide.open(), cloneSide.open()]);

  // Width list
  let widths;
  if (typeof args.widths === "string") widths = args.widths.split(",").map(Number).filter(Boolean);
  else {
    widths = [...GATE_WIDTHS];
    for (let w = FROM; w <= TO; w += STEP) widths.push(w);
    widths.push(TO);
    if (!args["no-edges"]) {
      const cssJson = `docs/research/${hostOf(original)}/css.json`;
      const refQs = existsSync(cssJson) ? JSON.parse(readFileSync(cssJson, "utf8")).breakpoints || [] : [];
      widths.push(...edgesFromQueries([...refQs, ...qo, ...qc]));
    }
  }
  widths = [...new Set(widths.map(Math.round))].filter((w) => w >= Math.min(FROM, ...GATE_WIDTHS) && w <= Math.max(TO, ...GATE_WIDTHS)).sort((a, b) => a - b);
  console.error(`sweep: ${targets.length} section(s) × ${widths.length} widths (${widths[0]}–${widths.at(-1)}px)${args.reload ? " · reload mode" : ""}`);

  const results = new Map(); // width -> { name -> compare result }
  const raw = new Map(); // width -> { original, clone } measurements (for the JSON)
  async function measure(w) {
    if (results.has(w)) return;
    const [o, c] = await Promise.all([origSide.measure(w), cloneSide.measure(w)]);
    const row = {};
    for (const t of targets) {
      if (o[t.name]?.error || c[t.name]?.error) row[t.name] = { error: [o[t.name]?.error, c[t.name]?.error].filter(Boolean).join(" · ") };
      else row[t.name] = compare(o[t.name], c[t.name]);
    }
    results.set(w, row);
    raw.set(w, { o, c });
  }

  let done = 0;
  for (const w of widths) {
    await measure(w);
    if (++done % 10 === 0) console.error(`  … ${done}/${widths.length}`);
  }

  // Bisect every pass/fail boundary down to 1px.
  if (!args["no-bisect"] && typeof args.widths !== "string") {
    let budget = MAX_BISECT;
    for (const t of targets) {
      for (;;) {
        const ws = [...results.keys()].sort((a, b) => a - b);
        let gap = null;
        for (let i = 0; i + 1 < ws.length; i++) {
          const a = results.get(ws[i])[t.name], b = results.get(ws[i + 1])[t.name];
          if (ws[i + 1] - ws[i] > 1 && !a.error && !b.error && a.ok !== b.ok) {
            gap = [ws[i], ws[i + 1]];
            break;
          }
        }
        if (!gap || budget-- <= 0) break;
        await measure(Math.floor((gap[0] + gap[1]) / 2));
      }
    }
    if (budget <= 0) console.error("sweep: bisection budget exhausted; results flicker between widths, so run again with --reload on the reported widths");
  }

  // Trust check: resize mode is only valid if a resized page lays out like a page
  // loaded fresh at that width. Some sites pick layout in JS at load time only.
  // Compare each side against itself, loaded fresh at the gate widths.
  const untrusted = [];
  if (!args.reload && !args["no-verify"]) {
    console.error("sweep: verifying resize mode against fresh loads at 390/768/1440 …");
    const fresh = async (url, sels, w) => {
      const p = await openPage({ width: w, height: heightFor(w) });
      try {
        await prepare(p.page, url);
        await settleAfterResize(p.page, sels);
        return await p.page.evaluate(measureInPage, sels);
      } finally {
        await p.close();
      }
    };
    for (const w of GATE_WIDTHS) {
      if (!raw.has(w)) continue;
      const sides = [
        ["original", original, targets.map((t) => ({ name: t.name, selector: t.selector })), raw.get(w).o],
        ["clone", cloneUrl, targets.map((t) => ({ name: t.name, selector: t.cloneSelector })), raw.get(w).c],
      ];
      const freshRows = await Promise.all(sides.map(([, url, sels]) => fresh(url, sels, w)));
      sides.forEach(([side, , , resized], k) => {
        for (const t of targets) {
          const a = freshRows[k][t.name], b = resized[t.name];
          if (!a || !b || a.error || b.error) continue;
          const r = compare(a, b);
          if (!r.ok) untrusted.push({ section: t.name, side, width: w, issue: r.issues[0] });
        }
      });
    }
  }

  // Report
  const ws = [...results.keys()].sort((a, b) => a - b);
  const report = { original, clone: cloneUrl, tolerance: TOL, mode: args.reload ? "reload" : "resize", at: new Date().toISOString(), sections: {} };
  for (const t of targets) {
    const rows = ws.map((w) => ({ w, ...results.get(w)[t.name] }));
    const errors = rows.filter((r) => r.error);
    if (errors.length) {
      console.log(`\n## ${t.name} — ERROR: ${errors[0].error}`);
      report.sections[t.name] = { error: errors[0].error };
      exitCode = 3;
      continue;
    }
    // Contiguous failing ranges over the measured widths.
    const ranges = [];
    for (const r of rows) {
      const last = ranges.at(-1);
      if (r.ok) continue;
      const prevIdx = rows.indexOf(r) - 1;
      if (last && prevIdx >= 0 && rows[prevIdx].w === last.to) last.to = r.w, last.rows.push(r);
      else ranges.push({ from: r.w, to: r.w, rows: [r] });
    }
    const gateFails = GATE_WIDTHS.filter((g) => rows.find((r) => r.w === g && !r.ok));
    const distrust = untrusted.filter((u) => u.section === t.name);
    const verdict = distrust.length ? "? UNTRUSTED (resize mode)" : ranges.length ? `✗ ${ranges.length} failing range(s)` : "✓ PASS";
    console.log(`\n## ${t.name} — ${verdict} across ${ws[0]}–${ws.at(-1)}px (${rows.length} widths measured)`);
    for (const rg of ranges) {
      const worst = rg.rows.reduce((m, r) => (r.issues.length > m.issues.length ? r : m), rg.rows[0]);
      const span = rg.from === rg.to ? `${rg.from}px` : `${rg.from}–${rg.to}px`;
      console.log(`  ✗ ${span.padEnd(13)} @${worst.w}: ${worst.issues[0]}`);
      for (const i of worst.issues.slice(1)) console.log(`  ${"".padEnd(15)}${"".padEnd(String(worst.w).length + 2)}${i}`);
    }
    if (ranges.length) {
      const w = ranges[0].rows.reduce((m, r) => (r.issues.length > m.issues.length ? r : m), ranges[0].rows[0]).w;
      console.log(`  → why: node scripts/compare.mjs --original ${original} --clone ${cloneUrl} --selector "${t.selector}" --clone-selector "${t.cloneSelector}" --name ${t.name} --viewport ${w}`);
    }
    if (gateFails.length) console.log(`  ! also fails at gate width(s) ${gateFails.join(", ")}: fix those first with diff.mjs/compare.mjs`);
    for (const u of distrust)
      console.log(`  ! UNTRUSTED: the ${u.side} lays out differently when resized to ${u.width}px than when loaded at ${u.width}px (${u.issue}). Re-run with --reload.`);
    if (distrust.length) exitCode = 3;
    report.sections[t.name] = {
      pass: !ranges.length && !distrust.length,
      untrusted: distrust,
      ranges: ranges.map((rg) => ({ from: rg.from, to: rg.to, issues: rg.rows[0].issues })),
      widths: rows,
      measurements: Object.fromEntries(ws.map((w) => [w, { original: raw.get(w).o[t.name], clone: raw.get(w).c[t.name] }])),
    };
    if (ranges.length && exitCode === 0) exitCode = 1;
  }
  writeJson(`docs/research/qa/sweep-${reportName}.json`, report);
  const passed = Object.values(report.sections).filter((s) => s.pass).length;
  console.log(`\n${passed}/${targets.length} section(s) hold layout parity at every width · tolerance ${TOL}px · ${args.reload ? "reload" : "resize"} mode`);
  if (exitCode === 1)
    console.log(
      `Range ends are exact to 1px (bisected). Inside a range, widths are sampled${typeof args.widths === "string" ? "" : ` every ${STEP}px`}` +
        `${args["no-edges"] ? "" : " plus breakpoint edges"}, so a short passing stretch inside a range can go unseen.`
    );
} catch (e) {
  console.error(`sweep: ${e.message}`);
  exitCode = 3;
} finally {
  await Promise.all([origSide.close(), cloneSide.close()]).catch(() => {});
  await closeBrowser();
}
process.exit(exitCode);
