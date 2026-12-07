// Hydration watch: first loads in fresh browser contexts (no cache, no warm React tree), guest and buyer, with and
// without images, at 390 / 1280 / 1920, on the pages where the header warning was seen (Phase 4 audit: twice at
// 1920, header attribute mismatch, never reproduced). Any hydration warning fails the run, and its complete text
// (React's attribute diff included) is written to <QA_OUT>/hydration-full.log for diagnosis.
// --rounds=<n> repeats the whole set (default 1). --break=hydration renders a server/client difference on purpose
// (a header attribute changed before React hydrates) to prove a mismatch is caught.
import { appendFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { BASE, OUT, launch, context, hydrated, check, finish, breaking } from "./lib.mjs";

const ROUNDS = Number(process.argv.find((a) => a.startsWith("--rounds="))?.split("=")[1] ?? 1);
const PAGES = ["/", "/shop", "/new", "/featured", "/best-sellers", "/sale", "/product/41", "/product/16608", "/contact", "/cart"];
const FULL_LOG = path.join(OUT, "hydration-full.log");
writeFileSync(FULL_LOG, "");

const browser = await launch();
let loads = 0;
const warnings = [];
for (let round = 1; round <= ROUNDS; round++) {
  for (const images of [true, false]) {
    for (const vp of ["390", "1280", "1920"]) {
      for (const auth of [false, true]) {
        for (const pathname of PAGES) {
          const ctx = await context(browser, { vp, auth, images });
          const page = await ctx.newPage();
          const seen = [];
          page.on("console", (m) => { if (/hydrat|didn't match|did not match/i.test(m.text())) seen.push(m.text()); });
          page.on("pageerror", (e) => { if (/hydrat/i.test(e.message)) seen.push(e.message); });
          if (breaking("hydration")) await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => document.querySelector("header")?.setAttribute("class", "bg-black text-white qa-mismatch")));
          await page.goto(`${BASE}${pathname}`, { waitUntil: "load", timeout: 180000 });
          await hydrated(page, "header a[href='/cart']").catch(() => seen.push("header never hydrated"));
          await page.waitForTimeout(800); // React reports mismatches right after hydrating
          loads++;
          if (seen.length) {
            const where = `round ${round} ${vp} ${auth ? "buyer" : "guest"} images:${images} ${pathname}`;
            warnings.push(where);
            appendFileSync(FULL_LOG, `=== ${where}\n${seen.join("\n---\n")}\n\n`);
          }
          await ctx.close();
        }
      }
    }
  }
}
await browser.close();
check(`no hydration warnings in ${loads} first loads`, warnings.length === 0, warnings.length ? `${warnings.length} with warnings (full text in ${FULL_LOG}): ${warnings.slice(0, 5).join("; ")}` : "");
finish();
