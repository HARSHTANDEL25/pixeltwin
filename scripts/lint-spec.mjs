#!/usr/bin/env node
// Spec linter — the mechanical gate before any builder agent is dispatched.
// A spec that fails here means extraction is incomplete. No builder until it passes.
//
// Usage: node scripts/lint-spec.mjs <spec.md> [more.spec.md ...]
//        node scripts/lint-spec.mjs docs/research/components   (lints every *.spec.md inside)
// Exit 1 if any spec fails.
//
// Tiers: a spec may declare `tier: light` in its frontmatter (spec-scaffold
// sets it mechanically). The full template is overkill for a static CTA — both
// agents in the head-to-head benchmark said so — so a section whose walk shows
// ≤ LIGHT_TIER_MAX_NODES (15) nodes AND has zero captured states may ship the
// lighter schema: same headings, but States & Behaviors / Per-State Content
// may be a single "N/A — static" line and the minimum-length warning is
// waived. 15 nodes ≈ heading + paragraph + a couple of CTAs — anything with a
// grid, tabs, or captured states is past it. The linter cross-checks the walk
// JSON when it can find it, so the tier can't be claimed to dodge rigor.
import { readFileSync, statSync, readdirSync, existsSync } from "node:fs";
import { join, basename, dirname, relative, isAbsolute, sep } from "node:path";
import { selfReport, findPage, findSection, advanceStage } from "./manifest-lib.mjs";
import { walkNodes } from "./extract/walk-format.mjs";

const LIGHT_TIER_MAX_NODES = 15;

// Ground-truth check for `tier: light`: locate the section's walk JSON under
// any research host dir and verify the claim. Returns null when unverifiable.
function lightTierViolation(name) {
  const root = "docs/research";
  if (!existsSync(root)) return null;
  for (const host of readdirSync(root)) {
    const walkPath = join(root, host, "sections", `${name}.json`);
    if (!existsSync(walkPath)) continue;
    try {
      const doc = JSON.parse(readFileSync(walkPath, "utf8"));
      if (doc.tree) {
        const n = [...walkNodes(doc.tree)].length;
        if (n > LIGHT_TIER_MAX_NODES) return `walk has ${n} nodes (max ${LIGHT_TIER_MAX_NODES} for light tier)`;
      }
      for (const f of readdirSync(join(root, host, "sections"))) {
        if (f.startsWith(`${name}-`) && f.endsWith(".json")) {
          const cap = JSON.parse(readFileSync(join(root, host, "sections", f), "utf8"));
          if (cap.trigger) return `captured state exists (${f}) — light tier is for stateless sections`;
        }
      }
      return null;
    } catch {
      return null;
    }
  }
  return null;
}

// pixeltwin: every section declares its `section_type` (the union discriminator) or "none".
const REQUIRED_FRONTMATTER = ["component", "target", "section_type", "page", "screenshot", "interaction_model", "states", "assets", "responsive"];
const INTERACTION_MODELS = ["static", "click-driven", "scroll-driven", "hover-driven", "time-driven", "mixed"];
const REQUIRED_HEADINGS = [
  "## Purpose",
  "## Computed Styles",
  "## States & Behaviors",
  "## Text Content",
  "## Responsive Behavior",
  "## Accessibility", // WCAG 2.2 AA: measured facts (a11y.mjs) + what the build must do + gaps
  "## Behaviour Rules",
  "## Edge Cases",
  "## Acceptance Criteria",
  "## Props", // pixeltwin: the props contract (what goes in src/data) is part of the spec
];
const MAX_BODY_LINES = 150; // complexity budget — bigger spec = split the section
const MIN_BODY_LINES = 25; // thinner than this = extraction was lazy

const inputs = process.argv.slice(2);
if (!inputs.length) {
  console.error("Usage: node scripts/lint-spec.mjs <spec.md|dir> ...");
  process.exit(1);
}

// Expand directories to *.spec.md files
const files = inputs.flatMap((p) => {
  if (statSync(p).isDirectory()) {
    const found = [];
    const walk = (dir) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, e.name);
        if (e.isDirectory()) walk(full);
        else if (e.name.endsWith(".spec.md")) found.push(full);
      }
    };
    walk(p);
    return found;
  }
  return [p];
});

if (!files.length) {
  console.error("No .spec.md files found.");
  process.exit(1);
}

let failed = 0;
for (const file of files) {
  const raw = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const errors = [];
  const warnings = [];

  // --- frontmatter ---
  const fm = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!fm) {
    errors.push("Missing YAML frontmatter (--- ... ---) at top of file");
  } else {
    const meta = {};
    for (const line of fm[1].split("\n")) {
      const m = line.match(/^([a-zA-Z_]+):\s*(.*)$/);
      if (m) meta[m[1]] = m[2].replace(/^["']|["']$/g, "").trim();
    }
    for (const key of REQUIRED_FRONTMATTER) {
      if (!meta[key]) errors.push(`Frontmatter missing or empty: "${key}"`);
    }
    const light = meta.tier === "light";
    if (meta.tier && !light) {
      errors.push(`tier must be "light" or omitted (got "${meta.tier}")`);
    }
    if (light) {
      const violation = lightTierViolation(basename(file).replace(/\.spec\.md$/, ""));
      if (violation) errors.push(`tier: light rejected — ${violation}. Use the full schema.`);
    }
    if (meta.interaction_model && !INTERACTION_MODELS.includes(meta.interaction_model)) {
      errors.push(`interaction_model must be one of: ${INTERACTION_MODELS.join(", ")} (got "${meta.interaction_model}")`);
    }
    if (/<!-- AGENT: fill/.test(raw)) {
      errors.push("Unfilled <!-- AGENT: fill --> block(s) remain — complete every judgment section before dispatch");
    }
    if (meta.section_type && meta.section_type !== "none" && !/^[a-z][a-zA-Z0-9]*$/.test(meta.section_type)) {
      errors.push(`section_type must be a camelCase id (e.g. "sectionHero") or "none" (got "${meta.section_type}")`);
    }
    if (meta.target && !meta.target.startsWith("src/")) {
      errors.push(`target should be a path under src/ (got "${meta.target}")`);
    }
    if (meta.screenshot && !existsSync(meta.screenshot)) {
      errors.push(`screenshot file does not exist: ${meta.screenshot}`);
    }
    if (meta.responsive) {
      for (const vp of ["phone", "ipad", "pc"]) {
        if (!meta.responsive.includes(vp)) errors.push(`responsive must cover all three viewports — missing "${vp}"`);
      }
    }

    // --- body ---
    const body = fm[2];
    for (const h of REQUIRED_HEADINGS) {
      if (!body.includes(h)) errors.push(`Missing required heading: "${h}"`);
      else {
        // heading exists but is its section empty?
        const idx = body.indexOf(h);
        const next = body.indexOf("\n## ", idx + h.length);
        const content = body.slice(idx + h.length, next === -1 ? undefined : next).trim();
        if (content.length < 10) errors.push(`Section "${h}" is empty — fill it or write "N/A" with a reason`);
      }
    }
    // Fenced code blocks (the generated Source Markup on utility-CSS sites) are
    // machine-quoted, not hand-written — they don't count against the
    // complexity budget, which exists to bound what a BUILDER has to reason
    // through, and markup is what the builder translates, not extra reasoning.
    // Generated blocks (Visual Reference images, probe tables, instance lists) don't count either:
    // they're measured data the builder looks up, not reasoning it has to hold.
    // The functional sections (rules, edge cases, acceptance criteria, open questions) are the
    // contract QA tests against, not build reasoning, so they're outside the budget too.
    const UNBUDGETED = /^## (Visual Reference|Behaviour Rules|Edge Cases|Acceptance Criteria|Open Questions)\b/;
    let inFence = false;
    let inGenerated = false;
    let inVisual = false;
    let bodyLines = 0;
    for (const line of body.split("\n")) {
      if (/^## /.test(line)) inVisual = UNBUDGETED.test(line);
      if (/<!-- (probe|instances|a11y):start/.test(line)) inGenerated = true;
      if (/<!-- (probe|instances|a11y):end/.test(line) || /(probe|instances|a11y):end -->/.test(line)) {
        inGenerated = false;
        continue;
      }
      if (/^```/.test(line.trim())) {
        inFence = !inFence;
        continue;
      }
      if (!inFence && !inGenerated && !inVisual) bodyLines++;
    }

    // Acceptance criteria must be executable Gherkin, not prose.
    const aIdx = body.indexOf("## Acceptance Criteria");
    if (aIdx !== -1) {
      const aEnd = body.indexOf("\n## ", aIdx + 5);
      const aBody = body.slice(aIdx, aEnd === -1 ? undefined : aEnd);
      if (!/```gherkin/.test(aBody) || !/\bGiven\b/.test(aBody) || !/\bWhen\b/.test(aBody) || !/\bThen\b/.test(aBody)) {
        errors.push("Acceptance Criteria must be Gherkin in a ```gherkin fence with Given / When / Then");
      }
    }
    // Accessibility must carry the measured facts, not only prose.
    if (body.includes("## Accessibility") && !body.includes("<!-- a11y:start")) {
      errors.push(`Accessibility has no measured facts. Run: node scripts/extract/a11y.mjs --write-specs`);
    }

    // Visual Reference: the spec must SHOW the component, so it alone is enough to build from.
    const vIdx = body.indexOf("## Visual Reference");
    if (vIdx === -1) {
      errors.push(`Missing "## Visual Reference" (embedded screenshots). Run: node scripts/spec-visuals.mjs ${file}`);
    } else {
      const vEnd = body.indexOf("\n## ", vIdx + 5);
      const vBody = body.slice(vIdx, vEnd === -1 ? undefined : vEnd);
      const links = [...vBody.matchAll(/\]\(([^)\s]+\.(?:png|jpe?g|webp|svg|gif|avif))\)|src="([^"]+)"/g)].map((m) => m[1] || m[2]);
      const dead = links.filter((l) => !existsSync(join(dirname(file), l)));
      if (dead.length) errors.push(`Visual Reference links ${dead.length} missing file(s), e.g. ${dead[0]}. Re-capture, then re-run spec-visuals.mjs`);
      // `viewports: pc` in frontmatter limits this to the widths where the part exists
      const shownVps = meta.viewports ? meta.viewports.split(",").map((s) => s.trim()) : ["phone", "ipad", "pc"];
      for (const vp of shownVps) {
        if (!links.some((l) => new RegExp(`-${vp}\\.png$`).test(l))) errors.push(`Visual Reference has no full-res ${vp} screenshot (…-${vp}.png)`);
      }
    }
    if (bodyLines > MAX_BODY_LINES) {
      errors.push(`Spec body is ${bodyLines} lines outside code fences (max ${MAX_BODY_LINES}). Complexity budget exceeded — SPLIT this section into smaller components.`);
    }
    if (bodyLines < MIN_BODY_LINES && !light) {
      warnings.push(`Spec body is only ${bodyLines} lines — is extraction really complete?`);
    }
    if (!/getComputedStyle|px|rem|rgb|oklch/.test(body)) {
      errors.push("No concrete CSS values found in body — computed styles must be extracted, not described");
    }

    // The Responsive section must carry MEASURED NUMBERS for all three viewports,
    // not prose. Real-site testing showed that specs saying "iPad: same layout"
    // make builders guess intermediate values, and every guess costs QA points on
    // sites whose spacing scales with root font-size.
    const rIdx = body.indexOf("## Responsive Behavior");
    if (rIdx !== -1) {
      const rEnd = body.indexOf("\n## ", rIdx + 1);
      const rBody = body.slice(rIdx, rEnd === -1 ? undefined : rEnd);
      const perViewport = { phone: /phone|390/i, ipad: /ipad|tablet|768/i, pc: /pc|desktop|1440/i };
      for (const [vp, re] of Object.entries(perViewport)) {
        const line = rBody.split("\n").find((l) => re.test(l));
        if (!line) {
          errors.push(`Responsive Behavior has no line for "${vp}" — all three viewports must be documented`);
          continue;
        }
        // Strip the viewport width itself, then demand at least two real measurements
        const measurements = line.replace(/\b(390|768|1440)\b/g, "").match(/\d+(\.\d+)?\s*(px|rem|%|col)/gi) || [];
        if (measurements.length < 2) {
          errors.push(
            `Responsive Behavior "${vp}" needs at least 2 measured values with units (e.g. "h2 28px, padding 48px, 2 cols") — got ${measurements.length}. Copy real numbers from responsive.json instead of describing the layout.`
          );
        }
        if (/\b(same|unchanged|identical|as above|no change)\b/i.test(line) && measurements.length < 3) {
          errors.push(
            `Responsive Behavior "${vp}" says "same/unchanged" — spell out the actual values. Sites that scale with root font-size change every number between breakpoints even when the layout looks identical.`
          );
        }
      }
    }
  }

  if (errors.length) {
    failed++;
    console.log(`✗ ${file}`);
    errors.forEach((e) => console.log(`    ERROR: ${e}`));
  } else {
    console.log(`✓ ${file}`);
    markSpecd(file);
  }
  warnings.forEach((w) => console.log(`    warn: ${w}`));
}

// A passing lint IS the "specd" stage transition — report it to the manifest
// instead of relying on a separate agent command. Spec paths follow
// components/<route-slug>/<name>.spec.md; when the slug doesn't invert to a
// route cleanly (nested routes), fall back to the unique section name.
function markSpecd(file) {
  const name = basename(file).replace(/\.spec\.md$/, "");
  const slug = basename(dirname(file));
  const specPath = (isAbsolute(file) ? relative(process.cwd(), file) : file).split(sep).join("/"); // forward slashes on Windows too
  const reported = selfReport((m) => {
    let page = findPage(m, slug === "home" ? "/" : `/${slug}`);
    let sec = findSection(page, name);
    if (!sec) {
      const hits = m.pages.flatMap((p) => p.sections.filter((s) => s.name === name).map((s) => [p, s]));
      if (hits.length === 1) [page, sec] = hits[0];
    }
    if (!sec) return false;
    const advanced = advanceStage(sec, "specd");
    const pathChanged = sec.spec !== specPath;
    sec.spec = specPath;
    return advanced || pathChanged;
  });
  if (reported) console.log(`    manifest: ${name} → specd`);
}

console.log(`\n${files.length - failed}/${files.length} specs pass`);
process.exit(failed ? 1 : 0);
