#!/usr/bin/env node
// /poc state machine: prove ONE section is good, stop for approval, then the full page.
// All state lives in docs/research/manifest.json under `poc`, so `/poc continue` picks up
// exactly where the last session stopped.
//
// Phases (wall-clock timed; the wait for approval is not counted):
//   discover → pilot → awaiting_approval → full → scorecard → report → done
//
// Usage:
//   node scripts/poc.mjs start <url> [--hide "<sel>"] [--accept-cookies]   init manifest + POC state, start the clock
//   node scripts/poc.mjs phase <discover|pilot|full|scorecard|report> --start|--end
//   node scripts/poc.mjs mark "<label>"                   a timestamp inside the current phase
//   node scripts/poc.mjs sections                         discovered sections with thumbnails (markdown)
//   node scripts/poc.mjs pick [<section-name>]            choose the pilot (default: the hero)
//   node scripts/poc.mjs gate [--clone <url>] [--section <name>]   fonts, text, pixels, interactions per width
//   node scripts/poc.mjs deploy                           private preview + anonymous checks
//   node scripts/poc.mjs check                            re-run the anonymous checks
//   node scripts/poc.mjs review                           pilot report, then STOP at the approval gate
//   node scripts/poc.mjs approve | decline                only after the user said yes / no
//   node scripts/poc.mjs gate-all [--clone <url>]         full page: the gate for every section
//   node scripts/poc.mjs scorecard [--runs 3]             Lighthouse original vs the private preview
//   node scripts/poc.mjs report                           docs/research/poc/<host>/POC.md
//   node scripts/poc.mjs publish --yes-public             explicit user choice only (`/poc publish`)
//   node scripts/poc.mjs status | resume                  where we are + the next command
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { PNG } from "pngjs";
import { parseArgs, hostOf, writeReviewPng } from "./lib.mjs";
import { loadManifest, saveManifest, findPage, routeOfUrl } from "./manifest-lib.mjs";
import { deployPreview, checkPreview, publish, projectNameFor, bypassSecret, DEFAULT_SCOPE } from "./vercel-deploy.mjs";
import { leftOutData } from "./scorecard-lib.mjs";

const [cmd, ...rest] = process.argv.slice(2);
const args = parseArgs(rest);
const PHASES = ["discover", "pilot", "full", "scorecard", "report"];
const VPS = ["pc", "ipad", "phone"];
const VP_WIDTH = { pc: 1440, ipad: 768, phone: 390 };

const now = () => new Date().toISOString();
const die = (msg) => {
  console.error(`✗ ${msg}`);
  process.exit(1);
};
function load() {
  const m = loadManifest();
  if (!m?.poc) die("No POC in progress. Start one: node scripts/poc.mjs start <url>");
  return m;
}
const routeOf = (m) => routeOfUrl(m.poc.url) || "/";
const hostDir = (m) => `docs/research/poc/${hostOf(m.poc.url)}`;
const fmtDur = (ms) => {
  if (ms == null) return "—";
  const s = Math.round(ms / 1000);
  const h = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return h ? `${h} h ${String(mm).padStart(2, "0")} min` : mm ? `${mm} min ${String(ss).padStart(2, "0")} s` : `${ss} s`;
};
const phaseMs = (p) => (p?.start ? (p.end ? Date.parse(p.end) : Date.now()) - Date.parse(p.start) : null);

function startPhase(m, name) {
  const p = (m.poc.phases[name] ||= {});
  if (!p.start) p.start = now();
  delete p.end;
  m.poc.phase = name;
}
function endPhase(m, name) {
  const p = (m.poc.phases[name] ||= {});
  if (!p.start) p.start = now();
  p.end = now();
}
function mark(m, label) {
  const phase = m.poc.phase;
  ((m.poc.phases[phase] ||= {}).marks ||= []).push({ label, at: now() });
}

function run(script, argv) {
  const r = spawnSync(process.execPath, [script, ...argv], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024, env: { ...process.env, MSYS_NO_PATHCONV: "1" } });
  return { code: r.status, out: r.stdout || "", err: r.stderr || "" };
}
const captureArgs = (m) => [...(m.poc.hide ? ["--hide", m.poc.hide] : []), ...(m.poc.acceptCookies ? ["--accept-cookies"] : [])];

function discovery(m) {
  const f = `docs/research/${hostOf(m.poc.url)}/discovery.json`;
  if (!existsSync(f)) return null;
  const d = JSON.parse(readFileSync(f, "utf8"));
  const page = d.pages.find((p) => p.route === routeOf(m)) || d.pages[0];
  const comps = new Map(d.components.map((c) => [c.name, c]));
  // Section order on this page, with kind, height and thumbnail from the component inventory.
  const manifestPage = findPage(m, page.route);
  return page.sections.map((s, i) => {
    const c = comps.get(s.component);
    const inst = c?.instances.find((x) => x.route === page.route && x.selector === s.selector);
    const ms = manifestPage?.sections.find((x) => x.selector === s.selector);
    return { order: i + 1, name: ms?.name || c?.kebab, component: s.component, kind: c?.kind, selector: s.selector, heading: s.heading, height: inst?.height ?? null, shot: inst?.screenshot ?? null, hints: c?.hints };
  });
}

// Pilot default: the hero = the first non-global section that is at least 300px tall.
function defaultPilot(list) {
  const body = list.filter((s) => s.kind !== "global");
  return body.find((s) => (s.height ?? 0) >= 300) || body[0] || list[0];
}

// ── the per-width gate for one section ──
function gateSection(m, { name, selector }, cloneUrl) {
  const pair = ["--original", m.poc.url, "--clone", cloneUrl, "--selector", selector, "--clone-selector", `[data-section=${name}]`, ...captureArgs(m)];
  const res = { name, selector, clone: cloneUrl, at: now(), viewports: {} };
  for (const vp of VPS) {
    console.error(`▶ ${name} @ ${vp} (${VP_WIDTH[vp]}px)`);
    const fonts = run("scripts/fonts-check.mjs", [...pair, "--viewport", vp]);
    const text = run("scripts/text-diff.mjs", [...pair, "--viewport", vp]);
    const diff = run("scripts/diff.mjs", [...pair, "--viewport", vp, "--name", name]);
    const inter = run("scripts/interactions.mjs", ["--url", cloneUrl, "--viewport", vp, ...captureArgs(m)]);
    let d = null;
    try {
      d = JSON.parse(diff.out.slice(diff.out.indexOf("{"))).viewports?.[vp] || null;
    } catch {
      /* NOT CAPTURED */
    }
    const worst = d?.bands?.reduce((w, b) => (b.match < w.match ? b : w));
    const controls = (inter.out.match(/^\s+[✓✗] /gm) || []).length;
    const row = {
      pixels: d ? { pass: !!d.pass, matchExNoise: d.matchExNoise, strictMatch: d.strictMatch, worstBand: worst?.match ?? null, heightDelta: d.cloneHeight - d.originalHeight, widthEqual: d.cloneWidth === d.originalWidth, noisePct: d.noisePct, failReasons: d.failReasons || [] } : { pass: false, failReasons: ["not captured"] },
      fonts: { pass: fonts.code === 0, detail: (fonts.out.match(/✓ .*|✗ .*/g) || []).slice(0, 3).join(" | ") },
      text: { pass: text.code === 0, detail: (text.out.match(/✓ .*|✗ .*/g) || []).slice(0, 3).join(" | ") },
      interactions: { pass: inter.code === 0, controls, detail: inter.code === 0 ? `${controls} control(s) respond` : (inter.out.match(/✗ .*/g) || []).slice(0, 3).join(" | ") },
    };
    row.pass = row.pixels.pass && row.fonts.pass && row.text.pass && row.interactions.pass;
    res.viewports[vp] = row;
    const p = row.pixels;
    console.error(`  ${row.pass ? "PASS" : "FAIL"} · pixels ${p.matchExNoise?.toFixed?.(2) ?? "—"}% (worst band ${p.worstBand ?? "—"}%, Δh ${p.heightDelta ?? "—"}px) · fonts ${row.fonts.pass ? "ok" : "FAIL"} · text ${row.text.pass ? "ok" : "FAIL"} · interactions ${row.interactions.pass ? "ok" : "FAIL"}`);
  }
  res.pass = VPS.every((vp) => res.viewports[vp].pass);
  res.sideBySide = sideBySide(m, name);
  return res;
}

// original | clone, next to each other, from the gate's own captures.
function sideBySide(m, name) {
  const out = {};
  const dir = join(hostDir(m), "shots");
  mkdirSync(dir, { recursive: true });
  for (const vp of VPS) {
    const a = `docs/research/qa/${name}-${vp}-original.png`;
    const b = `docs/research/qa/${name}-${vp}-clone.png`;
    if (!existsSync(a) || !existsSync(b)) continue;
    const A = PNG.sync.read(readFileSync(a));
    const B = PNG.sync.read(readFileSync(b));
    const gap = 24;
    const img = new PNG({ width: A.width + gap + B.width, height: Math.max(A.height, B.height) });
    img.data.fill(255);
    PNG.bitblt(A, img, 0, 0, A.width, A.height, 0, 0);
    PNG.bitblt(B, img, 0, 0, B.width, B.height, A.width + gap, 0);
    const dest = join(dir, `${name}-${vp}-original-vs-clone.png`);
    if (!writeReviewPng(img, dest, 1280)) writeFileSync(dest, PNG.sync.write(img));
    out[vp] = dest.replace(/\\/g, "/");
  }
  return out;
}

function gateTable(g) {
  const pct = (v) => (typeof v === "number" ? `${v.toFixed(2)}%` : "—");
  const ok = (b) => (b ? "✓" : "✗");
  const rows = VPS.map((vp) => {
    const r = g.viewports[vp];
    if (!r) return `| ${vp} ${VP_WIDTH[vp]} | — | — | — | — | — | — | — |`;
    const p = r.pixels;
    return `| ${vp} ${VP_WIDTH[vp]} | ${pct(p.matchExNoise)} | ${pct(p.worstBand)} | ${p.heightDelta ?? "—"} px | ${ok(r.fonts.pass)} | ${ok(r.text.pass)} | ${ok(r.interactions.pass)} ${r.interactions.controls ? `(${r.interactions.controls})` : ""} | **${r.pass ? "PASS" : "FAIL"}** |`;
  });
  return ["| width | pixels (ex-noise) | worst band | height Δ | fonts | text + lines | interactions | gate |", "|---|---|---|---|---|---|---|---|", ...rows].join("\n");
}

function residuals(g) {
  const out = [];
  for (const vp of VPS) {
    const r = g.viewports[vp];
    if (!r || r.pass) continue;
    const why = [...(r.pixels.failReasons || []), !r.fonts.pass && `fonts: ${r.fonts.detail}`, !r.text.pass && `text: ${r.text.detail}`, !r.interactions.pass && `interactions: ${r.interactions.detail}`].filter(Boolean);
    out.push(`- ${g.name} · ${vp} · ${r.pixels.matchExNoise?.toFixed?.(2) ?? "—"}% · ${why.join("; ")}`);
  }
  return out;
}

function timesTable(m) {
  const label = { discover: "1. Discover", pilot: "2–4. Pilot section (pick, clone, gate, deploy)", full: "6. Full page", scorecard: "7. Scorecard", report: "8. Report" };
  const rows = PHASES.filter((p) => m.poc.phases[p]?.start).map((p) => `| ${label[p]} | ${fmtDur(phaseMs(m.poc.phases[p]))}${m.poc.phases[p].end ? "" : " (running)"} |`);
  const pre = ["discover", "pilot"].map((p) => phaseMs(m.poc.phases[p]) || 0).reduce((a, b) => a + b, 0);
  return ["| phase | time |", "|---|---|", ...rows, `| **Steps 1–4 total** | **${fmtDur(pre)}** |`].join("\n");
}

function marksList(m, phase) {
  const p = m.poc.phases[phase];
  if (!p?.marks?.length) return "";
  return p.marks.map((k) => `- ${fmtDur(Date.parse(k.at) - Date.parse(p.start))}: ${k.label}`).join("\n");
}

function deployBlock(d) {
  if (!d) return "Not deployed yet.";
  const lines = [`- Private preview: ${d.previewUrl} (Vercel project \`${d.project}\`, behind Vercel Authentication)`, `- Images: ${d.buildEnv?.PIXELTWIN_IMAGES === "optimized" ? "optimized (AVIF/WebP, resized)" : "reference bytes (unoptimized)"}`, `- Checked ${d.checkedAt}:`];
  for (const c of d.checks || []) lines.push(`  - ${c.pass ? "✓" : "✗"} ${c.name}: ${c.detail}`);
  lines.push(`- Result: **${d.pass ? "private" : "NOT VERIFIED PRIVATE: do not share"}**`);
  return lines.join("\n");
}

function md(rel, from) {
  return relative(from, rel).replace(/\\/g, "/");
}

function pilotReport(m) {
  const dir = hostDir(m);
  mkdirSync(dir, { recursive: true });
  const g = m.poc.pilot.gate;
  const shots = g?.sideBySide || {};
  const body = `# POC pilot: ${m.poc.pilot.component} on ${m.poc.url}

Pilot section \`${m.poc.pilot.name}\` (\`${m.poc.pilot.selector}\`), cloned with the component pipeline and measured with the unchanged gate (≥99.5% pixels ex-noise, every band ≥98%, height ±1px, identical fonts, text and line counts, no inert controls).

## Gate

${g ? gateTable(g) : "Gate not run yet."}

${g && residuals(g).length ? `Residuals:\n\n${residuals(g).join("\n")}\n` : ""}
## Original (left) vs clone (right)

${VPS.filter((vp) => shots[vp]).map((vp) => `### ${vp} ${VP_WIDTH[vp]}px\n\n![${vp}](${md(shots[vp], dir)})`).join("\n\n") || "No captures yet."}

## Preview

${deployBlock(m.poc.deploy)}

## Time

${timesTable(m)}

${marksList(m, "pilot") ? `Pilot milestones (from the start of the pilot phase):\n\n${marksList(m, "pilot")}\n` : ""}
## Next

${m.poc.phase === "awaiting_approval" ? "**Waiting for approval.** Pilot section passes. Clone the full page? Answer yes to continue with `/poc continue` (it runs `node scripts/poc.mjs approve` first)." : `Phase: ${m.poc.phase}.`}
`;
  const f = join(dir, "pilot.md");
  writeFileSync(f, body);
  return f.replace(/\\/g, "/");
}

function latestScorecard(m) {
  const s = m.poc.scorecard;
  if (!s?.json || !existsSync(s.json)) return null;
  return JSON.parse(readFileSync(s.json, "utf8"));
}

function scorecardTable(r) {
  const rows = [];
  for (const preset of r.presets) {
    const o = r.results[preset]?.original;
    const c = r.results[preset]?.clone;
    if (!o || !c) continue;
    const ms = (v) => (v == null ? "—" : v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${Math.round(v)} ms`);
    const mb = (v) => (v == null ? "—" : `${(v / 1e6).toFixed(2)} MB`);
    rows.push(`| ${preset} | ${o.scores.performance} → ${c.scores.performance} | ${o.scores.accessibility} → ${c.scores.accessibility} | ${o.scores["best-practices"]} → ${c.scores["best-practices"]} | ${o.scores.seo} → ${c.scores.seo} | ${ms(o.metrics.lcp)} → ${ms(c.metrics.lcp)} | ${ms(o.metrics.tbt)} → ${ms(c.metrics.tbt)} | ${mb(o.metrics.bytes)} → ${mb(c.metrics.bytes)} | ${o.metrics.requests} → ${c.metrics.requests} |`);
  }
  return ["| preset | performance | accessibility | best practices | SEO | LCP | TBT | page weight | requests |", "|---|---|---|---|---|---|---|---|---|", ...rows].join("\n");
}

function fullReport(m) {
  const dir = hostDir(m);
  mkdirSync(dir, { recursive: true });
  const page = findPage(m, routeOf(m));
  const all = m.poc.full?.gate;
  const sectionRows = (page?.sections || []).map((s) => {
    const g = all?.sections?.[s.name] || (s.name === m.poc.pilot?.name ? m.poc.pilot.gate : null);
    const cell = (vp) => (g?.viewports?.[vp] ? `${g.viewports[vp].pass ? "✓" : "✗"} ${g.viewports[vp].pixels.matchExNoise?.toFixed?.(2) ?? "—"}%` : "—");
    return `| ${s.name} | ${cell("pc")} | ${cell("ipad")} | ${cell("phone")} | ${g ? (g.pass ? "PASS" : "FAIL") : "not gated"} |`;
  });
  const passed = (page?.sections || []).filter((s) => (all?.sections?.[s.name] || (s.name === m.poc.pilot?.name ? m.poc.pilot.gate : null))?.pass).length;
  const res = Object.values(all?.sections || {}).flatMap(residuals);
  const sc = latestScorecard(m);
  const lo = sc ? leftOutData(sc) : null;
  const body = `# POC: ${m.poc.url}

Started ${m.poc.startedAt.slice(0, 16).replace("T", " ")} UTC. Pilot: \`${m.poc.pilot?.name}\` (approved ${m.poc.approvedAt ? m.poc.approvedAt.slice(0, 16).replace("T", " ") + " UTC" : "—"}).

## Sections: ${passed}/${page?.sections.length ?? 0} pass the gate

| section | pc 1440 | ipad 768 | phone 390 | gate |
|---|---|---|---|---|
${sectionRows.join("\n")}

${res.length ? `### Residuals\n\n${res.join("\n")}\n` : "No residuals."}

## Scorecard (median of ${sc?.runsPerUrl ?? "—"} Lighthouse runs, original → clone)

${sc ? scorecardTable(sc) : "Not run yet: `node scripts/poc.mjs scorecard`."}

${sc ? `Full report: [${m.poc.scorecard.html}](${md(m.poc.scorecard.html, dir)}). The clone's SEO score is lower on purpose: every clone page sends noindex.` : ""}

### What the clone leaves out

${lo ? `The original page requested ${lo.originalHostCount} hosts; the clone requested ${lo.cloneOwnDomainOnly ? "only its own domain" : lo.cloneHosts.join(", ")}. Requests the clone does not make (${lo.requests} requests, ${(lo.bytes / 1e6).toFixed(2)} MB):\n\n| who | category | hosts | requests | bytes |\n|---|---|---|---|---|\n${lo.rows.map((g) => `| ${g.entity} | ${g.category} | ${g.hosts.join(", ")} | ${g.requests} | ${Math.round(g.bytes / 1e3)} KB |`).join("\n")}` : "Comes from the scorecard run."}

## Preview

${deployBlock(m.poc.deploy)}
${m.poc.published ? `\n**Published** ${m.poc.published.publishedAt}: ${m.poc.published.publicUrl} (public, noindex).` : "\nNot published. Going public is a separate choice: `/poc publish`."}

## Time per phase

${timesTable(m)}

Pilot report: [pilot.md](pilot.md).
`;
  const f = join(dir, "POC.md");
  writeFileSync(f, body);
  return f.replace(/\\/g, "/");
}

function nextStep(m) {
  const p = m.poc;
  const url = p.url;
  switch (p.phase) {
    case "discover":
      return existsSync(`docs/research/${hostOf(url)}/discovery.json`)
        ? `node scripts/poc.mjs sections   # show the list, then: node scripts/poc.mjs pick [<name>]`
        : `node scripts/discover.mjs ${url} --pages ${routeOf(m)}${p.hide ? ` --hide "${p.hide}"` : ""}${p.acceptCookies ? " --accept-cookies" : ""}`;
    case "pilot":
      if (!p.pilot) return `node scripts/poc.mjs pick [<section-name>]`;
      if (!p.pilot.gate?.pass) return `clone-component flow: /clone ${url} "${p.pilot.selector}" ${p.pilot.component}, then npm run build && npm run qa:serve, then node scripts/poc.mjs gate`;
      if (!p.deploy?.pass) return `node scripts/poc.mjs deploy`;
      return `node scripts/poc.mjs review   # then STOP and ask the user`;
    case "awaiting_approval":
      return `ASK THE USER: "Pilot section passes. Clone the full page?" On yes: node scripts/poc.mjs approve`;
    case "full":
      return `clone-page flow for the remaining sections (node scripts/manifest.mjs resume), then node scripts/poc.mjs gate-all, then node scripts/poc.mjs deploy`;
    case "scorecard":
      return `node scripts/poc.mjs scorecard`;
    case "report":
      return `node scripts/poc.mjs report`;
    case "stopped":
      return `POC stopped at the approval gate (declined). Re-open with: node scripts/poc.mjs approve`;
    case "done":
      return `Done. Report: ${hostDir(m)}/POC.md. Publishing stays a separate choice: /poc publish`;
    default:
      return `node scripts/poc.mjs status`;
  }
}

function printStatus(m) {
  const p = m.poc;
  console.log(`POC ${p.url}  ·  phase: ${p.phase}`);
  if (p.pilot) console.log(`pilot: ${p.pilot.name} (${p.pilot.component}) · gate ${p.pilot.gate ? (p.pilot.gate.pass ? "PASS" : "FAIL") : "not run"}`);
  if (p.deploy) console.log(`preview: ${p.deploy.previewUrl} · ${p.deploy.pass ? "private (verified)" : "NOT VERIFIED"}`);
  console.log(`\n${timesTable(m)}\n\nNEXT: ${nextStep(m)}`);
}

// ── commands ──
switch (cmd) {
  case "start": {
    const url = args._[0];
    if (!url || !/^https?:\/\//.test(url)) die("Usage: node scripts/poc.mjs start <url>");
    let m = loadManifest();
    if (m?.site && hostOf(m.site) !== hostOf(url)) die(`This repo is already cloning ${m.site}. One repo clones one site: start a fresh copy of PixelTwin for ${hostOf(url)}.`);
    if (m?.poc) {
      console.error("A POC is already in progress here; resuming.");
      printStatus(m);
      break;
    }
    m ||= { site: new URL(url).origin, createdAt: now(), pages: [] };
    const route = routeOfUrl(url) || "/";
    if (!findPage(m, route)) m.pages.push({ url, route, status: "pending", sections: [] });
    m.poc = { url, startedAt: now(), phase: "discover", phases: {}, hide: typeof args.hide === "string" ? args.hide : null, acceptCookies: !!args["accept-cookies"] };
    startPhase(m, "discover");
    saveManifest(m);
    printStatus(m);
    break;
  }
  case "phase": {
    const m = load();
    const name = args._[0];
    if (!PHASES.includes(name)) die(`phase must be one of ${PHASES.join(", ")}`);
    if (args.end) endPhase(m, name);
    else startPhase(m, name);
    saveManifest(m);
    printStatus(m);
    break;
  }
  case "mark": {
    const m = load();
    mark(m, args._.join(" ") || "mark");
    saveManifest(m);
    break;
  }
  case "sections": {
    const m = load();
    const list = discovery(m);
    if (!list) die(`No discovery yet. Run: ${nextStep(m)}`);
    const pick = defaultPilot(list);
    console.log(`| # | section | component | kind | height | heading | selector | screenshot |\n|---|---|---|---|---|---|---|---|`);
    for (const s of list) {
      const review = s.shot ? s.shot.replace(/\.png$/, "-review.png") : null;
      console.log(`| ${s.order} | ${s.name}${s === pick ? " ← default pilot" : ""} | ${s.component} | ${s.kind} | ${s.height ?? "—"} | ${s.heading || "—"} | \`${s.selector}\` | ${review && existsSync(review) ? review : s.shot || "—"} |`);
    }
    break;
  }
  case "pick": {
    const m = load();
    const list = discovery(m);
    if (!list) die(`No discovery yet. Run: ${nextStep(m)}`);
    const want = args._[0];
    const s = want ? list.find((x) => x.name === want || x.component === want) : defaultPilot(list);
    if (!s) die(`No section "${want}". Sections: ${list.map((x) => x.name).join(", ")}`);
    endPhase(m, "discover");
    startPhase(m, "pilot");
    m.poc.pilot = { name: s.name, component: s.component, selector: s.selector, chosen: want ? "user" : "default (hero)", heaviness: s.hints || null };
    mark(m, `pilot picked: ${s.name}`);
    saveManifest(m);
    console.log(`Pilot: ${s.name} (${s.component}) · ${s.selector}${want ? "" : " · default: first non-global section ≥300px tall"}`);
    console.log(`Next: /clone ${m.poc.url} "${s.selector}" ${s.component}`);
    break;
  }
  case "gate": {
    const m = load();
    if (!m.poc.pilot) die("Pick a pilot first: node scripts/poc.mjs pick");
    const name = typeof args.section === "string" ? args.section : m.poc.pilot.name;
    const sel = name === m.poc.pilot.name ? m.poc.pilot.selector : findPage(m, routeOf(m))?.sections.find((s) => s.name === name)?.selector;
    const cloneUrl = typeof args.clone === "string" ? args.clone : `http://127.0.0.1:3100${routeOf(m)}`;
    const probe = await fetch(cloneUrl).then((r) => r.text()).catch(() => "");
    if (!probe.includes(`data-section="${name}"`)) die(`${cloneUrl} does not serve [data-section="${name}"]. Is qa:serve running this app's latest build?`);
    // Another workspace can own the port and serve a similar page: the HTML must carry THIS build's id.
    const buildId = existsSync(".next/BUILD_ID") ? readFileSync(".next/BUILD_ID", "utf8").trim() : null;
    if (buildId && !probe.includes(buildId)) die(`${cloneUrl} serves a different build than .next/BUILD_ID (${buildId}): another app owns that port, or the server predates the last build. Use --clone http://127.0.0.1:<free-port>/.`);
    // Which image mode this build serves: the gate result only holds for that mode, and
    // deploy ships the same one.
    const images = probe.includes("/_next/image?") ? "optimized" : "original";
    console.error(`  images: ${images} (${images === "optimized" ? "PIXELTWIN_IMAGES=optimized build" : "reference bytes, unoptimized"})`);
    const g = { ...gateSection(m, { name, selector: sel }, cloneUrl), images };
    const fresh = loadManifest();
    if (name === fresh.poc.pilot.name) fresh.poc.pilot.gate = g;
    mark(fresh, `gate ${name}: ${g.pass ? "PASS" : "FAIL"}`);
    const s = findPage(fresh, routeOf(fresh))?.sections.find((x) => x.name === name);
    if (s) {
      for (const vp of VPS) if (typeof g.viewports[vp]?.pixels.matchExNoise === "number") s.scores[vp] = Number(g.viewports[vp].pixels.matchExNoise.toFixed(2));
      if (g.pass) s.stage = "qa_passed";
    }
    saveManifest(fresh);
    console.log(gateTable(g));
    if (!g.pass) {
      console.log(`\nGATE FAILED. Dispatch the fidelity-fixer (3 attempts), rebuild, re-run. Never loosen thresholds.\n${residuals(g).join("\n")}`);
      process.exit(1);
    }
    break;
  }
  case "gate-all": {
    const m = load();
    const cloneUrl = typeof args.clone === "string" ? args.clone : `http://127.0.0.1:3100${routeOf(m)}`;
    const page = findPage(m, routeOf(m));
    const results = {};
    const html = await fetch(cloneUrl).then((r) => r.text()).catch(() => "");
    const images = html.includes("/_next/image?") ? "optimized" : "original";
    for (const s of page.sections) results[s.name] = { ...gateSection(m, s, cloneUrl), images };
    const fresh = loadManifest();
    fresh.poc.full = { ...(fresh.poc.full || {}), gate: { at: now(), images, sections: results } };
    const fp = findPage(fresh, routeOf(fresh));
    for (const s of fp.sections) {
      const g = results[s.name];
      for (const vp of VPS) if (typeof g?.viewports[vp]?.pixels.matchExNoise === "number") s.scores[vp] = Number(g.viewports[vp].pixels.matchExNoise.toFixed(2));
      if (g?.pass) s.stage = "qa_passed";
    }
    mark(fresh, `gate-all: ${Object.values(results).filter((g) => g.pass).length}/${page.sections.length} pass`);
    saveManifest(fresh);
    for (const g of Object.values(results)) console.log(`\n### ${g.name}\n\n${gateTable(g)}`);
    process.exit(Object.values(results).every((g) => g.pass) ? 0 : 1);
  }
  case "deploy":
  case "check": {
    const m = load();
    const project = m.poc.deploy?.project || projectNameFor(m.site);
    const scope = m.poc.deploy?.scope || DEFAULT_SCOPE;
    let d;
    try {
      // Ship the image mode the latest gate measured (full page gate wins over the pilot's).
      const images = m.poc.full?.gate?.images || m.poc.pilot?.gate?.images || "original";
      const buildEnv = images === "optimized" ? { PIXELTWIN_IMAGES: "optimized" } : {};
      d = cmd === "deploy" ? await deployPreview({ project, scope, buildEnv }) : await checkPreview({ project, scope, previewUrl: m.poc.deploy?.previewUrl || die("nothing deployed yet") });
    } catch (e) {
      die(e.message);
    }
    const fresh = loadManifest();
    fresh.poc.deploy = { ...(fresh.poc.deploy || {}), ...d };
    mark(fresh, `${cmd}: ${d.pass ? "private preview verified" : "NOT VERIFIED PRIVATE"}`);
    saveManifest(fresh);
    console.log(deployBlock(fresh.poc.deploy));
    if (!d.pass) {
      console.log("\nSTOP: the anonymous checks failed. Report this to the user; share no URL.");
      process.exit(1);
    }
    break;
  }
  case "review": {
    const m = load();
    if (!m.poc.pilot?.gate) die("Run the gate first: node scripts/poc.mjs gate");
    if (!m.poc.deploy?.pass) die("Deploy and verify the private preview first: node scripts/poc.mjs deploy");
    if (m.poc.phase === "pilot") {
      endPhase(m, "pilot");
      m.poc.phase = "awaiting_approval";
      m.poc.awaitingSince = now();
    }
    saveManifest(m);
    const f = pilotReport(m);
    console.log(readFileSync(f, "utf8"));
    console.log(`\nPilot report: ${f}`);
    console.log(m.poc.pilot.gate.pass ? `\nSTOP HERE. Ask the user: "Pilot section passes. Clone the full page?"` : `\nSTOP HERE. The pilot does NOT pass every check (residuals above). Ask the user whether to continue anyway, fix more, or stop.`);
    break;
  }
  case "approve":
  case "decline": {
    const m = load();
    if (m.poc.phase !== "awaiting_approval" && m.poc.phase !== "stopped") die(`Not at the approval gate (phase: ${m.poc.phase}).`);
    if (cmd === "approve") {
      m.poc.approvedAt = now();
      startPhase(m, "full");
    } else {
      m.poc.declinedAt = now();
      m.poc.phase = "stopped";
    }
    saveManifest(m);
    printStatus(m);
    break;
  }
  case "scorecard": {
    const m = load();
    if (!m.poc.deploy?.previewUrl) die("Deploy the clone first: node scripts/poc.mjs deploy");
    if (m.poc.phase === "full") endPhase(m, "full");
    startPhase(m, "scorecard");
    saveManifest(m);
    const secret = bypassSecret(m.poc.deploy.project, m.poc.deploy.scope);
    if (!secret) die("No automation-bypass secret on the project; run node scripts/poc.mjs deploy again.");
    const out = `docs/research/poc/${hostOf(m.poc.url)}/scorecard`;
    const r = spawnSync(process.execPath, ["scripts/scorecard.mjs", "--original", m.poc.url, "--clone", m.poc.deploy.previewUrl, "--clone-bypass-env", "PIXELTWIN_BYPASS", "--out", out, "--runs", String(args.runs || 3), "--name", `${hostOf(m.poc.url).replace(/\./g, "-")}-poc`], {
      stdio: ["ignore", "inherit", "inherit"],
      env: { ...process.env, PIXELTWIN_BYPASS: secret },
    });
    const files = readdirSync(out).filter((f) => f.endsWith(".json")).sort();
    const fresh = loadManifest();
    if (files.length) fresh.poc.scorecard = { json: `${out}/${files.at(-1)}`, html: `${out}/${files.at(-1).replace(/\.json$/, ".html")}`, at: now() };
    endPhase(fresh, "scorecard");
    startPhase(fresh, "report");
    saveManifest(fresh);
    if (r.status !== 0) die("scorecard failed; see above");
    break;
  }
  case "report": {
    const m = load();
    if (m.poc.pilot) pilotReport(m);
    const f = fullReport(m);
    if (m.poc.phase === "report") {
      endPhase(m, "report");
      m.poc.phase = "done";
      saveManifest(m);
      fullReport(m);
    }
    console.log(readFileSync(f, "utf8"));
    console.log(`\nReport: ${f}`);
    break;
  }
  case "publish": {
    const m = load();
    if (!args["yes-public"]) die("Publishing makes the clone PUBLIC at <project>.vercel.app. Only on the user's explicit request (/poc publish): add --yes-public.");
    if (!m.poc.deploy?.project) die("Nothing deployed yet.");
    const r = await publish({ project: m.poc.deploy.project, scope: m.poc.deploy.scope, buildEnv: m.poc.deploy.buildEnv || {} });
    m.poc.published = r;
    saveManifest(m);
    console.log(JSON.stringify(r, null, 2));
    process.exit(r.pass ? 0 : 1);
  }
  case "status":
  case "resume":
    printStatus(load());
    break;
  default:
    console.error("Commands: start | phase | mark | sections | pick | gate | gate-all | deploy | check | review | approve | decline | scorecard | report | publish | status");
    process.exit(1);
}
