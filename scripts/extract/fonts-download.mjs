#!/usr/bin/env node
// Download the reference site's exact font files (site-cloner).
//
// Reads docs/research/<host>/fonts.json (written by page.mjs) and downloads, for
// every @font-face, the best web format (woff2 > woff > ttf/otf; eot skipped) into
// public/fonts/<family>-<weight>-<style>[-n].<ext>. When several rules declare the
// same family/weight/style (e.g. an app bundle AND a theme sheet), every
// candidate is downloaded and hashed: identical bytes → no ambiguity; different
// bytes → reported as a CONFLICT so you can decide which one renders (fonts-check).
//
// Writes docs/research/<host>/fonts-local.json:
//   [{ family, weight, style, local, sha256, bytes, source, loaded, conflict? }]
// Usage: node scripts/extract/fonts-download.mjs [--host isuzuute.com.au] [--only "riftdemi,aktiv_grotesk"]
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { parseArgs } from "../lib.mjs";

const args = parseArgs(process.argv.slice(2));
let host = typeof args.host === "string" ? args.host : null;
if (!host) {
  const dirs = existsSync("docs/research")
    ? readdirSync("docs/research").filter((d) => existsSync(`docs/research/${d}/fonts.json`))
    : [];
  if (dirs.length === 1) host = dirs[0];
}
if (!host) {
  console.error("Usage: node scripts/extract/fonts-download.mjs --host <host>  (no unique docs/research/<host>/fonts.json found)");
  process.exit(1);
}
const fonts = JSON.parse(readFileSync(`docs/research/${host}/fonts.json`, "utf8"));
const only = typeof args.only === "string" ? new Set(args.only.split(",").map((s) => s.trim().toLowerCase())) : null;
const loadedKeys = new Set((fonts.loaded || []).map((l) => `${l.family.toLowerCase()}|${l.weight}|${l.style}`));

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";
const FORMAT_RANK = [".woff2", ".woff", ".ttf", ".otf"];
const pick = (files) => {
  for (const ext of FORMAT_RANK) {
    const f = (files || []).find((u) => new URL(u).pathname.toLowerCase().endsWith(ext));
    if (f) return { url: f, ext };
  }
  return null;
};
const clean = (s) => String(s).replace(/^["']|["']$/g, "").trim();
const slug = (s) => clean(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

mkdirSync("public/fonts", { recursive: true });
const groups = new Map(); // family|weight|style -> candidates
for (const face of fonts.faces || []) {
  const family = clean(face["font-family"] || "");
  if (!family || (only && !only.has(family.toLowerCase()))) continue;
  const weight = String(face["font-weight"] || "400").replace("normal", "400").replace("bold", "700");
  const style = String(face["font-style"] || "normal");
  const chosen = pick(face.files);
  if (!chosen) {
    console.error(`  ! ${family} ${weight} ${style}: no woff2/woff/ttf/otf source (eot only?) — skipped`);
    continue;
  }
  const key = `${family}|${weight}|${style}`;
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push({ family, weight, style, source: chosen.url, ext: chosen.ext, sheet: face.sheet });
}

const out = [];
for (const [key, cands] of groups) {
  const results = [];
  for (const [i, c] of cands.entries()) {
    try {
      const res = await fetch(c.source, { headers: { "User-Agent": UA, Accept: "*/*", Origin: `https://${host}` }, signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      const sha256 = createHash("sha256").update(buf).digest("hex");
      results.push({ ...c, buf, sha256, i });
    } catch (e) {
      console.error(`  ! ${key} ← ${c.source}: ${e.message}`);
    }
  }
  if (!results.length) continue;
  const distinct = [...new Map(results.map((r) => [r.sha256, r])).values()];
  const [family, weight, style] = key.split("|");
  const base = `${slug(family)}-${weight}-${style}`;
  distinct.forEach((r, n) => {
    const local = `public/fonts/${base}${n ? `-${n + 1}` : ""}${r.ext}`;
    writeFileSync(local, r.buf);
    out.push({
      family, weight, style, local, sha256: r.sha256, bytes: r.buf.length, source: r.source, sheet: r.sheet,
      loaded: loadedKeys.has(`${family.toLowerCase()}|${weight}|${style}`),
      ...(distinct.length > 1 ? { conflict: `${distinct.length} different files declare ${key}; last-declared normally wins — verify with fonts-check` } : {}),
    });
    console.error(`  ✓ ${local} (${(r.buf.length / 1024).toFixed(1)} KB)${distinct.length > 1 ? " ⚠ CONFLICT" : ""}${results.length > 1 && distinct.length === 1 ? ` · ${results.length} declarations, identical bytes` : ""}`);
  });
}
writeFileSync(`docs/research/${host}/fonts-local.json`, JSON.stringify(out, null, 2) + "\n");
console.error(`  ✓ wrote docs/research/${host}/fonts-local.json (${out.length} file(s))`);
