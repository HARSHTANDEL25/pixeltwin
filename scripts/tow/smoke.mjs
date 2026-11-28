#!/usr/bin/env node
// Browser smoke test for /tow-calculator: labelled inputs, live region, validation,
// unbraked > 750 kg, keyboard-only entry, no console errors. Exit 1 on any failure.
// Usage (against `next start`): node scripts/tow/smoke.mjs [--url http://127.0.0.1:3100/tow-calculator]
import { chromium } from "playwright";

const args = process.argv.slice(2);
const urlIdx = args.indexOf("--url");
const URL = urlIdx >= 0 ? args[urlIdx + 1] : "http://127.0.0.1:3100/tow-calculator";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 900 } });
const consoleErrors = [];
page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
page.on("pageerror", (e) => consoleErrors.push(String(e)));
await page.goto(URL, { waitUntil: "networkidle" });

const failures = [];
const expect = (cond, msg) => {
  console.log(`${cond ? "✓" : "✗"} ${msg}`);
  if (!cond) failures.push(msg);
};
const section = page.locator("[data-section=tow-calculator]");
const status = section.locator("[role=status]");
const mass = section.locator("[data-qa-interaction=tow-mass]");

// Every text input has a visible label.
const inputs = await section.locator("input[type=text]").all();
for (const input of inputs) {
  const id = await input.getAttribute("id");
  const label = await section.locator(`label[for="${id}"]`).innerText().catch(() => "");
  expect(label.trim().length > 0, `input #${id} has a label ("${label.split("\n")[0]}")`);
}
expect((await status.getAttribute("aria-live")) === "polite", "results status is an aria-live=polite region");
expect(/Enter your loaded trailer weight/.test(await status.innerText()), "empty state prompts for trailer weight");

// Validation.
await mass.fill("abc");
await page.waitForTimeout(150);
expect((await mass.getAttribute("aria-invalid")) === "true", "non-numeric weight sets aria-invalid");
const describedBy = (await mass.getAttribute("aria-describedby")) ?? "";
const errId = describedBy.split(" ").find((id) => id.endsWith("-error"));
expect(!!errId && /Enter a number/.test(await page.locator(`[id="${errId}"]`).innerText()), "error message is linked via aria-describedby");
expect(/Fix the highlighted fields/.test(await status.innerText()), "status asks to fix fields while invalid");

const occupants = section.locator("[data-qa-interaction=tow-occupants]");
await mass.fill("2000");
await occupants.fill("9");
await page.waitForTimeout(150);
expect((await occupants.getAttribute("aria-invalid")) === "true", "9 people is rejected (1–5)");
await occupants.fill("2");

// Unbraked over 750 kg: every variant is a no, with the legal reason. Keyboard only.
const unbraked = section.locator("[data-qa-interaction=tow-unbraked]");
await unbraked.focus();
await page.keyboard.press("Space");
await mass.focus();
await page.keyboard.press("Control+A");
await page.keyboard.type("900");
await page.waitForTimeout(250);
const s1 = await status.innerText();
expect(/Of 21 D-MAX models, 21 can’t tow it\./.test(s1), `unbraked 900kg → all no ("${s1}")`);
expect((await section.locator("text=must have brakes").count()) === 21, "each card gives the 750kg brakes reason");

await mass.fill("700");
await page.waitForTimeout(250);
const s2 = await status.innerText();
expect(/21 can tow it with room to spare|21 can tow it but are close/.test(s2), `unbraked 700kg → no failures ("${s2}")`);

// Details disclosure opens from the keyboard.
const summary = section.locator("details summary").first();
await summary.focus();
await page.keyboard.press("Enter");
expect(await section.locator("details").first().evaluate((d) => d.open), "See the numbers opens with Enter");

// Links point at the real site.
const hrefs = await page.locator("[data-section=tow-ctas] a").evaluateAll((as) => as.map((a) => a.href));
expect(hrefs.includes("https://www.isuzuute.com.au/build-and-quote"), "Build & Quote links to isuzuute.com.au/build-and-quote");
expect(hrefs.includes("https://www.isuzuute.com.au/find-a-dealer"), "Find a Dealer links to isuzuute.com.au/find-a-dealer");

// One h1, no console errors, fonts loaded.
expect((await page.locator("h1").count()) === 1, "exactly one h1");
const fonts = await page.evaluate(async () => {
  await document.fonts.ready;
  return [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family);
});
expect(fonts.length >= 3, `site fonts loaded (${[...new Set(fonts)].join(", ")})`);
expect(consoleErrors.length === 0, `no console errors${consoleErrors.length ? `: ${consoleErrors.join(" | ")}` : ""}`);

await browser.close();
console.log(failures.length ? `\n${failures.length} failure(s)` : "\nall checks passed");
process.exit(failures.length ? 1 : 0);
