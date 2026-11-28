#!/usr/bin/env node
// Run the full per-section gate for every section of a manifest route:
// diff.mjs (pixels), text-diff.mjs (text + line counts) and fonts-check.mjs (rendered files),
// at all three viewports, with the right selector PAIR for each section.
// Opt-in: --checks diff,text,fonts,sweep adds sweep.mjs (layout parity at every width
// from 320 to 1920px, not just the three gate viewports). It's slower, so it's off by default:
//   reference: the manifest's CSS selector  ·  clone: [data-section=<name>]
// (diff.mjs --route --triage reuses the reference selector on the clone, which can't match
// our data-section markup, so its per-section rows show NOT CAPTURED.)
//
// Usage:
//   node scripts/qa-sections.mjs --clone http://127.0.0.1:3100/ [--route /] [--only a,b] [--concurrency 3]
//     [--checks diff,text,fonts[,sweep]] [--fresh-original]
// Writes docs/research/qa/summary-<route-slug>.json and records diff scores in the manifest
// (stage qa_passed only when all three viewports pass every check).
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { parseArgs } from "./lib.mjs";

const args = parseArgs(process.argv.slice(2));
let route = typeof args.route === "string" ? args.route : "/";
// Git Bash (MSYS) rewrites a bare "/" argument into the Git install path. Undo that.
if (/^[A-Za-z]:[\\/]/.test(route) && /Git/i.test(route)) route = "/";
const clone = String(args.clone || "http://127.0.0.1:3100/");
const concurrency = Number(args.concurrency || 3);
const checks = String(args.checks || "diff,text,fonts").split(",");
const only = typeof args.only === "string" ? args.only.split(",") : null;

const manifest = JSON.parse(readFileSync("docs/research/manifest.json", "utf8"));
const page = manifest.pages.find((p) => p.route === route);
if (!page) throw new Error(`route ${route} not in manifest`);
const original = page.url;
const sections = page.sections.filter((s) => !only || only.includes(s.name));
const cloneUrl = new URL(route, clone).href;

function run(script, extra) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [script, ...extra], { env: { ...process.env, MSYS_NO_PATHCONV: "1" } });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("close", (code) => resolve({ code, out }));
  });
}

async function qaSection(s) {
  const base = ["--original", original, "--clone", cloneUrl, "--selector", s.selector, "--clone-selector", `[data-section=${s.name}]`, "--viewport", "all"];
  const result = { name: s.name, selector: s.selector };
  if (checks.includes("diff")) {
    const r = await run("scripts/diff.mjs", [...base, "--name", s.name, ...(args["fresh-original"] ? ["--fresh-original"] : [])]);
    result.diff = { pass: r.code === 0, lines: r.out.split("\n").filter((l) => /^\[.*\] (PASS|FAIL)|NOT CAPTURED|↳/.test(l.trim())) };
    for (const l of result.diff.lines) {
      const m = l.match(/\[[^\]]+ (pc|ipad|phone)\] (?:PASS|FAIL) · match ([\d.]+)%/);
      if (m) (result.scores ||= {})[m[1]] = Number(m[2]);
    }
  }
  if (checks.includes("text")) {
    const r = await run("scripts/text-diff.mjs", base);
    result.text = { pass: r.code === 0, tail: r.out.trim().split("\n").slice(-6) };
  }
  if (checks.includes("fonts")) {
    const r = await run("scripts/fonts-check.mjs", base);
    result.fonts = { pass: r.code === 0, tail: r.out.trim().split("\n").slice(-4) };
  }
  if (checks.includes("sweep")) {
    const r = await run("scripts/sweep.mjs", ["--original", original, "--clone", cloneUrl, "--selector", s.selector, "--clone-selector", `[data-section=${s.name}]`, "--name", s.name]);
    result.sweep = { pass: r.code === 0, untrusted: r.code === 3, lines: r.out.split("\n").filter((l) => /^\s+(✗|!)/.test(l)) };
  }
  result.pass = ["diff", "text", "fonts", "sweep"].every((c) => !checks.includes(c) || result[c]?.pass);
  const mark = (ok) => (ok === undefined ? "-" : ok ? "PASS" : "FAIL");
  const sc = result.scores ? Object.entries(result.scores).map(([k, v]) => `${k} ${v}%`).join(" · ") : "";
  const sweepMark = checks.includes("sweep") ? ` · sweep ${result.sweep?.untrusted ? "UNTRUSTED" : mark(result.sweep?.pass)}` : "";
  console.log(`${result.pass ? "✓" : "✗"} ${s.name.padEnd(22)} diff ${mark(result.diff?.pass)} · text ${mark(result.text?.pass)} · fonts ${mark(result.fonts?.pass)}${sweepMark}  ${sc}`);
  for (const l of result.sweep && !result.sweep.pass ? result.sweep.lines : []) console.log(`    ${l.trim()}`);
  return result;
}

const results = [];
const queue = [...sections];
await Promise.all(
  Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    while (queue.length) results.push(await qaSection(queue.shift()));
  })
);
results.sort((a, b) => sections.findIndex((s) => s.name === a.name) - sections.findIndex((s) => s.name === b.name));

// Record into the manifest (one read-modify-write after all workers finish: no races).
const fresh = JSON.parse(readFileSync("docs/research/manifest.json", "utf8"));
const fp = fresh.pages.find((p) => p.route === route);
for (const r of results) {
  const s = fp.sections.find((x) => x.name === r.name);
  if (!s) continue;
  if (r.scores) s.scores = { ...s.scores, ...r.scores };
  if (r.pass && ["diff", "text", "fonts"].every((c) => checks.includes(c))) s.stage = "qa_passed";
  if (r.sweep) s.sweep = r.sweep.untrusted ? "untrusted" : r.sweep.pass ? "pass" : "fail";
}
fresh.updatedAt = new Date().toISOString();
writeFileSync("docs/research/manifest.json", JSON.stringify(fresh, null, 2) + "\n");

const slug = route === "/" ? "home" : route.replace(/^\/|\/$/g, "").replace(/\//g, "-");
mkdirSync("docs/research/qa", { recursive: true });
writeFileSync(`docs/research/qa/summary-${slug}.json`, JSON.stringify({ route, clone: cloneUrl, at: new Date().toISOString(), results }, null, 2));
const passed = results.filter((r) => r.pass).length;
console.log(`\n${passed}/${results.length} sections pass every check · details: docs/research/qa/summary-${slug}.json`);
process.exit(passed === results.length ? 0 : 1);
