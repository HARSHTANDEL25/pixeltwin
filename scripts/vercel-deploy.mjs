#!/usr/bin/env node
// Private Vercel deploys for a POC clone. A POC shows a client's site, so it must
// never be public by accident. Two Vercel facts drive the order of the steps:
//
//   1. A project's FIRST deployment is assigned to production automatically.
//   2. Production *.vercel.app aliases are PUBLIC. Previews sit behind
//      Vercel Authentication (SSO protection).
//
// So `preview`:
//   a. creates the project (poc-<site-slug>) with a static "Private" placeholder,
//      deployed --prod from an empty temp folder: production only ever shows that
//      placeholder;
//   b. sets the framework preset to Next.js and turns on Vercel Authentication and an
//      automation-bypass secret (for the authenticated checks and Lighthouse);
//   c. deploys this repo as a PREVIEW (never --prod);
//   d. verifies anonymously: the preview must answer 401/403 or redirect to the
//      Vercel login, and every production alias must show only the placeholder.
//      With the bypass secret it also checks the preview serves the clone with
//      noindex (meta + X-Robots-Tag). Any failed check exits 1: stop and report.
//
// Usage:
//   node scripts/vercel-deploy.mjs preview  [--project poc-<slug>] [--scope <team>] [--images optimized]
//   node scripts/vercel-deploy.mjs check    --preview <url> [--project …]
//   node scripts/vercel-deploy.mjs publish  --yes-public [--project …]   explicit user choice only
//   node scripts/vercel-deploy.mjs private  [--project …]                 put the placeholder back on production
//
// Defaults: --scope from $PIXELTWIN_VERCEL_SCOPE, else team_VLCYy63YAxaKtx0IrffWWqqc;
// --project = poc-<host without www, dots → dashes>. The CLI runs as `npx --yes vercel`
// (override with $VERCEL_CLI). Uses --project on every deploy, so nothing is linked and
// no .vercel/ folder or .env.local is written into the repo (both are gitignored anyway).
// The bypass secret is never printed.
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "./lib.mjs";
import { loadManifest } from "./manifest-lib.mjs";

export const DEFAULT_SCOPE = process.env.PIXELTWIN_VERCEL_SCOPE || "team_VLCYy63YAxaKtx0IrffWWqqc";
export const PLACEHOLDER_MARKER = "pixeltwin-private-placeholder";
const CLONE_MARKER = "data-section=";
const CLI = process.env.VERCEL_CLI || "npx --yes vercel";

export function projectNameFor(site) {
  const host = new URL(site).hostname.replace(/^www\./, "");
  return `poc-${host.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`.slice(0, 100);
}

// Runs the Vercel CLI. Arguments are ours (project names, URLs, flags), never user
// free text, so plain double-quoting is enough for cmd.exe and sh alike.
function vc(argv, { cwd = process.cwd(), allowFail = false, quiet = false } = {}) {
  const cmd = `${CLI} ${argv.map((a) => (/[\s"&|<>^]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a)).join(" ")}`;
  const r = spawnSync(cmd, { cwd, shell: true, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, env: { ...process.env, MSYS_NO_PATHCONV: "1" } });
  if (r.status !== 0 && !allowFail) {
    // The CLI writes progress to stderr; show it, it never contains the bypass secret.
    throw new Error(`vercel ${argv[0]} failed (exit ${r.status}):\n${(r.stderr || "").slice(-3000)}${(r.stdout || "").slice(-1000)}`);
  }
  if (!quiet && r.stderr) process.stderr.write(r.stderr.split("\n").filter((l) => !/bypass/i.test(l)).join("\n"));
  return r;
}

// First JSON object in the CLI's stdout (some commands print a banner first).
function jsonOut(r) {
  const s = r.stdout || "";
  const i = s.indexOf("{");
  if (i < 0) throw new Error(`expected JSON from vercel, got: ${s.slice(0, 300)}`);
  return JSON.parse(s.slice(i));
}

function projectExists(project, scope) {
  return vc(["project", "inspect", project, "--scope", scope], { allowFail: true, quiet: true }).status === 0;
}

export function protectionOf(project, scope) {
  return jsonOut(vc(["project", "protection", project, "--json", "--scope", scope], { quiet: true }));
}

// The automation-bypass secret, from the project's protection settings. Never printed.
export function bypassSecret(project, scope) {
  const p = protectionOf(project, scope);
  const pb = p.protectionBypass || {};
  const entry = Object.entries(pb).find(([, v]) => !v || v.scope === "automation-bypass" || v.scope === undefined);
  return entry ? entry[0] : null;
}

function placeholderDir() {
  const dir = mkdtempSync(join(tmpdir(), "pixeltwin-placeholder-"));
  writeFileSync(
    join(dir, "index.html"),
    `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><meta name="generator" content="${PLACEHOLDER_MARKER}">
<title>Private</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font:16px/1.5 system-ui,sans-serif;background:#f6f6f7;color:#222}</style>
</head><body><main><h1>Private</h1><p>This preview is private.</p></main></body></html>
`
  );
  writeFileSync(
    join(dir, "vercel.json"),
    JSON.stringify({ headers: [{ source: "/(.*)", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }] }] }, null, 2)
  );
  return dir;
}

function deployPlaceholder(project, scope, { create }) {
  const dir = placeholderDir();
  try {
    const flags = ["deploy", dir, "--prod", "--yes", "--json", "--project", project, "--scope", scope];
    if (create) flags.push("--create-if-missing");
    const out = jsonOut(vc(flags, { cwd: dir }));
    return out;
  } finally {
    // Best effort: on Windows the CLI can still hold the folder for a moment, and a cleanup
    // error must never hide the deploy's own error.
    try {
      rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
    } catch {
      /* temp folder; the OS cleans it up */
    }
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchManual(url, headers = {}) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { redirect: "manual", headers: { "user-agent": "pixeltwin-poc-check", ...headers } });
      const body = res.status === 200 ? await res.text() : "";
      return { status: res.status, location: res.headers.get("location") || "", robots: res.headers.get("x-robots-tag") || "", body };
    } catch (e) {
      if (attempt === 3) return { status: 0, error: e.message, location: "", robots: "", body: "" };
      await sleep(2000);
    }
  }
}

const isLoginWall = (r) =>
  r.status === 401 || r.status === 403 || (r.status >= 300 && r.status < 400 && /vercel\.com\/(login|sso-api)|\/sso/i.test(r.location));

// Anonymous + authenticated checks. Returns { pass, checks: [{ name, pass, detail }] }.
export async function runChecks({ previewUrl, productionUrls, secret }) {
  const checks = [];
  const add = (name, pass, detail) => checks.push({ name, pass, detail });

  for (const path of ["/", "/favicon.ico"]) {
    const r = await fetchManual(new URL(path, previewUrl).href);
    add(`anonymous preview ${path}`, isLoginWall(r) && !r.body.includes(CLONE_MARKER), `HTTP ${r.status}${r.location ? ` → ${r.location.replace(/\?.*$/, "")}` : ""}${r.error ? ` (${r.error})` : ""}`);
  }
  for (const u of productionUrls) {
    const r = await fetchManual(u);
    const placeholder = r.status === 200 && r.body.includes(PLACEHOLDER_MARKER) && !r.body.includes(CLONE_MARKER);
    add(`anonymous production ${new URL(u).host}`, placeholder || isLoginWall(r), placeholder ? "HTTP 200, placeholder only" : `HTTP ${r.status}${r.body.includes(CLONE_MARKER) ? " — SERVES THE CLONE" : ""}`);
  }
  if (secret) {
    const r = await fetchManual(previewUrl, { "x-vercel-protection-bypass": secret });
    add("authenticated preview serves the clone", r.status === 200 && r.body.includes(CLONE_MARKER), `HTTP ${r.status}`);
    add("noindex header (X-Robots-Tag)", /noindex/i.test(r.robots), r.robots || "missing");
    add("noindex meta", /<meta[^>]+name="robots"[^>]+noindex/i.test(r.body), /<meta[^>]+name="robots"[^>]+noindex/i.test(r.body) ? "present" : "missing");
  } else {
    add("authenticated preview check", false, "no automation-bypass secret: run `vercel project protection enable <project> --protection-bypass`");
  }
  return { pass: checks.every((c) => c.pass), checks };
}

function printChecks(res) {
  for (const c of res.checks) console.error(`  ${c.pass ? "✓" : "✗"} ${c.name}: ${c.detail}`);
  console.error(res.pass ? "  ✓ PRIVATE: preview is behind Vercel Authentication, production shows only the placeholder" : "  ✗ NOT PRIVATE (or not verifiable): stop and report. Do not share any URL.");
}

function productionUrlsFor(project, placeholderOut) {
  const urls = new Set([`https://${project}.vercel.app/`]);
  for (const a of placeholderOut?.alias || placeholderOut?.aliases || []) urls.add(`https://${String(a).replace(/^https?:\/\//, "")}/`);
  return [...urls];
}

// ── preview: the whole private flow ──
// The CLI's login is machine-wide and other sessions can switch it. Check access to the team
// before touching anything, and say which account is logged in when it can't.
export function assertTeamAccess(scope) {
  const r = vc(["project", "ls", "--scope", scope], { allowFail: true, quiet: true });
  if (r.status !== 0) {
    const who = (vc(["whoami"], { allowFail: true, quiet: true }).stdout || "").trim().split(/\r?\n/).pop();
    throw new Error(`The Vercel CLI is logged in as "${who}", which can't access team ${scope}. Log the CLI back into the account that owns it (vercel login), or set $PIXELTWIN_VERCEL_SCOPE. Nothing was deployed.`);
  }
}

export async function deployPreview({ project, scope, buildEnv = {} }) {
  assertTeamAccess(scope);
  const created = !projectExists(project, scope);
  let placeholder = null;
  if (created) {
    console.error(`▶ new project ${project}: placeholder first (its first deployment becomes production)`);
    placeholder = deployPlaceholder(project, scope, { create: true });
    console.error(`  ✓ placeholder on production: ${placeholder.url || "(url not reported)"}`);
  } else {
    console.error(`▶ project ${project} exists: production stays as it is`);
  }
  vc(["project", "update", project, "--framework", "nextjs", "--scope", scope], { quiet: true });

  let prot = protectionOf(project, scope);
  if (!prot.ssoProtection) {
    console.error("  · turning on Vercel Authentication (SSO protection)");
    vc(["project", "protection", "enable", project, "--sso", "--yes", "--scope", scope], { quiet: true });
  }
  if (!bypassSecret(project, scope)) {
    console.error("  · creating an automation-bypass secret (for authenticated checks and Lighthouse)");
    vc(["project", "protection", "enable", project, "--protection-bypass", "--yes", "--scope", scope], { quiet: true });
  }
  prot = protectionOf(project, scope);
  if (!prot.ssoProtection) throw new Error("Vercel Authentication is still off for this project. Stop: the preview would be public.");

  console.error("▶ deploying this repo as a PREVIEW (no --prod) …");
  const envFlags = Object.entries(buildEnv).flatMap(([k, v]) => ["--build-env", `${k}=${v}`]);
  if (envFlags.length) console.error(`  · build env: ${Object.entries(buildEnv).map(([k, v]) => `${k}=${v}`).join(" ")}`);
  const out = jsonOut(vc(["deploy", ".", "--yes", "--json", "--project", project, "--scope", scope, "--environment", "preview", ...envFlags]));
  const previewUrl = `https://${String(out.url).replace(/^https?:\/\//, "")}/`;
  if (out.target === "production") throw new Error(`Vercel made ${previewUrl} a PRODUCTION deployment. Stop and run: node scripts/vercel-deploy.mjs private`);
  console.error(`  ✓ preview: ${previewUrl}`);

  const productionUrls = productionUrlsFor(project, placeholder);
  const res = await runChecks({ previewUrl, productionUrls, secret: bypassSecret(project, scope) });
  printChecks(res);
  return { project, scope, previewUrl, deploymentId: out.id || null, buildEnv, productionUrls, created, ssoProtection: prot.ssoProtection, checkedAt: new Date().toISOString(), ...res };
}

export async function checkPreview({ project, scope, previewUrl }) {
  const res = await runChecks({ previewUrl, productionUrls: productionUrlsFor(project, null), secret: bypassSecret(project, scope) });
  printChecks(res);
  return { project, scope, previewUrl, productionUrls: productionUrlsFor(project, null), checkedAt: new Date().toISOString(), ...res };
}

export async function publish({ project, scope, buildEnv = {} }) {
  assertTeamAccess(scope);
  console.error(`▶ PUBLISHING ${project}: the clone goes to https://${project}.vercel.app/ (public, still noindex)`);
  const envFlags = Object.entries(buildEnv).flatMap(([k, v]) => ["--build-env", `${k}=${v}`]);
  const out = jsonOut(vc(["deploy", ".", "--prod", "--yes", "--json", "--project", project, "--scope", scope, ...envFlags]));
  const url = `https://${project}.vercel.app/`;
  await sleep(3000);
  const r = await fetchManual(url);
  const ok = r.status === 200 && r.body.includes(CLONE_MARKER) && /noindex/i.test(r.robots);
  console.error(`  ${ok ? "✓" : "✗"} ${url}: HTTP ${r.status}, X-Robots-Tag ${r.robots || "missing"}`);
  return { project, publicUrl: url, deploymentUrl: `https://${out.url}/`, publishedAt: new Date().toISOString(), pass: ok };
}

export async function makePrivate({ project, scope }) {
  assertTeamAccess(scope);
  console.error(`▶ putting the placeholder back on production for ${project}`);
  const out = deployPlaceholder(project, scope, { create: false });
  const res = await runChecks({ previewUrl: `https://${out.url}/`, productionUrls: productionUrlsFor(project, out), secret: null });
  const prod = res.checks.filter((c) => c.name.startsWith("anonymous production"));
  for (const c of prod) console.error(`  ${c.pass ? "✓" : "✗"} ${c.name}: ${c.detail}`);
  return { project, privateAt: new Date().toISOString(), pass: prod.every((c) => c.pass) };
}

// ── CLI ──
const isMain = !!process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const [cmd, ...rest] = process.argv.slice(2);
  const args = parseArgs(rest);
  const scope = typeof args.scope === "string" ? args.scope : DEFAULT_SCOPE;
  const site = loadManifest()?.site;
  const project = typeof args.project === "string" ? args.project : site ? projectNameFor(site) : null;
  if (!project) {
    console.error("No --project and no manifest site to derive poc-<slug> from.");
    process.exit(1);
  }
  if (existsSync(".vercel")) console.error("  ! a .vercel/ folder exists here; it is gitignored, never commit it");
  let result;
  try {
    const buildEnv = typeof args.images === "string" ? { PIXELTWIN_IMAGES: args.images } : {};
    if (cmd === "preview") result = await deployPreview({ project, scope, buildEnv });
    else if (cmd === "check") {
      if (typeof args.preview !== "string") throw new Error("check needs --preview <url>");
      result = await checkPreview({ project, scope, previewUrl: args.preview });
    } else if (cmd === "publish") {
      if (!args["yes-public"]) throw new Error("publish makes the clone PUBLIC. Only on the user's explicit choice: add --yes-public.");
      result = await publish({ project, scope, buildEnv });
    } else if (cmd === "private") result = await makePrivate({ project, scope });
    else {
      console.error("Commands: preview | check --preview <url> | publish --yes-public | private");
      process.exit(1);
    }
  } catch (e) {
    console.error(`✗ ${e.message}`);
    process.exit(1);
  }
  console.log(JSON.stringify(result, null, 2));
  process.exit(result.pass === false ? 1 : 0);
}
