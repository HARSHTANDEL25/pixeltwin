#!/usr/bin/env node
// Screenshots of the tow calculator in a "yes", a "tight" and a "no" state at 390 / 768 / 1440.
// Fills the real form with Playwright (keyboard-driven), opens the first result's numbers,
// and captures the calculator section; plus one full page per width.
//
// Usage (against `next start`): node scripts/tow/screenshots.mjs [--url http://127.0.0.1:3100/tow-calculator]
// Writes: docs/research/tow-calculator/<state>-<width>.png, full-page-<width>.png, scenarios.json
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const urlIdx = args.indexOf("--url");
const URL = urlIdx >= 0 ? args[urlIdx + 1] : "http://127.0.0.1:3100/tow-calculator";
const OUT = "docs/research/tow-calculator";
const WIDTHS = [390, 768, 1440];

/** Each scenario's inputs, chosen so that verdict dominates the result list. */
const SCENARIOS = [
  { state: "yes", type: "boat", mass: "1800", braked: true, towball: "", tray: "100", occupants: "2" },
  { state: "tight", type: "caravan", mass: "3300", braked: true, towball: "", tray: "", occupants: "2" },
  { state: "no", type: "caravan", mass: "3500", braked: true, towball: "350", tray: "300", occupants: "4" },
];

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const summary = [];

async function fill(page, s) {
  const section = page.locator("[data-section=tow-calculator]");
  // Radios are picked with the keyboard (focus + Space): proves they work without a mouse.
  for (const qa of [`tow-type-${s.type}`, s.braked ? "tow-braked" : "tow-unbraked"]) {
    const radio = section.locator(`[data-qa-interaction=${qa}]`);
    await radio.focus();
    await page.keyboard.press("Space");
    if (!(await radio.isChecked())) throw new Error(`${qa} not checked by keyboard`);
  }
  for (const [qa, value] of [
    ["tow-mass", s.mass],
    ["tow-towball", s.towball],
    ["tow-tray", s.tray],
    ["tow-occupants", s.occupants],
  ]) {
    const input = section.locator(`[data-qa-interaction=${qa}]`);
    await input.fill("");
    if (value) await input.pressSequentially(value);
  }
  await page.waitForTimeout(200);
}

for (const width of WIDTHS) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
  await page.goto(URL, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);

  for (const s of SCENARIOS) {
    await page.reload({ waitUntil: "networkidle" });
    await fill(page, s);
    const status = await page.locator("[data-section=tow-calculator] [role=status]").innerText();
    // Open the numbers on the first card of the scenario's own verdict group.
    const firstDetails = page.locator(`[data-section=tow-calculator] [data-verdict=${s.state}] details`).first();
    await firstDetails.locator("summary").click();
    await page.waitForTimeout(150);
    const file = `${OUT}/${s.state}-${width}.png`;
    await page.locator("[data-section=tow-calculator]").screenshot({ path: file, animations: "disabled" });
    summary.push({ width, ...s, status, file });
    console.log(`${file}  ${status}`);
    if (s.state === "yes") {
      const full = `${OUT}/full-page-${width}.png`;
      await page.screenshot({ path: full, fullPage: true, animations: "disabled" });
      console.log(full);
    }
  }
  await page.close();
}

writeFileSync(`${OUT}/scenarios.json`, JSON.stringify(summary, null, 2) + "\n");
await browser.close();
