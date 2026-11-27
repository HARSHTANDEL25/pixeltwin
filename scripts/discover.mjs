#!/usr/bin/env node
// DISCOVERY: find every page of a site, every section on each page, and group identical sections
// across pages into a COMPONENT INVENTORY. That inventory is what `scripts/spec.mjs <Name>` and
// `/spec` work from.
//
// Usage:
//   node scripts/discover.mjs <url> [--max 25] [--pages "/,/about,/contact"] [--recrawl]
//     [--concurrency 3] [--hide "sel,sel"] [--accept-cookies]
//
// Steps:
//   1. pages: scripts/extract/crawl.mjs (sitemap + nav links), or --pages
//   2. per page at PC 1440: load, scroll, park carousels, detect sections, fingerprint each one,
//      screenshot it (docs/design-references/<host>/discovery/)
//   3. cluster sections into components: the same root classes, or the same structure
//   4. name the components (SiteHeader, SiteFooter, CardPair …), mark global chrome
//   5. write docs/research/<host>/discovery.json + DISCOVERY.md, and register every page and
//      section in docs/research/manifest.json (section.component = component name)
//
// Re-running replaces discovery.json / DISCOVERY.md. Manifest stages are kept: they only move forward.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  VIEWPORTS,
  openPage,
  closeBrowser,
  gotoAndSettle,
  autoScroll,
  hostOf,
  slugify,
  writeJson,
  parseArgs,
  applyCaptureArgs,
  writeReviewPng,
} from "./lib.mjs";
import { detectSections } from "./extract/collectors.mjs";
import { loadManifest, saveManifest, routeOfUrl } from "./manifest-lib.mjs";

const args = parseArgs(process.argv.slice(2));
applyCaptureArgs(args);
if (args.rename || args.merge) {
  editInventory();
  process.exit(0);
}
const startUrl = args._[0];
if (!startUrl || !/^https?:\/\//.test(startUrl)) {
  console.error('Usage: node scripts/discover.mjs <url> [--max 25] [--pages "/,/about"] [--recrawl] [--concurrency 3]');
  process.exit(1);
}
const host = hostOf(startUrl);
const origin = new URL(startUrl).origin;
const MAX = Number(args.max || 25);
const CONC = Math.max(1, Number(args.concurrency || 3));
const shotDir = `docs/design-references/${host}/discovery`;
mkdirSync(shotDir, { recursive: true });

// ── 0. one repo = one site ──
const existing = loadManifest();
if (existing?.site && hostOf(existing.site) !== host) {
  console.error(`This repo is already cloning ${existing.site}. Start a fresh copy of PixelTwin for ${host}.`);
  process.exit(1);
}

// ── 1. pages ──
let pages;
if (typeof args.pages === "string") {
  pages = args.pages.split(",").map((r) => r.trim()).filter(Boolean).map((r) => {
    const url = /^https?:/.test(r) ? r : origin + (r.startsWith("/") ? r : "/" + r);
    return { url, route: routeOfUrl(url) };
  });
} else {
  const sitemap = `docs/research/${host}/sitemap.json`;
  if (!existsSync(sitemap) || args.recrawl) {
    const r = spawnSync("node", ["scripts/extract/crawl.mjs", startUrl, "--max", String(MAX)], { stdio: "inherit", env: { ...process.env, MSYS_NO_PATHCONV: "1" } });
    if (r.status !== 0) process.exit(r.status ?? 1);
  }
  pages = JSON.parse(readFileSync(sitemap, "utf8")).pages.slice(0, MAX).map((p) => ({ url: p.url, route: p.route }));
}
console.error(`Discovering ${pages.length} page(s) of ${host} …`);

// ── 2. per page ──
const results = [];
const failures = [];
let next = 0;
await Promise.all(
  Array.from({ length: Math.min(CONC, pages.length) }, async () => {
    const { page, close } = await openPage(VIEWPORTS.pc);
    try {
      while (next < pages.length) {
        const p = pages[next++];
        try {
          results.push(await discoverPage(page, p));
          console.error(`  ✓ ${p.route}: ${results.at(-1).sections.length} section(s)`);
        } catch (e) {
          failures.push(`${p.route}: ${e.message.split("\n")[0]}`);
          console.error(`  ✗ ${p.route}: ${e.message.split("\n")[0]}`);
        }
      }
    } finally {
      await close();
    }
  }),
);
await closeBrowser();
results.sort((a, b) => pages.findIndex((p) => p.route === a.route) - pages.findIndex((p) => p.route === b.route));

// ── 3. cluster ──
const clusters = [];
for (const pg of results) {
  for (const s of pg.sections) {
    let c = clusters.find((c) => c.key === s.key);
    if (!c) c = clusters.find((c) => c.rootTag === s.rootTag && jaccard(c.classes, s.descClasses) >= 0.75 && s.descClasses.length >= 4);
    if (!c) {
      c = { key: s.key, rootTag: s.rootTag, classes: [...s.descClasses], instances: [] };
      clusters.push(c);
    }
    c.instances.push({ route: pg.route, url: pg.url, ...s });
  }
}

// ── 4. name + classify ──
// Site namespace prefix (ch-, iua-, c-): stripped from names when most block classes carry it.
const blocks = clusters.map((c) => c.instances[0].blockClass).filter(Boolean);
const nsCounts = {};
for (const b of blocks) {
  const m = b.match(/^([a-z]{1,4})[-_]/);
  if (m) nsCounts[m[1]] = (nsCounts[m[1]] || 0) + 1;
}
const namespaces = Object.entries(nsCounts).filter(([, n]) => n >= 3 || n >= Math.max(2, blocks.length * 0.25)).map(([p]) => p);
const stripNs = (s) => {
  for (const p of namespaces) if (String(s).startsWith(p + "-") || String(s).startsWith(p + "_")) return String(s).slice(p.length + 1);
  return s;
};
const used = new Set();
const pageCount = results.length;
const components = clusters.map((c) => {
  const first = c.instances[0];
  const pagesUsed = [...new Set(c.instances.map((i) => i.route))];
  const isHeader = first.isHeader || first.rootTag === "header" || first.inHeader;
  const isFooter = first.rootTag === "footer" || first.inFooter;
  const global = isHeader || isFooter || (pageCount >= 2 && pagesUsed.length >= Math.max(2, Math.ceil(pageCount * 0.8)));
  let name = isHeader ? "SiteHeader" : isFooter ? "SiteFooter" : pascal(stripNs(first.nameHint));
  if (!name) name = "Section";
  let unique = name;
  for (let k = 2; used.has(unique); k++) unique = `${name}${k}`;
  used.add(unique);
  return {
    name: unique,
    kebab: kebab(unique),
    kind: global ? "global" : "section",
    instanceCount: c.instances.length,
    pages: pagesUsed,
    hints: first.hints,
    instances: c.instances.map((i) => ({ route: i.route, url: i.url, selector: i.selector, heading: i.heading, height: i.height, screenshot: i.screenshot })),
  };
});

// ── 5. write ──
const discovery = {
  site: origin,
  generatedAt: new Date().toISOString(),
  pageCount,
  componentCount: components.length,
  sectionCount: results.reduce((n, p) => n + p.sections.length, 0),
  failures,
  components,
  pages: results.map((p) => ({
    route: p.route,
    url: p.url,
    title: p.title,
    sections: p.sections.map((s) => ({ component: components.find((c) => c.instances.some((i) => i.url === p.url && i.selector === s.selector)).name, selector: s.selector, heading: s.heading })),
  })),
};
writeJson(`docs/research/${host}/discovery.json`, discovery);
writeFileSync(`docs/research/${host}/DISCOVERY.md`, report(discovery));

// manifest: pages + sections (globals registered once, on the first page they appear on)
const m = existing || { site: origin, createdAt: new Date().toISOString(), pages: [] };
m.site ||= origin;
for (const pg of discovery.pages) {
  let mp = m.pages.find((p) => p.route === pg.route);
  if (!mp) {
    mp = { url: pg.url, route: pg.route, status: "pending", sections: [] };
    m.pages.push(mp);
  }
  const seen = {};
  for (const s of pg.sections) {
    const comp = components.find((c) => c.name === s.component);
    if (comp.kind === "global" && comp.instances[0].route !== pg.route) continue;
    seen[comp.kebab] = (seen[comp.kebab] || 0) + 1;
    const name = seen[comp.kebab] === 1 ? comp.kebab : `${comp.kebab}-${seen[comp.kebab]}`;
    let sec = mp.sections.find((x) => x.name === name);
    if (!sec) {
      sec = { name, selector: s.selector, stage: "discovered", spec: null, component: comp.name, scores: {} };
      mp.sections.push(sec);
    } else {
      sec.component = comp.name;
      sec.selector ||= s.selector;
    }
  }
}
saveManifest(m);

console.log(
  `\n✓ ${host}: ${pageCount} page(s) · ${discovery.sectionCount} section(s) · ${components.length} component(s) (${components.filter((c) => c.kind === "global").length} global)`,
);
console.log(`  docs/research/${host}/DISCOVERY.md · discovery.json · manifest updated`);
for (const c of components) console.log(`  ${c.kind === "global" ? "◆" : "•"} ${c.name.padEnd(28)} ×${c.instanceCount} on ${c.pages.length} page(s)`);
console.log(`\nNext: node scripts/spec.mjs <ComponentName>   (or "all"), or /spec <ComponentName> in Claude Code`);
if (failures.length) process.exitCode = 1;

// ─────────────────────────────────────────────────────────────────────────────

async function discoverPage(page, p) {
  await gotoAndSettle(page, p.url);
  await autoScroll(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page
    .evaluate(() => {
      const $ = window.jQuery;
      if ($?.fn?.slick) $(".slick-initialized").each(function () { try { $(this).slick("slickPause").slick("slickGoTo", 0, true); } catch { /* skip */ } });
      for (const el of document.querySelectorAll(".swiper, .swiper-container")) el.swiper?.autoplay?.stop?.();
      for (const a of document.getAnimations?.() || []) { try { a.finish(); } catch { a.pause(); } }
    })
    .catch(() => {});
  const title = await page.title();
  const detected = await detectSections(page);
  // A fixed/sticky top bar that isn't a <header> (common on CMS sites) is still the site header.
  const headerSel = await page.evaluate(() => {
    if (document.querySelector("header")?.getBoundingClientRect().height >= 40) return null;
    const vw = document.documentElement.clientWidth;
    for (const el of document.body.querySelectorAll("*")) {
      let depth = 0;
      for (let c = el; c && c !== document.body; c = c.parentElement) depth++;
      if (depth > 6) continue;
      const cs = getComputedStyle(el);
      if (!/(fixed|sticky)/.test(cs.position)) continue;
      const r = el.getBoundingClientRect();
      if (r.top > 10 || r.width < vw * 0.9 || r.height < 40 || r.height > 260) continue;
      if (el.querySelectorAll("a[href]").length < 3) continue;
      const tag = el.tagName.toLowerCase();
      if (el.id) return `${tag}#${CSS.escape(el.id)}`;
      const cls = (el.className?.toString() || "").split(/\s+/).filter(Boolean)[0];
      if (cls && document.querySelector(`${tag}.${CSS.escape(cls)}`) === el) return `${tag}.${CSS.escape(cls)}`;
      const parts = [];
      for (let cur = el; cur && cur !== document.body; cur = cur.parentElement) parts.unshift(`:nth-child(${[...cur.parentElement.children].indexOf(cur) + 1})`);
      return `body > ${parts.join(" > ")}`;
    }
    return null;
  });
  if (headerSel && !detected.some((d) => d.selector === headerSel)) detected.unshift({ selector: headerSel, label: headerSel, header: true });
  const infos = await page.evaluate((sels) => {
    const UTIL = /^(d-|col|row$|row-|container|flex|grid|clearfix|m[trblxy]?-|p[trblxy]?-|w-|h-|mw-|mh-|text-|bg-|font-|align-|justify-|order-|float-|position-|overflow|border|rounded|shadow|visible|invisible|hidden|show|fade|collapse|js-|is-|has-|active|current|selected|open|slick-|swiper-|aos|animate|wow|lazy|loaded|ng-|v-|css-|sc-|jsx-|emotion-|chakra-|theme-)|[:\[\]\/]|^[a-z]{1,2}\d|^\w{5,}-[a-zA-Z0-9]{5,}$/;
    const meaningful = (el) => (el.className?.toString() || "").split(/\s+/).filter((c) => c && c.length > 2 && !UTIL.test(c));
    const sig = (el, depth) => {
      if (depth > 4) return "";
      const kids = [...el.children].filter((k) => !["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"].includes(k.tagName));
      const toks = [];
      for (const k of kids) {
        const t = k.tagName.toLowerCase() + (meaningful(k)[0] ? "." + meaningful(k)[0] : "") + "(" + sig(k, depth + 1) + ")";
        if (toks.at(-1) !== t) toks.push(t);
      }
      return toks.join(",");
    };
    // The component's "block" class: the root class its descendants use as a BEM prefix
    // (card-pair → card-pair__col); else the rarest root class that isn't page-wide.
    // Modifiers (`--x`) are never blocks. When the root only carries generic/theme classes,
    // follow the dominant child (largest area) down to 4 levels: CMS sites often wrap the
    // real component (section.theme-light--bg > div.ch-feature-carousel).
    const blockAt = (el) => {
      const cands = meaningful(el).filter((c) => !c.includes("--"));
      let best = null;
      for (const c of cands) {
        const bare = c.replace(/^[a-z]{1,4}-/, "");
        let bem = 0;
        for (const d of el.querySelectorAll("*")) {
          for (const dc of d.classList) {
            if (dc === c) continue;
            if (dc.startsWith(c + "__") || dc.startsWith(c + "-") || (bare !== c && bare.length > 4 && dc.startsWith(bare + "__"))) bem++;
          }
        }
        const freq = document.getElementsByClassName(c).length;
        const score = bem * 100 - freq;
        if (bem > 0 && (!best || score > best.score)) best = { c, score };
      }
      return best?.c || "";
    };
    const blockOf = (el) => {
      let cur = el;
      for (let depth = 0; cur && depth <= 4; depth++) {
        const b = blockAt(cur);
        if (b) return b;
        const kids = [...cur.children].filter((k) => !["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"].includes(k.tagName));
        const area = (k) => {
          const r = k.getBoundingClientRect();
          return r.width * r.height;
        };
        cur = kids.sort((a, b) => area(b) - area(a))[0];
        if (cur && area(cur) < area(el) * 0.5) break;
      }
      const rare = meaningful(el)
        .filter((c) => !c.includes("--") && c.length >= 4)
        .map((c) => ({ c, f: document.getElementsByClassName(c).length }))
        .filter((x) => x.f <= 12)
        .sort((a, b) => a.f - b.f)[0];
      return rare?.c || "";
    };
    return sels.map((sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const desc = new Set();
      for (const d of el.querySelectorAll("*")) for (const c of meaningful(d)) desc.add(c);
      const heading = (el.querySelector("h1,h2,h3,h4")?.textContent || "").replace(/\s+/g, " ").trim().slice(0, 70);
      const r = el.getBoundingClientRect();
      const rootClasses = meaningful(el).sort();
      const firstDesc = [...el.querySelectorAll("*")].map((d) => meaningful(d)[0]).find(Boolean) || "";
      return {
        rootTag: el.tagName.toLowerCase(),
        rootClasses,
        structure: sig(el, 0),
        descClasses: [...desc].sort(),
        heading,
        height: Math.round(r.height),
        inHeader: !!el.closest("header") && el.tagName !== "HEADER",
        inFooter: !!el.closest("footer") && el.tagName !== "FOOTER",
        blockClass: blockOf(el),
        nameHint:
          blockOf(el) ||
          (el.id && !/^\d/.test(el.id) ? el.id : "") ||
          (el.querySelector(".slick-initialized, .swiper, .swiper-container, [aria-roledescription=carousel], .carousel")
            ? sels.indexOf(sel) === 0 ? "hero carousel" : "carousel"
            : sels.indexOf(sel) === 0 ? "hero" : "") ||
          (heading ? heading.split(" ").slice(0, 3).join(" ") + " section" : "") ||
          firstDesc,
        hints: {
          images: el.querySelectorAll("img, picture, [style*='background-image']").length,
          links: el.querySelectorAll("a[href]").length,
          buttons: el.querySelectorAll("button, [role=button]").length,
          carousel: !!el.querySelector(".slick-initialized, .swiper, .swiper-container, [aria-roledescription=carousel], .carousel"),
          tabs: !!el.querySelector("[role=tab], [role=tablist]"),
          accordion: !!el.querySelector("details, [aria-expanded]"),
          form: !!el.querySelector("form, input, select, textarea"),
          video: !!el.querySelector("video, iframe[src*='youtube'], iframe[src*='vimeo']"),
        },
      };
    });
  }, detected.map((d) => d.selector));

  const slug = p.route === "/" ? "home" : slugify(p.route);
  const sections = [];
  for (let i = 0; i < detected.length; i++) {
    const info = infos[i];
    if (!info) continue;
    if (detected[i].header) info.isHeader = true;
    const key = info.isHeader
      ? "chrome:header"
      : info.blockClass
        ? `${info.rootTag}:${info.blockClass}`
        : `struct:${createHash("sha1").update(info.rootTag + "|" + info.structure).digest("hex").slice(0, 12)}`;
    const shot = `${shotDir}/${slug}--${String(i + 1).padStart(2, "0")}.png`;
    try {
      const el = page.locator(detected[i].selector).first();
      await el.scrollIntoViewIfNeeded({ timeout: 5000 });
      await el.screenshot({ path: shot, timeout: 15000 });
      writeReviewPng(shot, shot.replace(/\.png$/, "-review.png"));
    } catch {
      /* screenshot is best-effort: the inventory still lists the section */
    }
    sections.push({ selector: detected[i].selector, key, ...info, screenshot: existsSync(shot) ? shot : null });
  }
  return { route: p.route, url: p.url, title, sections };
}

// --rename Old=New   rename a component (discovery.json, DISCOVERY.md, manifest)
// --merge Keep,Absorb  fold Absorb's instances into Keep (same fields, different look = one component)
function editInventory() {
  const m = loadManifest();
  if (!m?.site) {
    console.error("No manifest: run discovery first.");
    process.exit(1);
  }
  const h = hostOf(m.site);
  const file = `docs/research/${h}/discovery.json`;
  const d = JSON.parse(readFileSync(file, "utf8"));
  const find = (n) => {
    const c = d.components.find((c) => c.name.toLowerCase() === String(n).toLowerCase() || c.kebab === n);
    if (!c) {
      console.error(`No component "${n}". Known: ${d.components.map((c) => c.name).join(", ")}`);
      process.exit(1);
    }
    return c;
  };
  const relink = (from, to) => {
    for (const p of d.pages) for (const s of p.sections) if (s.component === from.name) s.component = to.name;
    for (const mp of m.pages)
      for (const s of mp.sections) {
        if (s.component !== from.name) continue;
        s.component = to.name;
        if (s.stage === "discovered" && (s.name === from.kebab || s.name.startsWith(from.kebab + "-"))) s.name = to.kebab + s.name.slice(from.kebab.length);
      }
  };
  if (args.rename) {
    const [from, to] = String(args.rename).split("=");
    const c = find(from);
    if (!/^[A-Z][A-Za-z0-9]+$/.test(to || "")) {
      console.error("New name must be PascalCase, e.g. --rename Section3=PromoBanner");
      process.exit(1);
    }
    const old = { ...c };
    c.name = to;
    c.kebab = kebab(to);
    relink(old, c);
    console.log(`✓ renamed ${old.name} → ${to}`);
  }
  if (args.merge) {
    const [keepN, absorbN] = String(args.merge).split(",").map((s) => s.trim());
    const keep = find(keepN);
    const absorb = find(absorbN);
    keep.instances.push(...absorb.instances);
    keep.instanceCount = keep.instances.length;
    keep.pages = [...new Set([...keep.pages, ...absorb.pages])];
    d.components = d.components.filter((c) => c !== absorb);
    relink(absorb, keep);
    console.log(`✓ merged ${absorb.name} into ${keep.name} (${keep.instanceCount} instances)`);
  }
  d.componentCount = d.components.length;
  writeJson(file, d);
  writeFileSync(`docs/research/${h}/DISCOVERY.md`, report(d));
  saveManifest(m);
}

function jaccard(a, b) {
  const A = new Set(a);
  const B = new Set(b);
  if (!A.size && !B.size) return 0;
  let n = 0;
  for (const x of A) if (B.has(x)) n++;
  return n / (A.size + B.size - n);
}

function pascal(s) {
  return String(s || "")
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (w === w.toUpperCase() && w.length > 1 ? w[0] + w.slice(1).toLowerCase() : w[0].toUpperCase() + w.slice(1)))
    .join("")
    .replace(/^\d+/, "")
    .slice(0, 40);
}

function kebab(s) {
  return s.replace(/([a-z0-9])([A-Z])/g, "$1-$2").replace(/([A-Z])([A-Z][a-z])/g, "$1-$2").toLowerCase();
}

function report(d) {
  const rel = (p) => (p ? p.replace(/^docs\/design-references\//, "../../design-references/").replace(/\.png$/, "-review.png") : null);
  const L = [];
  L.push(`# Discovery: ${new URL(d.site).host}`, "");
  L.push(`Generated ${d.generatedAt.slice(0, 10)} by \`scripts/discover.mjs\`. **${d.pageCount} page(s) · ${d.sectionCount} section(s) · ${d.componentCount} component(s)** (${d.components.filter((c) => c.kind === "global").length} global).`, "");
  L.push("Review the grouping before writing specs: merge two components that are really one (same fields, different look = one component with a variant), or split one that groups different things. Fix the grouping with `node scripts/discover.mjs --merge Keep,Absorb` or `--rename Old=New`, which keeps the manifest in sync. Then run `/spec <Name>` or `/spec all`.", "");
  if (d.failures.length) L.push("**Failed pages:** " + d.failures.join("; "), "");
  L.push("## Components", "", "| # | component | kind | instances | pages | traits | example |", "|---|---|---|---|---|---|:-:|");
  d.components.forEach((c, i) => {
    const t = Object.entries(c.hints).filter(([k, v]) => v && typeof v === "boolean").map(([k]) => k);
    const ex = c.instances[0];
    L.push(`| ${i + 1} | **${c.name}** | ${c.kind} | ${c.instanceCount} | ${c.pages.join(", ")} | ${[...t, `${c.hints.images} img`, `${c.hints.links} links`].join(" · ")} | ${ex.screenshot ? `<img src="${rel(ex.screenshot)}" width="240" alt="${c.name}">` : "—"} |`);
  });
  L.push("", "## Pages", "");
  for (const p of d.pages) {
    L.push(`### ${p.route} (${p.title || "untitled"})`, "", "| order | component | heading | selector |", "|---|---|---|---|");
    p.sections.forEach((s, i) => L.push(`| ${i + 1} | ${s.component} | ${s.heading || "—"} | \`${s.selector.replace(/\|/g, "\\|")}\` |`));
    L.push("");
  }
  return L.join("\n");
}
