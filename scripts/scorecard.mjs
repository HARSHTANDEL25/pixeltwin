#!/usr/bin/env node
// "Same site, but faster": Lighthouse scorecard of an ORIGINAL page vs its CLONE.
//
// Runs Lighthouse (performance, accessibility, best practices, SEO) at the mobile
// and desktop presets, N times per URL (default 3), and keeps the MEDIAN of every
// score and metric, so one noisy run can't swing the result. Runs are interleaved
// (original, clone, original, clone …) so network drift hits both sides equally.
//
// Usage:
//   node scripts/scorecard.mjs --original <url> [--clone <url>] [--out <dir>]
//        [--runs 3] [--presets mobile,desktop] [--name <slug>] [--lh-reports]
//
//   --clone omitted  → original-only run (the clone isn't built yet).
//   --out            → output folder (default docs/research/scorecard)
//   --name           → file name stem (default <host>-<path>)
//   --render <json>  → only rebuild the HTML from a saved JSON (no Lighthouse runs)
//   --lh-reports     → also save every run's full Lighthouse HTML report under <out>/lighthouse/
//   --clone-bypass-env <VAR> → the clone is a PRIVATE Vercel preview: send the automation-bypass
//                      secret from env var VAR as x-vercel-protection-bypass on the clone's runs only.
//                      The secret is read from the environment and never written to the report.
//
// Each side also records the hosts it requested (first successful run per preset: requests and
// transfer bytes per host, with Lighthouse's entity name, category and first-party flag). The
// report's "What the clone leaves out" section is written from that.
//
// Output: <out>/<name>-<YYYYMMDD-HHmm>.json and .html (self-contained, no scripts).
//
// Lighthouse drives Playwright's own Chromium (already a dev dependency) through
// chrome-launcher, so there is no separate browser to install. Numbers are LAB data
// under Lighthouse's simulated throttling: compare original and clone from the same
// run, never against a report made on another machine or day.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { chromium } from "playwright";
import * as chromeLauncher from "chrome-launcher";
import lighthouse from "lighthouse";
import desktopConfig from "lighthouse/core/config/desktop-config.js";
import { parseArgs, slugify } from "./lib.mjs";
import { leftOutData } from "./scorecard-lib.mjs";

const require = createRequire(import.meta.url);
const LH_VERSION = require("lighthouse/package.json").version;

const args = parseArgs(process.argv.slice(2));
if (typeof args.original !== "string" && typeof args.render !== "string") {
  console.error("Usage: node scripts/scorecard.mjs --original <url> [--clone <url>] [--out <dir>] [--runs 3] [--presets mobile,desktop]");
  process.exit(1);
}
const RENDER_ONLY = typeof args.render === "string";
const RUNS = Math.max(1, parseInt(args.runs, 10) || 3);
if (RUNS < 3) console.error(`  ! --runs ${RUNS}: fewer than 3 runs makes the median unreliable`);
const PRESETS = (typeof args.presets === "string" ? args.presets : "mobile,desktop").split(",").map((s) => s.trim());
for (const p of PRESETS) if (p !== "mobile" && p !== "desktop") throw new Error(`unknown preset "${p}" (mobile, desktop)`);
const OUT = typeof args.out === "string" ? args.out : "docs/research/scorecard";
const sides = RENDER_ONLY ? [] : [{ key: "original", url: new URL(args.original).href }];
if (typeof args.clone === "string") sides.push({ key: "clone", url: new URL(args.clone).href });
const NAME = typeof args.name === "string" ? slugify(args.name) : RENDER_ONLY ? "" : slugify(sides[0].url.replace(/[?#].*$/, ""));
const LH_REPORTS = args["lh-reports"] === true;
const BYPASS_VAR = typeof args["clone-bypass-env"] === "string" ? args["clone-bypass-env"] : null;
const BYPASS = BYPASS_VAR ? process.env[BYPASS_VAR] || "" : "";
if (BYPASS_VAR && !BYPASS) throw new Error(`--clone-bypass-env ${BYPASS_VAR}: that environment variable is empty`);

const CATEGORIES = [
  { id: "performance", label: "Performance" },
  { id: "accessibility", label: "Accessibility" },
  { id: "best-practices", label: "Best practices" },
  { id: "seo", label: "SEO" },
];
// unit: how the value is shown; audit: the Lighthouse audit it comes from (lower is better for all).
const METRICS = [
  { id: "lcp", label: "Largest Contentful Paint", short: "LCP", audit: "largest-contentful-paint", unit: "ms" },
  { id: "cls", label: "Cumulative Layout Shift", short: "CLS", audit: "cumulative-layout-shift", unit: "" },
  { id: "tbt", label: "Total Blocking Time", short: "TBT", audit: "total-blocking-time", unit: "ms" },
  { id: "fcp", label: "First Contentful Paint", short: "FCP", audit: "first-contentful-paint", unit: "ms" },
  { id: "si", label: "Speed Index", short: "SI", audit: "speed-index", unit: "ms" },
  { id: "bytes", label: "Total page weight", short: "", audit: "total-byte-weight", unit: "bytes" },
  { id: "requests", label: "Requests", short: "", audit: "network-requests", unit: "count" },
];

const median = (xs) => {
  const v = xs.filter((x) => typeof x === "number" && Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};

function extract(lhr) {
  const scores = {};
  for (const c of CATEGORIES) {
    const s = lhr.categories[c.id]?.score;
    scores[c.id] = typeof s === "number" ? Math.round(s * 100) : null;
  }
  const metrics = {};
  const metricScores = {};
  for (const m of METRICS) {
    const a = lhr.audits[m.audit];
    metrics[m.id] = m.id === "requests" ? (a?.details?.items?.length ?? null) : (a?.numericValue ?? null);
    metricScores[m.id] = typeof a?.score === "number" ? a.score : null;
  }
  return { scores, metrics, metricScores, hosts: hostsOf(lhr), finalUrl: lhr.finalDisplayedUrl, warnings: lhr.runWarnings || [] };
}

// Requests and transfer bytes per host, largest first, with Lighthouse's entity name
// ("Google Tag Manager", "Facebook" …), category and first-party flag where it knows them.
// Ported from contentful-poc's scorecard (htandel25/isuzu-features).
function hostsOf(lhr) {
  const entityOf = new Map();
  for (const e of lhr.entities || []) for (const o of e.origins || []) entityOf.set(o, e);
  const byHost = new Map();
  for (const it of lhr.audits["network-requests"]?.details?.items || []) {
    let u;
    try {
      u = new URL(it.url);
    } catch {
      continue;
    }
    if (!/^https?:$/.test(u.protocol)) continue;
    const e = entityOf.get(u.origin);
    const h = byHost.get(u.host) || { host: u.host, entity: e?.name || null, category: e?.category || null, firstParty: !!e?.isFirstParty, requests: 0, bytes: 0 };
    h.requests++;
    h.bytes += it.transferSize || 0;
    byHost.set(u.host, h);
  }
  return [...byHost.values()].sort((a, b) => b.bytes - a.bytes);
}

// --render <file.json>: rebuild the HTML next to a saved JSON (after a report-template
// change) without re-running Lighthouse.
if (RENDER_ONLY) {
  const htmlOut = args.render.replace(/\.json$/i, "") + ".html";
  writeFileSync(htmlOut, renderHtml(JSON.parse(readFileSync(args.render, "utf8"))), "utf8");
  console.error(`  ✓ wrote ${htmlOut}`);
  process.exit(0);
}

async function runOnce(port, url, preset, extraHeaders) {
  const flags = { port, logLevel: "error", output: LH_REPORTS ? ["json", "html"] : "json", onlyCategories: CATEGORIES.map((c) => c.id) };
  if (extraHeaders) flags.extraHeaders = extraHeaders;
  const result = await lighthouse(url, flags, preset === "desktop" ? desktopConfig : undefined);
  if (!result) throw new Error("Lighthouse returned no result");
  const { lhr } = result;
  if (lhr.runtimeError) throw new Error(`${lhr.runtimeError.code}: ${lhr.runtimeError.message}`);
  // The LHR echoes configSettings.extraHeaders: never let the bypass secret reach a saved report.
  const html = LH_REPORTS ? (BYPASS ? result.report[1].split(BYPASS).join("[redacted]") : result.report[1]) : null;
  return { lhr, html };
}

const startedAt = new Date();
const stamp = startedAt.toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 13);
mkdirSync(OUT, { recursive: true });

// --headless=new: full Chromium in new-headless mode renders like headed Chrome
// (the old headless shell skips parts of the paint pipeline Lighthouse measures).
const chrome = await chromeLauncher.launch({
  chromePath: chromium.executablePath(),
  chromeFlags: ["--headless=new", "--no-first-run", "--no-default-browser-check", "--disable-extensions"],
});
const runs = {}; // preset -> side -> [extracted]
const failures = [];
let environment = null;
try {
  for (const preset of PRESETS) {
    runs[preset] = Object.fromEntries(sides.map((s) => [s.key, []]));
    for (let i = 1; i <= RUNS; i++) {
      for (const side of sides) {
        const t0 = Date.now();
        try {
          const headers = side.key === "clone" && BYPASS ? { "x-vercel-protection-bypass": BYPASS, "x-vercel-set-bypass-cookie": "true" } : null;
          const { lhr, html } = await runOnce(chrome.port, side.url, preset, headers);
          environment ??= { userAgent: lhr.environment?.hostUserAgent, benchmarkIndex: lhr.environment?.benchmarkIndex };
          const x = extract(lhr);
          runs[preset][side.key].push(x);
          if (html) {
            mkdirSync(join(OUT, "lighthouse"), { recursive: true });
            writeFileSync(join(OUT, "lighthouse", `${NAME}-${stamp}-${side.key}-${preset}-${i}.html`), html, "utf8");
          }
          console.error(`  ✓ ${preset} ${side.key} run ${i}/${RUNS}: perf ${x.scores.performance}, LCP ${Math.round(x.metrics.lcp)}ms (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
        } catch (e) {
          failures.push({ preset, side: side.key, run: i, error: e.message.split("\n")[0] });
          console.error(`  ✗ ${preset} ${side.key} run ${i}/${RUNS}: ${e.message.split("\n")[0]}`);
        }
      }
    }
  }
} finally {
  try {
    await chrome.kill();
  } catch {
    /* Windows can refuse to delete the temp profile while Chrome is exiting; harmless */
  }
}

// Median per category and per metric, independently. Spread (min–max) is kept so the
// report can show how stable each number was.
const results = {};
for (const preset of PRESETS) {
  results[preset] = {};
  for (const side of sides) {
    const rs = runs[preset][side.key];
    if (!rs.length) {
      results[preset][side.key] = null;
      continue;
    }
    const pick = (group, id) => rs.map((r) => r[group][id]);
    const spread = (xs) => {
      const v = xs.filter((x) => typeof x === "number");
      return v.length ? [Math.min(...v), Math.max(...v)] : null;
    };
    results[preset][side.key] = {
      runs: rs.length,
      scores: Object.fromEntries(CATEGORIES.map((c) => [c.id, median(pick("scores", c.id))])),
      metrics: Object.fromEntries(METRICS.map((m) => [m.id, median(pick("metrics", m.id))])),
      metricScores: Object.fromEntries(METRICS.map((m) => [m.id, median(pick("metricScores", m.id))])),
      spread: {
        scores: Object.fromEntries(CATEGORIES.map((c) => [c.id, spread(pick("scores", c.id))])),
        metrics: Object.fromEntries(METRICS.map((m) => [m.id, spread(pick("metrics", m.id))])),
      },
      hosts: rs[0].hosts,
      finalUrl: rs[0].finalUrl,
      warnings: [...new Set(rs.flatMap((r) => r.warnings))],
    };
  }
}

const report = {
  tool: "pixeltwin scorecard",
  ranAt: startedAt.toISOString(),
  finishedAt: new Date().toISOString(),
  lighthouse: LH_VERSION,
  chromium: chromium.executablePath().match(/chromium[-_](\d+)/i)?.[1] ? `playwright build ${chromium.executablePath().match(/chromium[-_](\d+)/i)[1]}` : "playwright chromium",
  environment,
  runsPerUrl: RUNS,
  aggregation: "median of each score and metric across runs, computed independently",
  throttling: { mobile: "Lighthouse default: simulated slow 4G, 4× CPU slowdown, Moto G Power viewport", desktop: "Lighthouse desktop preset: simulated cable, no CPU slowdown, 1350×940" },
  urls: Object.fromEntries(sides.map((s) => [s.key, s.url])),
  cloneAccess: BYPASS ? "private Vercel preview, automation-bypass header (secret not stored)" : "anonymous",
  presets: PRESETS,
  results,
  runs,
  failures,
};

const jsonPath = join(OUT, `${NAME}-${stamp}.json`);
const htmlPath = join(OUT, `${NAME}-${stamp}.html`);
writeFileSync(jsonPath, JSON.stringify(report, null, 2) + "\n", "utf8");
writeFileSync(htmlPath, renderHtml(report), "utf8");
console.error(`  ✓ wrote ${jsonPath}`);
console.error(`  ✓ wrote ${htmlPath}`);

// Console summary table.
for (const preset of PRESETS) {
  const o = results[preset].original;
  const c = results[preset].clone;
  console.log(`\n${preset.toUpperCase()}${c ? "  (original → clone)" : "  (original only)"}`);
  for (const cat of CATEGORIES) console.log(`  ${cat.label.padEnd(26)} ${fmtScore(o?.scores[cat.id])}${c ? ` → ${fmtScore(c.scores[cat.id])}` : ""}`);
  for (const m of METRICS) console.log(`  ${m.label.padEnd(26)} ${fmtMetric(m, o?.metrics[m.id])}${c ? ` → ${fmtMetric(m, c.metrics[m.id])}` : ""}`);
}
const missing = PRESETS.flatMap((p) => sides.filter((s) => !results[p][s.key]).map((s) => `${p}/${s.key}`));
if (failures.length) console.error(`\n  ! ${failures.length} run(s) failed; see "failures" in the JSON`);
if (missing.length) {
  console.error(`  ✗ no successful run for: ${missing.join(", ")}`);
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Formatting + HTML
// ---------------------------------------------------------------------------
function fmtScore(v) {
  return v == null ? "—" : String(Math.round(v));
}
function fmtMetric(m, v) {
  if (v == null) return "—";
  if (m.unit === "ms") return v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${Math.round(v)} ms`;
  if (m.unit === "bytes") return v >= 1e6 ? `${(v / 1e6).toFixed(2)} MB` : `${Math.round(v / 1e3)} KB`;
  if (m.unit === "count") return String(Math.round(v));
  return v.toFixed(3);
}
// Signed difference clone − original, in the metric's unit.
function fmtDelta(m, d) {
  const sign = d > 0 ? "+" : d < 0 ? "−" : "±";
  const a = Math.abs(d);
  if (m.unit === "ms") return `${sign}${a >= 1000 ? `${(a / 1000).toFixed(1)} s` : `${Math.round(a)} ms`}`;
  if (m.unit === "bytes") return `${sign}${a >= 1e6 ? `${(a / 1e6).toFixed(2)} MB` : `${Math.round(a / 1e3)} KB`}`;
  if (m.unit === "count") return `${sign}${Math.round(a)}`;
  return `${sign}${a.toFixed(3)}`;
}
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
}
// Lighthouse's own bands: 90–100 good, 50–89 needs improvement, 0–49 poor.
function band(score01) {
  if (score01 == null) return "na";
  return score01 >= 0.9 ? "good" : score01 >= 0.5 ? "avg" : "poor";
}
// A difference is "even" when it's below what the run-to-run noise could explain.
function evenThreshold(m) {
  return { ms: 50, bytes: 10e3, count: 0.5 }[m.unit] ?? 0.005;
}

function renderLeftOut(r) {
  const d = leftOutData(r);
  if (!d) return "";
  const kb = (b) => (b >= 1e6 ? `${(b / 1e6).toFixed(2)} MB` : `${Math.round(b / 1e3)} KB`);
  const rows = d.rows
    .map((g) => `<tr><th scope="row">${esc(g.entity)}</th><td>${esc(g.category)}</td><td>${g.hosts.map(esc).join("<br>")}</td><td class="num">${g.requests}</td><td class="num">${esc(kb(g.bytes))}</td></tr>`)
    .join("");
  return `<section class="leftout">
  <h2>What the clone leaves out</h2>
  <p>On the ${esc(d.preset)} run the original page requested <strong>${d.originalHostCount} host(s)</strong>; the clone requested ${d.cloneOwnDomainOnly ? "<strong>only its own domain</strong>" : `${d.cloneHosts.length} host(s)`} (${d.cloneHosts.map(esc).join(", ")}). These are the original's requests the clone does not make: ${d.requests} requests, ${esc(kb(d.bytes))} transferred. Part of the speed gap is this, not engineering; adding back the tags a business needs gives some of it back.</p>
  ${rows ? `<table><thead><tr><th scope="col">Who</th><th scope="col">Category</th><th scope="col">Hosts</th><th scope="col">Requests</th><th scope="col">Bytes</th></tr></thead><tbody>${rows}</tbody></table>` : "<p>None: both sides requested the same hosts.</p>"}
</section>`;
}

function renderHtml(r) {
  const hasClone = "clone" in r.urls;
  const when = new Date(r.ranAt);
  const whenText = `${when.toISOString().slice(0, 16).replace("T", " ")} UTC`;
  const presetLabel = { mobile: "Mobile", desktop: "Desktop" };

  const gauge = (v) => {
    if (v == null) return `<span class="gauge na">—</span>`;
    const pct = Math.max(0, Math.min(100, v));
    return `<span class="gauge ${band(v / 100)}" style="--p:${pct}"><span>${Math.round(v)}</span></span>`;
  };
  const deltaCell = (d, better, even) => {
    if (d == null) return `<td class="delta na">—</td>`;
    const cls = even ? "even" : better ? "better" : "worse";
    return `<td class="delta ${cls}">${d}</td>`;
  };

  const sections = r.presets
    .map((preset) => {
      const o = r.results[preset].original;
      const c = hasClone ? r.results[preset].clone : null;
      const scoreRows = CATEGORIES.map((cat) => {
        const ov = o?.scores[cat.id];
        const cv = c?.scores[cat.id];
        const d = ov != null && cv != null ? cv - ov : null;
        const dText = d == null ? null : `${d > 0 ? "+" : d < 0 ? "−" : "±"}${Math.abs(Math.round(d))}`;
        return `<tr><th scope="row">${esc(cat.label)}</th><td>${gauge(ov)}</td>${hasClone ? `<td>${gauge(cv)}</td>${deltaCell(dText, d > 0, d != null && Math.abs(d) < 1)}` : ""}</tr>`;
      }).join("");
      const metricRows = METRICS.map((m) => {
        const ov = o?.metrics[m.id];
        const cv = c?.metrics[m.id];
        const d = ov != null && cv != null ? cv - ov : null;
        const rng = (side) => {
          const s = side?.spread.metrics[m.id];
          if (!s || side.runs < 2) return "";
          const [lo, hi] = [fmtMetric(m, s[0]), fmtMetric(m, s[1])];
          return lo === hi ? "" : `<small>${esc(lo)}–${esc(hi)}</small>`;
        };
        const val = (side, v) => {
          const b = m.id === "bytes" || m.id === "requests" ? "na" : band(side?.metricScores[m.id]);
          return `<td><span class="val ${b}">${esc(fmtMetric(m, v))}</span>${rng(side)}</td>`;
        };
        return `<tr><th scope="row">${esc(m.label)}${m.short ? ` <abbr>${esc(m.short)}</abbr>` : ""}</th>${val(o, ov)}${hasClone ? `${val(c, cv)}${deltaCell(d == null ? null : esc(fmtDelta(m, d)), d < 0, d != null && Math.abs(d) < evenThreshold(m))}` : ""}</tr>`;
      }).join("");
      const head = `<tr><th scope="col"></th><th scope="col">Original</th>${hasClone ? `<th scope="col">Clone</th><th scope="col">Difference</th>` : ""}</tr>`;
      const warn = [...(o?.warnings || []), ...(c?.warnings || [])];
      return `<section class="preset">
  <h2>${esc(presetLabel[preset])}</h2>
  <table><thead>${head}</thead><tbody>${scoreRows}</tbody></table>
  <table class="metrics"><thead>${head}</thead><tbody>${metricRows}</tbody></table>
  ${warn.length ? `<ul class="warn">${[...new Set(warn)].map((w) => `<li>${esc(w)}</li>`).join("")}</ul>` : ""}
</section>`;
    })
    .join("\n");

  // Headline: one sentence per preset when a clone exists.
  let headline = "";
  if (hasClone) {
    const parts = r.presets.map((p) => {
      const o = r.results[p].original;
      const c = r.results[p].clone;
      if (!o || !c) return null;
      const dp = Math.round(c.scores.performance - o.scores.performance);
      const lcp = o.metrics.lcp && c.metrics.lcp ? Math.round((1 - c.metrics.lcp / o.metrics.lcp) * 100) : null;
      return `${presetLabel[p]}: performance ${o.scores.performance} → ${c.scores.performance} (${dp >= 0 ? "+" : "−"}${Math.abs(dp)})${lcp != null ? `, LCP ${Math.abs(lcp) < 2 ? "about the same" : lcp > 0 ? `${lcp}% faster` : `${-lcp}% slower`}` : ""}.`;
    }).filter(Boolean);
    headline = `<p class="headline">${parts.map(esc).join(" ")}</p>`;
  } else {
    headline = `<p class="headline">Baseline of the original page. The clone column appears once the clone is built and the scorecard is re-run with <code>--clone</code>.</p>`;
  }

  const leftOut = hasClone ? renderLeftOut(r) : "";

  const failed = r.failures.length
    ? `<p class="warn">${r.failures.length} run(s) failed and were left out of the medians: ${r.failures.map((f) => esc(`${f.preset}/${f.side} #${f.run} (${f.error})`)).join("; ")}.</p>`
    : "";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Lighthouse scorecard · ${esc(new URL(r.urls.original).hostname)}</title>
<style>
:root{--bg:#fff;--fg:#1d1d1f;--muted:#6e6e73;--line:#e5e5ea;--card:#f7f7f9;--good:#0a8f3c;--good-bg:#e3f5e9;--avg:#c76a00;--avg-bg:#fff1df;--poor:#d1242f;--poor-bg:#fde7e8}
@media (prefers-color-scheme:dark){:root{--bg:#141416;--fg:#f2f2f4;--muted:#a1a1a8;--line:#2c2c30;--card:#1d1d20;--good:#3fcf75;--good-bg:#173525;--avg:#ffa53d;--avg-bg:#3a2a14;--poor:#ff6b72;--poor-bg:#3d1c1f}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:1040px;margin:0 auto;padding:32px 16px 48px}
h1{font-size:28px;line-height:1.2;margin:0 0 4px}
h2{font-size:18px;margin:0 0 12px}
.sub{color:var(--muted);margin:0 0 20px}
.headline{font-size:17px;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:14px 16px;margin:0 0 24px}
dl{display:grid;grid-template-columns:max-content 1fr;gap:4px 16px;margin:0 0 28px;font-size:14px}
dt{color:var(--muted)}dd{margin:0;overflow-wrap:anywhere}
.grid{display:grid;gap:24px;grid-template-columns:1fr}
@media (min-width:900px){.grid{grid-template-columns:1fr 1fr}}
.preset{border:1px solid var(--line);border-radius:12px;padding:18px 16px;min-width:0}
table{width:100%;border-collapse:collapse;margin:0 0 16px;font-variant-numeric:tabular-nums}
th,td{padding:8px 6px;border-bottom:1px solid var(--line);text-align:right;vertical-align:middle}
th[scope=row]{text-align:left;font-weight:500}
thead th{font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted);font-weight:600}
abbr{color:var(--muted);font-size:12px;text-decoration:none}
small{display:block;color:var(--muted);font-size:11px}
.gauge{--c:var(--muted);display:inline-grid;place-items:center;width:44px;height:44px;border-radius:50%;background:conic-gradient(var(--c) calc(var(--p,0)*1%),var(--line) 0)}
.gauge span{display:grid;place-items:center;width:36px;height:36px;border-radius:50%;background:var(--bg);font-weight:700;color:var(--c)}
.gauge.good{--c:var(--good)}.gauge.avg{--c:var(--avg)}.gauge.poor{--c:var(--poor)}
.gauge.na{background:none}
.val{white-space:nowrap}
.val.good{color:var(--good)}.val.avg{color:var(--avg)}.val.poor{color:var(--poor)}
.delta{font-weight:600;white-space:nowrap}
.delta.better{color:var(--good);background:var(--good-bg)}
.delta.worse{color:var(--poor);background:var(--poor-bg)}
.delta.even,.delta.na{color:var(--muted)}
.warn{color:var(--avg);font-size:13px}
.leftout{border:1px solid var(--line);border-radius:12px;padding:18px 16px;margin-top:24px}
.leftout p{margin:0 0 12px}
.leftout td,.leftout th{text-align:left}
.leftout td.num{text-align:right}
footer{margin-top:28px;color:var(--muted);font-size:13px}
footer p{margin:0 0 6px}
code{font-size:13px}
</style>
</head>
<body>
<main>
<h1>Same site, but faster</h1>
<p class="sub">Lighthouse scorecard${hasClone ? ": original vs clone" : ": original page"}</p>
${headline}
<dl>
<dt>Original</dt><dd><a href="${esc(r.urls.original)}">${esc(r.urls.original)}</a></dd>
${hasClone ? `<dt>Clone</dt><dd><a href="${esc(r.urls.clone)}">${esc(r.urls.clone)}</a></dd>` : `<dt>Clone</dt><dd>not built yet</dd>`}
<dt>Run</dt><dd>${esc(whenText)}</dd>
<dt>Method</dt><dd>Lighthouse ${esc(r.lighthouse)}, ${r.runsPerUrl} run${r.runsPerUrl === 1 ? "" : "s"} per URL and preset, median of each number</dd>
</dl>
<div class="grid">
${sections}
</div>
${leftOut}
${failed}
<footer>
<p>Scores: 90–100 good, 50–89 needs improvement, 0–49 poor. Metric colours use Lighthouse's own per-metric thresholds. Lower is better for every metric.${hasClone ? " A green difference means the clone is better; grey means the gap is within run-to-run noise." : ""}</p>
<p>Lab data: mobile uses ${esc(r.throttling.mobile)}; desktop uses ${esc(r.throttling.desktop)}. Small grey ranges under a value are the min–max across runs. Compare original and clone from the same report, not across machines or days.</p>
</footer>
</main>
</body>
</html>
`;
}
