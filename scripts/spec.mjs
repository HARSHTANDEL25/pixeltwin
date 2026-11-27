#!/usr/bin/env node
// SPEC GENERATION: one command, by component name. Run after `scripts/discover.mjs`.
//
//   node scripts/spec.mjs <ComponentName>        e.g. CardPair, SiteHeader
//   node scripts/spec.mjs all                    every component, globals first
//   node scripts/spec.mjs list                   names from the inventory
//     [--force]        re-scaffold even if the spec exists (filled AGENT blocks are lost)
//     [--fresh]        re-capture states and screenshots that already exist
//     [--no-states]    skip automatic hover/click state capture
//     [--hide "sel,sel"] [--accept-cookies]
//
// For each component it does everything that can be measured, so the spec is complete apart
// from the judgment blocks (<!-- AGENT: fill -->) that /spec fills:
//   1. extract every instance on the representative page (page.mjs, one load per viewport):
//      computed-style walk, responsive signatures, assets, screenshots at phone/iPad/PC
//   2. find interactive targets inside the section (elements with :hover rules, tabs,
//      carousel dots/arrows, disclosure buttons) and capture each state (section.mjs --state)
//   3. probe exact computed values at all 3 viewports (probe.mjs) → embedded in the spec
//   4. screenshot every captured state and every carousel slide (state-shots.mjs)
//   5. scaffold the spec (spec-scaffold.mjs), set `instances:`, then embed the
//      Visual Reference block: screenshots, states, slides, asset gallery (spec-visuals.mjs)
//   6. measure accessibility on the reference (extract/a11y.mjs --write-specs)
//
// Output: docs/research/components/<route-slug>/<kebab-name>.spec.md
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { hostOf, parseArgs, openPage, closeBrowser, gotoAndSettle, VIEWPORTS } from "./lib.mjs";
import { loadManifest, saveManifest } from "./manifest-lib.mjs";
import { writeVisualReference, browserSizeOf } from "./spec-visuals.mjs";

const args = parseArgs(process.argv.slice(2));
const target = args._[0];
const m = loadManifest();
if (!m?.site) fail("No manifest. Run discovery first: node scripts/discover.mjs <url>");
const host = hostOf(m.site);
const discPath = `docs/research/${host}/discovery.json`;
if (!existsSync(discPath)) fail(`No ${discPath}. Run discovery first: node scripts/discover.mjs ${m.site}`);
const disc = JSON.parse(readFileSync(discPath, "utf8"));

if (!target || target === "list") {
  console.log(`${disc.components.length} component(s) on ${host}:`);
  for (const c of disc.components) console.log(`  ${c.kind === "global" ? "◆" : "•"} ${c.name.padEnd(28)} ×${c.instanceCount}  ${c.pages.join(", ")}`);
  if (!target) console.log('\nUsage: node scripts/spec.mjs <ComponentName> | all');
  process.exit(0);
}

const queue =
  target === "all"
    ? [...disc.components.filter((c) => c.kind === "global"), ...disc.components.filter((c) => c.kind !== "global")]
    : [findComponent(target)];

const capture = [];
if (typeof args.hide === "string") capture.push("--hide", args.hide);
if (args["accept-cookies"]) capture.push("--accept-cookies");

const report = [];
for (const comp of queue) {
  console.error(`\n━━ ${comp.name} ━━`);
  try {
    report.push(await specOne(comp));
  } catch (e) {
    report.push({ name: comp.name, error: e.message });
    console.error(`✗ ${comp.name}: ${e.message}`);
  }
}
await closeBrowser();

console.log("\nSpec generation:");
for (const r of report) {
  if (r.error) console.log(`  ✗ ${r.name}: ${r.error}`);
  else console.log(`  ✓ ${r.name.padEnd(26)} ${r.spec}  · ${r.states} state(s) · ${r.agentBlocks} AGENT block(s) to fill${r.missing ? ` · ${r.missing} missing image(s)` : ""}`);
}
console.log("\nNext: fill the <!-- AGENT: fill --> blocks (/spec does this), then node scripts/lint-spec.mjs <spec>");
process.exit(report.some((r) => r.error) ? 1 : 0);

// ─────────────────────────────────────────────────────────────────────────────

async function specOne(comp) {
  const rep = comp.instances[0];
  const page = m.pages.find((p) => p.route === rep.route);
  if (!page) throw new Error(`route ${rep.route} not in manifest (re-run discovery)`);
  // every manifest section of this component, on any page
  const allSecs = m.pages.flatMap((p) => p.sections.filter((s) => s.component === comp.name).map((s) => ({ ...s, route: p.route, url: p.url })));
  const repSec = allSecs.find((s) => s.route === rep.route && s.selector === rep.selector) || allSecs[0];
  if (!repSec) throw new Error("no manifest section for this component (re-run discovery)");
  const samePage = allSecs.filter((s) => s.route === repSec.route);
  const slug = repSec.route === "/" ? "home" : repSec.route.replace(/^\/|\/$/g, "").replace(/\//g, "-");
  const specPath = `docs/research/components/${slug}/${repSec.name}.spec.md`;

  // 1. extract (all instances on the representative page in one pass)
  const siteFiles = existsSync(`docs/research/${host}/fonts.json`);
  const extract = ["scripts/extract/page.mjs", repSec.url];
  for (const s of samePage) extract.push("--selector", s.selector, "--name", s.name);
  if (siteFiles) extract.push("--no-site-files");
  run(extract.concat(capture), "extract");

  // 2. states
  let states = 0;
  if (!args["no-states"]) {
    const targets = await interactiveTargets(repSec.url, repSec.selector);
    for (const t of targets) {
      const name = `${repSec.name}-${t.state}`;
      if (!args.fresh && existsSync(`docs/research/${host}/sections/${name}.json`)) {
        states++;
        continue;
      }
      const ok = run(["scripts/extract/section.mjs", repSec.url, "--selector", repSec.selector, "--name", name, "--state", t.trigger, ...capture], `state ${t.state}`, { soft: true });
      if (ok) states++;
    }
  }

  // 3. probe
  const sel = repSec.selector;
  const probe = spawnSync(
    "node",
    ["scripts/extract/probe.mjs", repSec.url, "--selector", sel, "--selector", `${sel} h1, ${sel} h2, ${sel} h3`, "--selector", `${sel} p`, "--selector", `${sel} a, ${sel} button`, ...capture],
    { encoding: "utf8", env: { ...process.env, MSYS_NO_PATHCONV: "1" }, maxBuffer: 32 * 1024 * 1024 },
  );
  const probeMd = probe.status === 0 ? probe.stdout.trim() : "";
  if (probeMd) {
    mkdirSync(`docs/research/${host}/probes`, { recursive: true });
    writeFileSync(`docs/research/${host}/probes/${repSec.name}.md`, probeMd + "\n");
  }

  // 4. state + slide screenshots
  run(["scripts/extract/state-shots.mjs", "--route", repSec.route, "--only", samePage.map((s) => s.name).join(","), ...(args.fresh ? [] : []), ...capture], "state/slide screenshots", { soft: true });

  // 5. scaffold + instances + probe + visuals
  if (!existsSync(specPath) || args.force) {
    run(["scripts/spec-scaffold.mjs", "--route", repSec.route, "--section", repSec.name, "--host", host], "scaffold");
  } else {
    console.error(`  · ${specPath} exists: kept (use --force to re-scaffold). Refreshing probe + visuals only.`);
  }
  let spec = readFileSync(specPath, "utf8").replace(/\r\n/g, "\n");
  spec = setFrontmatter(spec, "component", comp.name);
  spec = setFrontmatter(spec, "target", `src/components/sections/${comp.name}.tsx`);
  if (allSecs.length > 1) spec = setFrontmatter(spec, "instances", samePage.map((s) => s.name).join(", "));
  spec = injectProbe(spec, probeMd);
  spec = injectInstances(spec, comp, allSecs);
  writeFileSync(specPath, spec);
  const vis = await writeVisualReference(specPath, { sizeOf: browserSizeOf });
  // 6. measured accessibility facts → ## Accessibility
  run(["scripts/extract/a11y.mjs", "--route", repSec.route, "--only", samePage.map((s) => s.name).join(","), "--write-specs", ...capture], "accessibility facts", { soft: true });

  // manifest bookkeeping
  for (const p of m.pages) for (const s of p.sections) if (s.component === comp.name) s.spec = specPath;
  saveManifest(m);

  const agentBlocks = (readFileSync(specPath, "utf8").match(/<!-- AGENT: fill/g) || []).length;
  return { name: comp.name, spec: specPath, states, agentBlocks, missing: vis.missing.length };
}

// Interactive targets inside the section, as section.mjs --state triggers.
async function interactiveTargets(url, sectionSel) {
  const { page, close } = await openPage(VIEWPORTS.pc);
  try {
    await gotoAndSettle(page, url);
    return await page.evaluate((secSel) => {
      const root = document.querySelector(secSel);
      if (!root) return [];
      const path = (el) => {
        const parts = [];
        for (let cur = el; cur && cur !== root; cur = cur.parentElement) {
          parts.unshift(`:nth-child(${[...cur.parentElement.children].indexOf(cur) + 1})`);
        }
        return `${secSel} > ${parts.join(" > ")}`;
      };
      const visible = (el) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return r.width > 2 && r.height > 2 && cs.visibility === "visible" && cs.display !== "none";
      };
      const out = [];
      const seen = new Set();
      const add = (state, kind, el) => {
        if (!el || !visible(el) || seen.has(el) || out.length >= 8) return;
        seen.add(el);
        out.push({ state, trigger: `${kind}:${path(el)}` });
      };
      // hover: elements matching a :hover rule (one element per rule, 4 rules max)
      const hoverBases = [];
      const scan = (rules) => {
        for (const r of rules) {
          if (r.cssRules && !r.selectorText) {
            try {
              scan(r.cssRules);
            } catch {
              /* unreadable */
            }
            continue;
          }
          const st = r.selectorText || "";
          if (!st.includes(":hover")) continue;
          for (const part of st.split(",")) {
            if (!part.includes(":hover")) continue;
            const base = part.split(":hover")[0].trim();
            if (base && !hoverBases.includes(base)) hoverBases.push(base);
          }
        }
      };
      for (const sh of document.styleSheets) {
        try {
          scan(sh.cssRules);
        } catch {
          /* cross-origin sheet */
        }
      }
      let h = 0;
      for (const base of hoverBases) {
        if (h >= 4) break;
        let el;
        try {
          el = [...root.querySelectorAll(base)].find(visible) || (root.matches(base) ? root : null);
        } catch {
          continue;
        }
        if (el && !seen.has(el)) add(`hover-${++h}`, "hover", el);
      }
      // click: tabs, carousel dot 2 / next arrow, disclosure buttons
      const tab = [...root.querySelectorAll('[role="tab"]')].find((t) => t.getAttribute("aria-selected") !== "true");
      add("tab-2", "click", tab);
      const dot = root.querySelector(".slick-dots li:nth-child(2) button, .slick-dots li:nth-child(2), .swiper-pagination-bullet:nth-child(2), .carousel-indicators li:nth-child(2), [role=tablist] [role=tab]:nth-child(2)");
      add("dot-2", "click", dot);
      add("next", "click", root.querySelector(".slick-next, .swiper-button-next, .carousel-control-next, [aria-label*=next i]"));
      add("expand", "click", root.querySelector('button[aria-expanded="false"], summary'));
      return out;
    }, sectionSel);
  } catch (e) {
    console.error(`  ! interactive target scan failed: ${e.message.split("\n")[0]}`);
    return [];
  } finally {
    await close();
  }
}

function setFrontmatter(spec, key, value) {
  const fm = spec.match(/^---\n([\s\S]*?)\n---\n/);
  if (!fm) return spec;
  const lines = fm[1].split("\n");
  const i = lines.findIndex((l) => l.startsWith(`${key}:`));
  if (i !== -1) {
    if (lines[i].includes("<!-- AGENT")) return spec;
    lines[i] = `${key}: ${value}`;
  } else {
    const at = lines.findIndex((l) => l.startsWith("screenshot:"));
    lines.splice(at === -1 ? lines.length : at, 0, `${key}: ${value}`);
  }
  return spec.replace(fm[0], `---\n${lines.join("\n")}\n---\n`);
}

function injectProbe(spec, probeMd) {
  if (!probeMd) return spec;
  const block = `<!-- probe:start (generated by spec.mjs from probe.mjs) -->\n### Probe: exact computed values at 390 / 768 / 1440\n\n${probeMd}\n<!-- probe:end -->`;
  if (spec.includes("<!-- probe:start")) return spec.replace(/<!-- probe:start[\s\S]*?<!-- probe:end -->/, block);
  const at = spec.indexOf("\n## Responsive Behavior");
  if (at === -1) return spec;
  const end = spec.indexOf("\n## ", at + 5);
  return end === -1 ? spec + "\n" + block + "\n" : spec.slice(0, end) + "\n\n" + block + "\n" + spec.slice(end);
}

function injectInstances(spec, comp, secs) {
  if (secs.length < 2) return spec;
  const rows = secs.map((s) => `| ${s.name} | ${s.route} | \`${s.selector.replace(/\|/g, "\\|")}\` | ${s.route === secs[0].route ? "extracted" : "screenshot in DISCOVERY.md"} |`);
  const block = `<!-- instances:start (generated by spec.mjs) -->\n## Instances\n${comp.name} appears ${secs.length}× (one component, data per instance). Diff the instances' walks for variant enums.\n\n| section | page | selector | data |\n|---|---|---|---|\n${rows.join("\n")}\n<!-- instances:end -->`;
  if (spec.includes("<!-- instances:start")) return spec.replace(/<!-- instances:start[\s\S]*?<!-- instances:end -->/, block);
  const at = spec.indexOf("\n## Notes");
  return at === -1 ? spec.trimEnd() + "\n\n" + block + "\n" : spec.slice(0, at) + "\n\n" + block + "\n" + spec.slice(at);
}

function findComponent(name) {
  const n = name.toLowerCase();
  const c = disc.components.find((c) => c.name.toLowerCase() === n || c.kebab === n);
  if (!c) fail(`No component "${name}". Known: ${disc.components.map((c) => c.name).join(", ")}`);
  return c;
}

function run(argv, label, { soft = false } = {}) {
  console.error(`  → ${label}`);
  const r = spawnSync("node", argv, { stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, MSYS_NO_PATHCONV: "1" } });
  if (r.status !== 0) {
    if (soft) {
      console.error(`  ! ${label} failed (continuing)`);
      return false;
    }
    throw new Error(`${label} failed: node ${argv.join(" ")}`);
  }
  return true;
}

function fail(msg) {
  console.error(msg);
  process.exit(1);
}
