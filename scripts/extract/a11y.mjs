#!/usr/bin/env node
// Accessibility facts for each section, measured on the REFERENCE, so the spec's
// `## Accessibility` section starts from data, not guesses.
//
// Per section (at PC 1440, plus phone for target sizes):
//   - landmark + heading outline (level, text)
//   - real keyboard Tab order inside the section: element, role, accessible name, and the
//     focus indicator actually drawn (outline / box-shadow / none)
//   - every interactive element: role, name, aria-* state, tabindex, size (flags < 24×24 CSS px, WCAG 2.5.8)
//   - images: alt present / empty (decorative) / missing; inline SVG labelling; CSS background images (no alt)
//   - text contrast against the effective background (WCAG 1.4.3), "over image" when it can't be computed
//   - motion: animations/transitions, autoplaying carousels, whether the site has any prefers-reduced-motion rule
//
// Usage:
//   node scripts/extract/a11y.mjs [--route /] [--only name,name] [--write-specs] [--hide "sel"] [--accept-cookies]
// Output: docs/research/<host>/a11y/<section>.json; with --write-specs, a generated
// <!-- a11y:start --> … <!-- a11y:end --> block inside each spec's `## Accessibility` section.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { VIEWPORTS, openPage, closeBrowser, gotoAndSettle, autoScroll, hostOf, parseArgs, applyCaptureArgs, writeJson } from "../lib.mjs";

const args = parseArgs(process.argv.slice(2));
applyCaptureArgs(args);
const manifestPath = "docs/research/manifest.json";
if (!existsSync(manifestPath)) {
  console.error("No manifest. Run discovery first.");
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const host = hostOf(manifest.site);
const only = typeof args.only === "string" ? new Set(args.only.split(",").map((s) => s.trim())) : null;
const routes = typeof args.route === "string" ? [args.route] : manifest.pages.map((p) => p.route);
mkdirSync(`docs/research/${host}/a11y`, { recursive: true });

const results = [];
for (const route of routes) {
  const pg = manifest.pages.find((p) => p.route === route);
  if (!pg) continue;
  const secs = pg.sections.filter((s) => !only || only.has(s.name));
  if (!secs.length) continue;
  const pc = await openPage(VIEWPORTS.pc);
  const phone = await openPage(VIEWPORTS.phone);
  try {
    await Promise.all([load(pc.page, pg.url), load(phone.page, pg.url)]);
    const reducedMotion = await pc.page.evaluate(() => {
      let found = false;
      for (const sh of document.styleSheets) {
        try {
          for (const r of sh.cssRules) if (r.media && /prefers-reduced-motion/.test(r.media.mediaText)) found = true;
        } catch {
          /* cross-origin */
        }
      }
      return found;
    });
    for (const s of secs) {
      try {
        const facts = await pc.page.evaluate(collect, s.selector);
        if (!facts) throw new Error("section not found");
        facts.tabOrder = await tabOrder(pc.page, s.selector);
        const phoneFacts = await phone.page.evaluate(collect, s.selector).catch(() => null);
        facts.smallTargetsPhone = phoneFacts?.interactive.filter((i) => i.small && i.visible).map((i) => `${i.role} "${i.name}" ${i.w}×${i.h}`) || [];
        facts.siteHasReducedMotionRules = reducedMotion;
        facts.section = s.name;
        facts.route = route;
        writeJson(`docs/research/${host}/a11y/${s.name}.json`, facts);
        results.push({ s, facts });
        console.error(`  ✓ ${s.name}: ${facts.tabOrder.length} tab stop(s), ${facts.interactive.length} control(s), ${facts.contrast.filter((c) => c.fail).length} contrast fail(s)`);
      } catch (e) {
        console.error(`  ✗ ${s.name}: ${e.message.split("\n")[0]}`);
      }
    }
  } finally {
    await pc.close();
    await phone.close();
  }
}
await closeBrowser();

// Every spec under docs/research/components gets the facts of the section it describes:
// `instances:` first entry, else the section whose name prefixes the spec's screenshot
// (sub-specs like hero-carousel-slide use their parent section's measurements).
if (args["write-specs"]) {
  const byName = new Map(results.map((r) => [r.s.name, r]));
  for (const r of manifest.pages.flatMap((p) => p.sections)) {
    if (byName.has(r.name)) continue;
    const f = `docs/research/${host}/a11y/${r.name}.json`;
    if (existsSync(f)) byName.set(r.name, { s: r, facts: JSON.parse(readFileSync(f, "utf8")) });
  }
  const names = [...byName.keys()].sort((a, b) => b.length - a.length);
  const specs = [];
  const walk = (d) => {
    if (!existsSync(d)) return;
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (e.isDirectory()) walk(`${d}/${e.name}`);
      else if (e.name.endsWith(".spec.md")) specs.push(`${d}/${e.name}`);
    }
  };
  walk("docs/research/components");
  for (const spec of specs) {
    let md = readFileSync(spec, "utf8").replace(/\r\n/g, "\n");
    const inst = md.match(/^instances:\s*(.+)$/m)?.[1].split(",").map((x) => x.trim());
    const shot = md.match(/^screenshot:\s*\S*\/([^/\s]+)-(?:phone|ipad|pc)\.png/m)?.[1] || "";
    const own = spec.split("/").pop().replace(/\.spec\.md$/, "");
    const secName = inst?.[0] || names.find((n) => n === own) || names.find((n) => n === shot || shot.startsWith(n + "-") || own.startsWith(n + "-"));
    const hit = secName && byName.get(secName);
    if (!hit) continue;
    const facts = hit.facts;
    const parentNote = secName !== own && !inst ? `\n\n_Measured on the parent section \`${secName}\`. This spec covers part of it._` : "";
    const block = `<!-- a11y:start (generated by scripts/extract/a11y.mjs from the reference) -->\n${render(facts)}${parentNote}\n<!-- a11y:end -->`;
    if (md.includes("<!-- a11y:start")) md = md.replace(/<!-- a11y:start[\s\S]*?<!-- a11y:end -->/, block);
    else if (md.includes("\n## Accessibility\n")) md = md.replace("\n## Accessibility\n", `\n## Accessibility\n${block}\n`);
    else {
      const at = md.search(/\n## (Content Model|Props)\n/);
      md = at === -1 ? md.trimEnd() + `\n\n## Accessibility\n${block}\n` : md.slice(0, at) + `\n\n## Accessibility\n${block}\n` + md.slice(at);
    }
    writeFileSync(spec, md);
    console.error(`  ✓ ${spec}: Accessibility facts written`);
  }
}

// ─────────────────────────────────────────────────────────────────────────────

async function load(page, url) {
  await gotoAndSettle(page, url);
  await autoScroll(page);
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    const $ = window.jQuery;
    if ($?.fn?.slick) $(".slick-initialized").each(function () { try { $(this).slick("slickPause").slick("slickGoTo", 0, true); } catch { /* skip */ } });
  }).catch(() => {});
  await page.waitForTimeout(500);
}

// Real keyboard order: put a temporary 1px focus anchor right before the section, focus it,
// then press Tab until focus leaves the section (max 40 stops). The anchor is removed after.
async function tabOrder(page, selector) {
  // Tag the root BEFORE inserting the anchor: an :nth-child selector would otherwise
  // shift onto a different element once a sibling is inserted.
  await page.evaluate((sel) => {
    const root = document.querySelector(sel);
    root.setAttribute("data-a11y-root", "1");
    const a = document.createElement("span");
    a.tabIndex = 0;
    a.setAttribute("data-a11y-start", "1");
    a.style.cssText = "display:inline-block;width:1px;height:1px;overflow:hidden";
    root.before(a);
  }, selector);
  await page.focus("[data-a11y-start]").catch(() => {});
  const stops = [];
  let entered = false;
  for (let i = 0; i < 60 && stops.length < 40; i++) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(() => {
      const root = document.querySelector("[data-a11y-root]");
      const el = document.activeElement;
      if (!el || el === document.body) return { inside: false };
      if (!root.contains(el)) return { inside: false };
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const name = (el.getAttribute("aria-label") || el.innerText || el.getAttribute("title") || el.querySelector("img")?.alt || "").replace(/\s+/g, " ").trim().slice(0, 50);
      const outline = cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0 ? `outline ${cs.outlineWidth} ${cs.outlineStyle} ${cs.outlineColor}` : "";
      const shadow = cs.boxShadow !== "none" ? `box-shadow ${cs.boxShadow}` : "";
      return {
        inside: true,
        tag: el.tagName.toLowerCase(),
        role: el.getAttribute("role") || "",
        name,
        visible: r.width > 0 && r.height > 0 && cs.visibility === "visible",
        indicator: outline || shadow || "none",
      };
    });
    if (info.inside) {
      entered = true;
      stops.push(info);
    } else if (entered) break;
  }
  await page
    .evaluate(() => {
      document.querySelector("[data-a11y-start]")?.remove();
      document.querySelector("[data-a11y-root]")?.removeAttribute("data-a11y-root");
    })
    .catch(() => {});
  return stops;
}

// Runs in the page.
function collect(sel) {
  const root = document.querySelector(sel);
  if (!root) return null;
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility === "visible" && cs.display !== "none" && !el.closest("[aria-hidden=true]");
  };
  const nameOf = (el) => {
    const by = el.getAttribute("aria-labelledby");
    if (by) return by.split(/\s+/).map((id) => document.getElementById(id)?.textContent || "").join(" ").replace(/\s+/g, " ").trim().slice(0, 50);
    return (el.getAttribute("aria-label") || el.getAttribute("alt") || el.innerText || el.getAttribute("title") || el.querySelector("img[alt]")?.alt || el.getAttribute("value") || "").replace(/\s+/g, " ").trim().slice(0, 50);
  };
  const implicitRole = (el) => {
    const t = el.tagName.toLowerCase();
    if (t === "a") return el.hasAttribute("href") ? "link" : "";
    if (t === "button" || t === "summary") return "button";
    if (t === "input") return el.type === "checkbox" ? "checkbox" : el.type === "radio" ? "radio" : el.type === "submit" ? "button" : "textbox";
    if (t === "select") return "combobox";
    if (t === "textarea") return "textbox";
    return "";
  };
  const ariaAttrs = (el) =>
    [...el.attributes].filter((a) => a.name.startsWith("aria-") && !["aria-label", "aria-labelledby"].includes(a.name)).map((a) => `${a.name}="${a.value}"`).join(" ");

  const landmark = { tag: root.tagName.toLowerCase(), role: root.getAttribute("role") || "", label: root.getAttribute("aria-label") || "", roledescription: root.getAttribute("aria-roledescription") || "" };
  const headings = [...root.querySelectorAll("h1,h2,h3,h4,h5,h6,[role=heading]")].filter(vis).map((h) => ({ level: h.getAttribute("aria-level") || h.tagName.slice(1), text: h.textContent.replace(/\s+/g, " ").trim().slice(0, 60) }));

  const interactive = [...root.querySelectorAll("a,button,input,select,textarea,summary,[role=button],[role=tab],[role=link],[role=menuitem],[role=checkbox],[role=switch],[tabindex]")].map((el) => {
    const r = el.getBoundingClientRect();
    return {
      tag: el.tagName.toLowerCase(),
      role: el.getAttribute("role") || implicitRole(el),
      name: nameOf(el),
      aria: ariaAttrs(el),
      tabindex: el.getAttribute("tabindex"),
      href: el.getAttribute("href") || "",
      w: Math.round(r.width),
      h: Math.round(r.height),
      small: r.width > 0 && r.height > 0 && (r.width < 24 || r.height < 24),
      visible: vis(el),
      nested: !!el.parentElement?.closest("a,button") && /^(a|button)$/i.test(el.tagName),
    };
  });

  const images = [...root.querySelectorAll("img")].map((img) => ({
    src: (img.currentSrc || img.src).split("/").pop().split("?")[0],
    alt: img.hasAttribute("alt") ? img.getAttribute("alt") : null,
    visible: vis(img),
  }));
  const svgs = [...root.querySelectorAll("svg")].filter(vis).map((s) => ({ hidden: s.getAttribute("aria-hidden") === "true", label: s.getAttribute("aria-label") || s.querySelector("title")?.textContent || "", role: s.getAttribute("role") || "" }));
  const bgImages = [...root.querySelectorAll("*")].filter((e) => vis(e) && /url\(/.test(getComputedStyle(e).backgroundImage)).length;

  // contrast
  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return { r, g, b, a };
  };
  const lum = ({ r, g, b }) => {
    const f = (v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const bgOf = (el) => {
    for (let cur = el; cur; cur = cur.parentElement) {
      const cs = getComputedStyle(cur);
      if (cs.backgroundImage && cs.backgroundImage !== "none") return { image: true };
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0.5) return c;
    }
    return { r: 255, g: 255, b: 255, a: 1 };
  };
  const contrast = [];
  const seen = new Set();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n && contrast.length < 30; n = walker.nextNode()) {
    const text = n.textContent.replace(/\s+/g, " ").trim();
    const el = n.parentElement;
    if (!text || !el || !vis(el)) continue;
    const cs = getComputedStyle(el);
    const key = cs.color + cs.fontSize + cs.fontWeight;
    if (seen.has(key)) continue;
    seen.add(key);
    const fg = parse(cs.color);
    if (parseFloat(cs.fontSize) < 1 || (fg && fg.a < 0.1)) continue; // visually hidden text (font-size 0, transparent)
    const bg = bgOf(el);
    // an <img> sibling layer behind the text also means "over image"
    const overImg = !bg.image && !!el.closest("a,div,section")?.querySelector("img") && cs.position !== "static";
    const size = parseFloat(cs.fontSize);
    const large = size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700);
    if (bg.image || overImg || !fg) {
      contrast.push({ text: text.slice(0, 30), color: cs.color, size: cs.fontSize, ratio: null, note: "over image: check visually" });
      continue;
    }
    const L1 = lum(fg);
    const L2 = lum(bg);
    const ratio = Math.round(((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)) * 100) / 100;
    contrast.push({ text: text.slice(0, 30), color: cs.color, bg: `rgb(${bg.r}, ${bg.g}, ${bg.b})`, size: cs.fontSize, ratio, need: large ? 3 : 4.5, fail: ratio < (large ? 3 : 4.5) });
  }

  const motion = {
    animated: [...root.querySelectorAll("*")].some((e) => getComputedStyle(e).animationName !== "none"),
    transitions: [...root.querySelectorAll("*")].some((e) => parseFloat(getComputedStyle(e).transitionDuration) > 0),
    autoplayCarousel: (() => {
      const $ = window.jQuery;
      const sl = root.querySelector(".slick-initialized");
      try {
        return !!(sl && $?.fn?.slick && $(sl).slick("getSlick").options.autoplay);
      } catch {
        return false;
      }
    })(),
    video: !!root.querySelector("video[autoplay]"),
  };

  return { landmark, headings, interactive, images, svgs, bgImages, contrast, motion };
}

function render(f) {
  const L = [];
  const esc = (s) => String(s ?? "").replace(/\|/g, "\\|");
  L.push(`**Measured on the reference** (\`docs/research/${host}/a11y/${f.section}.json\`). Copy what's right, and fix what the "Gaps" list below calls out.`, "");
  L.push(`- **Landmark:** \`<${f.landmark.tag}>\`${f.landmark.role ? ` role="${f.landmark.role}"` : ""}${f.landmark.label ? ` aria-label="${esc(f.landmark.label)}"` : ""}${f.landmark.roledescription ? ` aria-roledescription="${esc(f.landmark.roledescription)}"` : ""}`);
  L.push(`- **Headings:** ${f.headings.length ? f.headings.map((h) => `h${h.level} "${esc(h.text)}"`).join(" → ") : "none"}`);
  const imgs = f.images.filter((i) => i.visible);
  const missingAlt = imgs.filter((i) => i.alt === null).length;
  L.push(`- **Images:** ${imgs.length} visible \`<img>\` (${imgs.filter((i) => i.alt).length} with alt, ${imgs.filter((i) => i.alt === "").length} decorative \`alt=""\`, **${missingAlt} missing alt**) · ${f.svgs.length} inline SVG (${f.svgs.filter((s) => s.hidden).length} aria-hidden, ${f.svgs.filter((s) => s.label).length} labelled) · ${f.bgImages} CSS background image(s)`);
  L.push(`- **Motion:** ${[f.motion.autoplayCarousel && "autoplaying carousel", f.motion.video && "autoplay video", f.motion.animated && "CSS animations", f.motion.transitions && "transitions"].filter(Boolean).join(", ") || "none"} · site has prefers-reduced-motion rules: **${f.siteHasReducedMotionRules ? "yes" : "no"}**`);
  const nested = f.interactive.filter((i) => i.nested);
  if (nested.length) L.push(`- **Invalid nesting:** ${nested.length} interactive element(s) inside a link/button`);
  L.push("");
  if (f.tabOrder.length) {
    L.push("| Tab stop | element | accessible name | focus indicator (reference) |", "|---|---|---|---|");
    f.tabOrder.slice(0, 20).forEach((t, i) => L.push(`| ${i + 1} | ${t.tag}${t.role ? `[role=${t.role}]` : ""}${t.visible ? "" : " (invisible)"} | ${esc(t.name) || "**(no name)**"} | ${esc(t.indicator)} |`));
    if (f.tabOrder.length > 20) L.push(`| … | ${f.tabOrder.length - 20} more | | |`);
  } else {
    L.push("Tab order: **no keyboard-focusable elements** in this section.");
  }
  L.push("");
  const ctrls = f.interactive.filter((i) => i.visible && (i.aria || i.role === "tab" || i.small));
  if (ctrls.length) {
    L.push("| control | name | ARIA / state | size (PC) |", "|---|---|---|---|");
    ctrls.slice(0, 15).forEach((c) => L.push(`| ${c.tag}${c.role ? `[${c.role}]` : ""} | ${esc(c.name) || "**(no name)**"} | ${esc(c.aria) || "—"} | ${c.w}×${c.h}${c.small ? " **< 24px**" : ""} |`));
    L.push("");
  }
  const fails = f.contrast.filter((c) => c.fail);
  const over = f.contrast.filter((c) => c.ratio === null);
  L.push(`- **Contrast:** ${f.contrast.length - over.length} text style(s) measured, **${fails.length} below AA**${fails.length ? ": " + fails.map((c) => `"${esc(c.text)}" ${c.ratio}:1 (needs ${c.need}:1)`).join("; ") : ""}${over.length ? ` · ${over.length} over an image (check visually)` : ""}`);
  L.push(`- **Small targets on phone (< 24×24):** ${f.smallTargetsPhone.length ? f.smallTargetsPhone.slice(0, 6).map(esc).join("; ") + (f.smallTargetsPhone.length > 6 ? " …" : "") : "none"}`);
  return L.join("\n");
}
