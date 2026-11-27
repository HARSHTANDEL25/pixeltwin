#!/usr/bin/env node
// One entry point for the measuring half of a clone: URL in, extraction + spec scaffolds out.
// The building half (filling specs, section-builder agents, QA gate) runs in Claude Code via `/clone`.
//
// Full page:   node scripts/clone.mjs <page-url>
// Component:   node scripts/clone.mjs <page-url> --selector "<css>" --name <kebab-name>
//
// Options:
//   --hide "sel,sel"     hide elements (cookie banners, chat widgets) on capture. Report what you hid.
//   --accept-cookies     seed consent before capture
//   --no-scaffold        stop after extraction (skip spec-scaffold)
//
// What it does:
//   1. creates or extends docs/research/manifest.json (site, page, and the section in component mode)
//   2. runs scripts/extract/page.mjs (site-wide files only on the first run for a host)
//   3. runs scripts/spec-scaffold.mjs for the section (component) or every detected section (page)
//   4. prints the next steps
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { loadManifest, findPage, findSection, routeOfUrl } from "./manifest-lib.mjs";
import { parseArgs } from "./lib.mjs";

const args = parseArgs(process.argv.slice(2));
const url = args._?.[0];
const usage = `Usage:
  node scripts/clone.mjs <page-url>                                   # full page
  node scripts/clone.mjs <page-url> --selector "<css>" --name <name>  # one component
  [--hide "sel,sel"] [--accept-cookies] [--no-scaffold]`;

if (!url || !/^https?:\/\//.test(url)) {
  console.error(usage);
  process.exit(1);
}
const selector = typeof args.selector === "string" ? args.selector : null;
const name = typeof args.name === "string" ? args.name : null;
if ((selector && !name) || (name && !selector)) {
  console.error("Component mode needs both --selector and --name.\n\n" + usage);
  process.exit(1);
}
if (name && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) {
  console.error(`--name must be kebab-case (got "${name}")`);
  process.exit(1);
}

const mode = selector ? "component" : "page";
const host = new URL(url).hostname;
const route = routeOfUrl(url);

// ── 1. manifest ──
let m = loadManifest();
if (!m) {
  run("node", ["scripts/manifest.mjs", "init", new URL(url).origin]);
  m = loadManifest();
} else if (m.site && new URL(m.site).hostname !== host) {
  console.error(
    `This repo is already cloning ${m.site}. One repo clones one site: start a fresh copy of site-cloner for ${host}.`,
  );
  process.exit(1);
}
if (!findPage(m, route)) {
  run("node", ["scripts/manifest.mjs", "add-page", "--url", url, "--route", route]);
  m = loadManifest();
}
if (mode === "component") {
  const page = findPage(m, route);
  if (!findSection(page, name)) {
    run("node", ["scripts/manifest.mjs", "add-section", "--route", route, "--name", name, "--selector", selector]);
  }
}

// ── 2. extraction ──
const siteFilesExist = existsSync(`docs/research/${host}/fonts.json`);
const extract = ["scripts/extract/page.mjs", url];
if (mode === "component") extract.push("--selector", selector, "--name", name);
if (siteFilesExist) extract.push("--no-site-files");
if (typeof args.hide === "string") extract.push("--hide", args.hide);
if (args["accept-cookies"]) extract.push("--accept-cookies");
run("node", extract);

// ── 3. spec scaffolds ──
if (!args["no-scaffold"]) {
  const scaffold = ["scripts/spec-scaffold.mjs", "--route", route, "--host", host];
  if (mode === "component") scaffold.push("--section", name);
  else scaffold.push("--all");
  run("node", scaffold);
}

// ── 4. next steps ──
const slug = route === "/" ? "home" : route.replace(/^\/|\/$/g, "").replace(/\//g, "-");
console.log(`
✓ Measured ${mode === "component" ? `component "${name}"` : `page ${route}`} of ${host}
  extraction   docs/research/${host}/
  screenshots  docs/design-references/${host}/
  specs        docs/research/components/${slug}/
${siteFilesExist ? "" : "  first run for this host: build the foundation (fonts, tokens, icons) before any section\n"}
Next, in Claude Code:
  /clone ${url}${mode === "component" ? ` "${selector}" ${toPascal(name)}` : ""}
It picks up from here: fills the specs, builds, then runs the QA gate until it passes.`);

function run(cmd, argv) {
  const r = spawnSync(cmd, argv, { stdio: "inherit", env: { ...process.env, MSYS_NO_PATHCONV: "1" } });
  if (r.status !== 0) {
    console.error(`\n✗ failed: ${cmd} ${argv.join(" ")}`);
    process.exit(r.status ?? 1);
  }
}

function toPascal(s) {
  return s.replace(/(^|-)([a-z0-9])/g, (_, __, c) => c.toUpperCase());
}
