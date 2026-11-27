#!/usr/bin/env node
// Generates docs/assets/process-flow.svg: the animated "full page / one component" diagram embedded in README.md.
// Pure SVG + SMIL (animateMotion / animate), so it animates inside GitHub's <img> rendering,
// and a prefers-color-scheme block inside the SVG follows GitHub's light/dark theme.
// Run: node scripts/docs/make-flow-svg.mjs
import { mkdirSync, writeFileSync } from "node:fs";

const W = 1000;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

function lane({ y, steps, dur, accent, label, sub, loops = [] }) {
  const n = steps.length;
  const gap = 18;
  const bw = (W - 40 - gap * (n - 1)) / n;
  const bh = 74;
  const xs = steps.map((_, i) => 20 + i * (bw + gap));
  const cy = y + bh / 2;
  const cx = (i) => xs[i] + bw / 2;
  let out = "";
  out += `<text class="lane" x="20" y="${y - 60}">${esc(label)}</text><text class="lanesub" x="20" y="${y - 42}">${esc(sub)}</text>`;
  // rail behind the boxes
  out += `<line class="rail" x1="${cx(0)}" y1="${cy}" x2="${cx(n - 1)}" y2="${cy}"/>`;
  // loops (drawn under boxes)
  for (const lp of loops) {
    const a = cx(lp.from), b = cx(lp.to);
    const above = lp.side === "above";
    const yy = above ? y - 2 : y + bh + 2;
    const peak = above ? y - 26 : y + bh + 34;
    const d = `M ${a} ${yy} C ${a} ${peak}, ${b} ${peak}, ${b} ${yy}`;
    out += `<path class="loop" d="${d}" marker-end="url(#arrow-warn)"/>`;
    out += `<text class="looplabel" x="${(a + b) / 2}" y="${above ? peak - 4 : peak + 14}" text-anchor="middle">${esc(lp.label)}</text>`;
    out += `<circle r="3.5" class="loopdot"><animateMotion dur="2.4s" repeatCount="indefinite" path="${d}"/></circle>`;
  }
  // travelling token
  const path = `M ${cx(0)} ${cy} L ${cx(n - 1)} ${cy}`;
  out += `<circle r="7" style="fill:${accent}" class="token"><animateMotion dur="${dur}s" repeatCount="indefinite" path="${path}"/></circle>`;
  out += `<circle r="12" style="fill:${accent}" opacity=".18"><animateMotion dur="${dur}s" repeatCount="indefinite" path="${path}"/></circle>`;
  // boxes + highlight overlays
  steps.forEach((s, i) => {
    const t = n === 1 ? 0 : i / (n - 1);
    const w0 = Math.max(0, t - 0.07), w1 = Math.min(1, t + 0.07);
    const kt = [0, w0, t, w1, 1].map((v) => +v.toFixed(4));
    // keyTimes must strictly ascend apart from the ends; collapse duplicates
    const pairs = kt.map((k, j) => [k, j === 2 ? 1 : 0]).filter((p, j, arr) => j === 0 || p[0] > arr[j - 1][0] || j === arr.length - 1);
    const keyTimes = pairs.map((p) => p[0]);
    if (keyTimes[keyTimes.length - 1] !== 1) keyTimes.push(1), pairs.push([1, 0]);
    if (keyTimes[0] !== 0) keyTimes.unshift(0), pairs.unshift([0, 0]);
    const vals = pairs.map((p) => p[1]);
    out += `<g>`;
    out += `<rect class="box${s.gate ? " gate" : ""}" x="${xs[i]}" y="${y}" width="${bw}" height="${bh}" rx="10"/>`;
    out += `<rect class="glow" style="fill:${accent}" x="${xs[i]}" y="${y}" width="${bw}" height="${bh}" rx="10" opacity="0"><animate attributeName="opacity" dur="${dur}s" repeatCount="indefinite" values="${vals.map((v) => v * 0.22).join(";")}" keyTimes="${keyTimes.join(";")}"/></rect>`;
    out += `<rect class="edge" style="stroke:${accent}" x="${xs[i]}" y="${y}" width="${bw}" height="${bh}" rx="10" opacity="0"><animate attributeName="opacity" dur="${dur}s" repeatCount="indefinite" values="${vals.join(";")}" keyTimes="${keyTimes.join(";")}"/></rect>`;
    out += `<text class="num" x="${xs[i] + 10}" y="${y + 18}">${i + 1}</text>`;
    out += `<text class="title" x="${cx(i)}" y="${y + 33}" text-anchor="middle">${esc(s.title)}</text>`;
    s.lines.forEach((l, k) => (out += `<text class="small" x="${cx(i)}" y="${y + 50 + k * 13}" text-anchor="middle">${esc(l)}</text>`));
    out += `</g>`;
  });
  return out;
}

const build = lane({
  y: 160,
  dur: 14,
  accent: "#2f7d6d",
  label: "1 · Full page",
  sub: "/clone <url>",
  steps: [
    { title: "Crawl", lines: ["pages · sitemap", "pick templates"] },
    { title: "Recon", lines: ["sections detected", "390 · 768 · 1440"] },
    { title: "Foundation", lines: ["fonts · tokens", "icons · header/footer"] },
    { title: "Spec × N", lines: ["one per section", "lint-gated"] },
    { title: "Build × N", lines: ["section-builder", "agents in parallel"] },
    { title: "QA gate", lines: ["every section", "every viewport"], gate: true },
    { title: "Report", lines: ["scores · residuals", "knowledge"] },
  ],
  loops: [
    { from: 5, to: 4, side: "below", label: "fails gate → fidelity-fixer (max 3)" },
  ],
});

const content = lane({
  y: 440,
  dur: 11,
  accent: "#3a64c8",
  label: "2 · One component",
  sub: "/clone <url> \"<css-selector>\" ComponentName",
  steps: [
    { title: "Measure", lines: ["Playwright at", "390 · 768 · 1440"] },
    { title: "Spec", lines: ["styles + states", "+ props table"] },
    { title: "Lint", lines: ["lint-spec.mjs", "no gaps, ≤150 lines"] },
    { title: "Build", lines: ["section-builder", "props-only + data"] },
    { title: "Register", lines: ["types · registry", "pages.ts"] },
    { title: "QA gate", lines: ["pixels ≥99.5% · text", "fonts · interactions"], gate: true },
  ],
  loops: [
    { from: 2, to: 1, side: "above", label: "fails lint → re-spec" },
    { from: 5, to: 3, side: "below", label: "fails gate → fidelity-fixer (max 3)" },
  ],
});

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} 600" width="${W}" height="600" role="img" aria-labelledby="t d" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif">
<title id="t">How site-cloner works: full page or one component</title>
<desc id="d">Animated flow. Lane 1, full page: crawl, recon, foundation, one spec per section, parallel builders, QA gate for every section with a fidelity-fixer loop, report. Lane 2, one component: measure, spec, lint, build, register, QA gate, with loops back when lint or the gate fails.</desc>
<style>
  :root { --bg:#ffffff; --panel:#f6f8fa; --line:#d0d7de; --fg:#1f2328; --muted:#59636e; --warn:#b35900; }
  @media (prefers-color-scheme: dark) { :root { --bg:#0d1117; --panel:#161b22; --line:#30363d; --fg:#e6edf3; --muted:#9198a1; --warn:#e3974a; } }
  .bg { fill: var(--bg); }
  .box { fill: var(--panel); stroke: var(--line); stroke-width: 1.2; }
  .box.gate { stroke-width: 2; stroke-dasharray: 5 3; }
  .edge { fill: none; stroke-width: 2.5; }
  .rail { stroke: var(--line); stroke-width: 2; }
  .title { fill: var(--fg); font-size: 14.5px; font-weight: 650; }
  .small { fill: var(--muted); font-size: 11px; }
  .num { fill: var(--muted); font-size: 10.5px; font-family: ui-monospace, SFMono-Regular, Consolas, monospace; }
  .lane { fill: var(--fg); font-size: 17px; font-weight: 700; }
  .lanesub { fill: var(--muted); font-size: 12px; font-family: ui-monospace, SFMono-Regular, Consolas, monospace; }
  .head { fill: var(--fg); font-size: 22px; font-weight: 750; }
  .headsub { fill: var(--muted); font-size: 13px; }
  .loop { fill: none; stroke: var(--warn); stroke-width: 1.6; stroke-dasharray: 4 4; }
  .looplabel { fill: var(--warn); font-size: 11px; font-weight: 600; }
  .loopdot { fill: var(--warn); }
  .arrowhead { fill: var(--warn); }
  .divider { stroke: var(--line); stroke-width: 1; stroke-dasharray: 2 4; }
</style>
<defs><marker id="arrow-warn" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="arrowhead" d="M0,0 L10,5 L0,10 z"/></marker></defs>
<rect class="bg" x="0" y="0" width="${W}" height="600" rx="14"/>
<text class="head" x="20" y="36">site-cloner: URL in, pixel-perfect Next.js out</text>
<text class="headsub" x="20" y="56">Scripts measure · agents build from a written spec · a scored gate decides when it's done · content stays out of components</text>
${build}
<line class="divider" x1="20" y1="352" x2="${W - 20}" y2="352"/>
${content}
<text class="headsub" x="20" y="578">Done = measured: ≥99.5% pixel match (bands ≥98%, height ±1px), identical text and fonts, every control live, at 390 · 768 · 1440.</text>
</svg>
`;

mkdirSync("docs/assets", { recursive: true });
writeFileSync("docs/assets/process-flow.svg", svg);
console.log(`docs/assets/process-flow.svg written (${(svg.length / 1024).toFixed(1)} KiB)`);
