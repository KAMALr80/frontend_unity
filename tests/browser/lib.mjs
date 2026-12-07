// Shared helpers for the browser QA scripts. Local stack only: never point these at production.
//
// Configuration (environment variables, all optional):
//   QA_BASE       storefront URL          (default http://localhost:3000)
//   QA_API        Gateway API URL         (default http://127.0.0.1:8000/api)
//   QA_CHROME     Chrome executable       (default the usual Windows install path)
//   QA_STATE_DIR  folder holding token.txt (the local QA buyer's API token) and qa_pw.txt (default ./.qa)
//   QA_OUT        folder for screenshots  (default <QA_STATE_DIR>/output)
//
// Every check prints PASS or FAIL; finish() exits with code 1 when any check failed.
// Pass --break=<id> to break one behaviour inside the browser on purpose (CSS/DOM only, no code change) and confirm
// the matching check fails: a probe that cannot fail proves nothing.
import { chromium } from "playwright-core";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
export const BASE = process.env.QA_BASE ?? "http://localhost:3000";
export const API = process.env.QA_API ?? "http://127.0.0.1:8000/api";
const STATE = process.env.QA_STATE_DIR ?? path.join(here, ".qa");
export const OUT = process.env.QA_OUT ?? path.join(STATE, "output");
mkdirSync(OUT, { recursive: true });

if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?/.test(BASE) || !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?/.test(API)) {
  console.error("These checks change cart data and use a QA account: run them against the local stack only.");
  process.exit(2);
}

export const QA_EMAIL = "qa.buyer@example.test";
export const TOKEN = () => readFileSync(path.join(STATE, "token.txt"), "utf8").trim();
export const saveToken = (token) => writeFileSync(path.join(STATE, "token.txt"), token);
export const QA_PW = () => readFileSync(path.join(STATE, "qa_pw.txt"), "utf8").trim();

export const VIEWPORTS = { "360": [360, 800], "390": [390, 844], "768": [768, 1024], "1280": [1280, 800], "1920": [1920, 1080] };

/** The behaviour to break on purpose (--break=<id>), or null for a normal run. */
export const BREAK = process.argv.find((a) => a.startsWith("--break="))?.slice("--break=".length) ?? null;
export const breaking = (id) => BREAK === id;

export async function launch() {
  return chromium.launch({ executablePath: process.env.QA_CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe" });
}

/** A browser context at a named viewport; phones get touch. images:false skips image downloads (faster, steadier). */
export async function context(browser, { vp = "1280", auth = false, images = true } = {}) {
  const [width, height] = VIEWPORTS[vp];
  const mobile = width < 768;
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
  if (!images) await ctx.route((url) => /\/api\/media\/|\/storage\/|\.(webp|png|jpe?g|gif)$/.test(url.pathname), (r) => r.abort());
  if (auth) await ctx.addInitScript((tok) => localStorage.setItem("auth_token", tok), await validToken());
  return ctx;
}

/** Collects page errors and console errors (resource 404s and dev-server noise excluded). */
export function watchErrors(page, bucket) {
  page.on("pageerror", (e) => bucket.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !/Failed to load resource|favicon|hot-update|webpack-hmr|_next\/static/.test(m.text())) bucket.push(`console: ${m.text().slice(0, 300)}`);
  });
}

/** Waits until React has hydrated the element (a click before that does nothing). */
export async function hydrated(page, selector, timeout = 180000) {
  await page.waitForFunction((sel) => {
    const el = document.querySelector(sel);
    return !!el && Object.keys(el).some((k) => k.startsWith("__reactProps"));
  }, selector, { timeout });
}

export async function api(pathname, { method = "GET", body, token } = {}) {
  const r = await fetch(`${API}${pathname}`, {
    method,
    headers: { Accept: "application/json", "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try { json = await r.json(); } catch { /* empty body */ }
  return { status: r.status, json };
}

let cachedToken = null;
/** The QA buyer's token; signs in again (and saves the new token) when the saved one has expired. */
export async function validToken() {
  if (cachedToken) return cachedToken;
  let token = TOKEN();
  if ((await api("/users/me", { token })).status !== 200) {
    const login = await api("/auth/login", { method: "POST", body: { email: QA_EMAIL, password: QA_PW() } });
    if (login.status !== 200) throw new Error(`QA account sign-in failed (${login.status})`);
    token = login.json.access_token;
    saveToken(token);
  }
  cachedToken = token;
  return token;
}

/** The newest toast's text, or null when none appears in time. */
export async function lastToast(page, timeout = 15000) {
  const t = page.locator("[data-toast-region] > div").last();
  try { await t.waitFor({ timeout }); return (await t.innerText()).trim(); } catch { return null; }
}

let failures = 0;
let checks = 0;
/** Records one explicit result. detail is printed either way so a PASS can be read, not just trusted. */
export function check(label, ok, detail = "") {
  checks++;
  if (!ok) failures++;
  const text = typeof detail === "string" ? detail : JSON.stringify(detail);
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${text ? `  — ${text}` : ""}`);
  return ok;
}

/** Prints the totals and exits: 0 only when every check passed (and at least one ran). */
export function finish() {
  const ok = failures === 0 && checks > 0;
  console.log(`\nRESULT ${ok ? "ALL PASS" : "FAILED"}: ${checks - failures}/${checks} checks passed${BREAK ? ` (with --break=${BREAK})` : ""}`);
  process.exit(ok ? 0 : 1);
}
