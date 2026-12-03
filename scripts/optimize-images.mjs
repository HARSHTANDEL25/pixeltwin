#!/usr/bin/env node
// IMAGE RE-ENCODE: the image half of "same site, but faster".
//
// For every raster image in public/images/ it writes an AVIF copy at the SAME pixel dimensions
// into public/images/opt/<name>-q<quality>.avif. src/lib/image-loader.ts points next/image at it through
// src/lib/image-variants.json (committed). Files are git-ignored and rebuilt by prebuild/predev.
//
//   node scripts/optimize-images.mjs            build missing/stale files + rewrite the manifest
//   node scripts/optimize-images.mjs --check    exit 1 if the manifest or any file is missing/stale
//
// Why same size, not a responsive srcset: the reference ships 2x images that Chrome downscales into
// each slot. A copy pre-resized to the slot is visibly sharper than Chrome's downscale (measured
// 93–99% pixelmatch, below the 99.5% gate), while a re-encode at the original dimensions measured
// 99.98–100% at every gate slot (scripts tested 390/768/1440 slots, q45–q65). Compression artifacts
// vanish in the browser's own downscale. Change QUALITY only with a full gate re-run.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, parse } from "node:path";
import sharp from "sharp";

const QUALITY = 60;
// Hero banners are the LCP image (and its siblings): every byte is on the critical path. q45 measured
// 100.00% at the 390/768/1440 hero slots, so they get it; everything else keeps the q60 margin.
const QUALITY_BY_NAME = [[/header-banner|^blade_tablet|^blade-final_mobile/, 45]];
const qualityOf = (file) => QUALITY_BY_NAME.find(([re]) => re.test(file))?.[1] ?? QUALITY;
const SRC = "public/images";
const OUT = "public/images/opt";
const MANIFEST = "src/lib/image-variants.json";
const RASTER = /\.(jpe?g|png)$/i;

const check = process.argv.includes("--check");
mkdirSync(OUT, { recursive: true });

const manifest = {};
let built = 0;
let stale = 0;
let before = 0;
let after = 0;
for (const file of readdirSync(SRC).sort()) {
  if (!RASTER.test(file)) continue;
  const src = join(SRC, file);
  // The quality is in the name, so changing it can never leave a stale file behind.
  const name = `${parse(file).name}-q${qualityOf(file)}.avif`;
  const url = `/images/opt/${name}`;
  const out = join(OUT, name);
  manifest[`/images/${file}`] = url;
  if (!existsSync(out) || statSync(out).mtimeMs < statSync(src).mtimeMs) {
    if (check) { stale++; continue; }
    await sharp(src).avif({ quality: qualityOf(file), effort: 4 }).toFile(out);
    built++;
  }
  before += statSync(src).size;
  after += statSync(out).size;
}

const json = JSON.stringify(manifest, null, 2) + "\n";
const current = existsSync(MANIFEST) ? readFileSync(MANIFEST, "utf8") : "";
const mb = (n) => `${(n / 1048576).toFixed(1)} MB`;
if (check) {
  if (current !== json || stale) {
    console.error(`image re-encodes out of date (${stale} missing/stale${current !== json ? ", manifest differs" : ""}). Run: node scripts/optimize-images.mjs`);
    process.exit(1);
  }
  console.log(`✓ ${Object.keys(manifest).length} images re-encoded`);
} else {
  if (current !== json) writeFileSync(MANIFEST, json);
  console.log(`✓ ${Object.keys(manifest).length} images · ${built} written · ${mb(before)} → ${mb(after)} · manifest ${current === json ? "unchanged" : "updated"}`);
}
