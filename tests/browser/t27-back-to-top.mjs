// #27 Back to top: never covers a quantity control, still works, keeps its place above the cart bar.
// Buyer account, /shop in list and grid view, at 360, 390 and 768. Selections made here are page state only
// (the shop's steppers do not write to the cart). --break=27 pins the button to the right corner to prove the
// overlap check fails when the defect is present.
import { BASE, OUT, launch, context, watchErrors, hydrated, check, finish, breaking } from "./lib.mjs";

const QTY = 'main button[aria-label="Increase quantity"], main button[aria-label="Decrease quantity"]';
const POSITIONS = Array.from({ length: 21 }, (_, i) => 700 + i * 175); // the audit's 21 positions: 700 … 4200

const browser = await launch();
const errors = [];

for (const vp of ["360", "390", "768"]) {
  for (const view of ["list", "grid"]) {
    const ctx = await context(browser, { vp, auth: true, images: false });
    const page = await ctx.newPage();
    watchErrors(page, errors);
    if (breaking("27")) await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style");
      s.textContent = "[data-back-to-top]{left:auto!important;right:12px!important}";
      document.head.append(s);
    }));
    await page.goto(`${BASE}/shop`, { waitUntil: "domcontentloaded", timeout: 180000 });
    await page.locator('main button[aria-label="Increase quantity"]').first().waitFor({ timeout: 180000 });
    await hydrated(page, "[data-back-to-top]");
    const viewButton = page.locator(`main button[aria-label="${view === "list" ? "List" : "Grid"} view"]`);
    await hydrated(page, `main button[aria-label="${view === "list" ? "List" : "Grid"} view"]`);
    await viewButton.click();
    await page.waitForFunction((v) => document.querySelector(`main button[aria-label="${v} view"]`)?.getAttribute("aria-pressed") === "true", view === "list" ? "List" : "Grid");
    await page.waitForTimeout(400);
    const tag = `[${vp} ${view}]`;

    // 1. The audit's 21 scroll positions: does any visible quantity control have the button on top of it?
    let covered = 0;
    let shown = 0;
    let besideNewsletter = 0;
    let coveredNewsletter = 0;
    const sides = new Set();
    let example = null;
    for (const y of POSITIONS) {
      await page.evaluate((y) => window.scrollTo(0, y), y);
      await page.waitForTimeout(150);
      const r = await page.evaluate((sel) => {
        const top = document.querySelector("[data-back-to-top]");
        const hits = [...document.querySelectorAll(sel)].filter((b) => {
          const r = b.getBoundingClientRect();
          if (r.width === 0 || r.top < 0 || r.bottom > innerHeight) return false;
          // centre and four inner corners: any of them landing on the button means taps there are lost
          return [[r.left + r.width / 2, r.top + r.height / 2], [r.left + 2, r.top + 2], [r.right - 2, r.top + 2], [r.left + 2, r.bottom - 2], [r.right - 2, r.bottom - 2]]
            .some(([x, y]) => top.contains(document.elementFromPoint(x, y)));
        });
        // The footer's newsletter form spans the width on phones: while it passes the button's row there is no free
        // corner, so the button steps aside (expected) and must never be on top of the field or "Sign up".
        const a = top.getBoundingClientRect();
        const nl = document.querySelector("[data-newsletter-form]")?.getBoundingClientRect();
        const nlRow = !!nl && nl.top < a.bottom + 4 && nl.bottom > a.top - 4;
        const nlCovered = top.dataset.backToTop === "visible" && [...document.querySelectorAll("[data-newsletter-form] :is(button, input)")].some((el) => {
          const c = el.getBoundingClientRect();
          return a.left < c.right && a.right > c.left && a.top < c.bottom && a.bottom > c.top;
        });
        return { covered: hits.length, state: top.dataset.backToTop, side: top.dataset.backToTopSide, overflow: document.documentElement.scrollWidth - innerWidth, nlRow, nlCovered };
      }, QTY);
      if (r.covered) { covered++; example ??= { y, ...r }; }
      if (r.state === "visible") { shown++; sides.add(r.side); }
      else if (r.nlRow) besideNewsletter++;
      if (r.nlCovered) coveredNewsletter++;
    }
    check(`${tag} #27 button over a quantity control`, covered === 0, `${covered} of ${POSITIONS.length} positions${example ? `, e.g. ${JSON.stringify(example)}` : ""}`);
    check(`${tag} #27 button available while scrolled`, shown + besideNewsletter === POSITIONS.length, `shown at ${shown} of ${POSITIONS.length}${besideNewsletter ? ` (stepped aside for the newsletter form at ${besideNewsletter})` : ""}, corner(s): ${[...sides].join(", ") || "none"}`);
    check(`${tag} #4 button never over the newsletter field or button`, coveredNewsletter === 0, `${coveredNewsletter} of ${POSITIONS.length} positions`);

    // 2. Real taps on the "+" closest to the bottom corners (where the button lives): the quantity goes up and the
    //    page stays where it was.
    let tapsOk = 0;
    const tapResults = [];
    for (const y of [1400, 2450, 3500, 1925, 2975, 3150]) {
      if (tapsOk === 3) break; // three real taps are enough; extra positions cover screens with no enabled "+"
      await page.evaluate((y) => window.scrollTo(0, y), y);
      await page.waitForTimeout(200);
      const target = await page.evaluate(() => {
        const plus = [...document.querySelectorAll('main button[aria-label="Increase quantity"]:not(:disabled)')]
          .map((b, i) => ({ i, r: b.getBoundingClientRect() }))
          .filter(({ r }) => r.width > 0 && r.top >= 0 && r.bottom <= innerHeight - 80);
        plus.sort((a, b) => b.r.bottom - a.r.bottom); // lowest on screen = nearest the button's height
        const t = plus[0];
        return t ? { i: t.i, x: t.r.left + t.r.width / 2, y: t.r.top + t.r.height / 2 } : null;
      });
      if (!target) { tapResults.push(`${y}: no + in view`); continue; }
      const readQty = () => page.evaluate((i) => document.querySelectorAll('main button[aria-label="Increase quantity"]:not(:disabled)')[i]?.previousElementSibling?.textContent?.trim(), target.i);
      const before = Number(await readQty());
      const scrollBefore = await page.evaluate(() => Math.round(window.scrollY));
      if (vp === "768") await page.mouse.click(target.x, target.y); else await page.touchscreen.tap(target.x, target.y);
      await page.waitForTimeout(500);
      const after = Number(await readQty());
      const scrollAfter = await page.evaluate(() => Math.round(window.scrollY));
      const ok = after === before + 1 && Math.abs(scrollAfter - scrollBefore) < 5;
      if (ok) tapsOk++;
      tapResults.push(`${y}: qty ${before}→${after}, scrollY ${scrollBefore}→${scrollAfter}`);
    }
    check(`${tag} #27 tapping a "+" near the corner adds one`, tapsOk === 3, tapResults.join("; "));

    // 3. Back to top: 16px above the cart bar, no horizontal overflow, scrolls to the top and moves focus there.
    await page.evaluate(() => window.scrollTo(0, 2000));
    await page.waitForTimeout(300);
    const geo = await page.evaluate(() => {
      const btn = document.querySelector("[data-back-to-top]").getBoundingClientRect();
      const bar = [...document.querySelectorAll("body div")].find((d) => getComputedStyle(d).position === "fixed" && d.offsetHeight > 30 && Math.abs(d.getBoundingClientRect().bottom - innerHeight) < 2);
      return { gap: bar ? Math.round(bar.getBoundingClientRect().top - btn.bottom) : null, overflow: document.documentElement.scrollWidth - innerWidth };
    });
    check(`${tag} #27 16px gap above the cart bar`, geo.gap === 16, `gap ${geo.gap}px`);
    check(`${tag} #26 no horizontal overflow`, geo.overflow <= 0, `${geo.overflow}px`);
    const button = page.locator("[data-back-to-top]");
    if (vp === "768") await button.click(); else await button.tap();
    await page.waitForFunction(() => window.scrollY === 0, null, { timeout: 5000 }).catch(() => {});
    const end = await page.evaluate(() => ({ y: Math.round(window.scrollY), focus: document.activeElement?.id, state: document.querySelector("[data-back-to-top]").dataset.backToTop }));
    check(`${tag} #27 Back to top scrolls up and moves focus`, end.y === 0 && end.focus === "page-top" && end.state === "hidden", end);

    if (vp === "360" && view === "list") {
      await page.evaluate(() => window.scrollTo(0, 2450));
      await page.waitForTimeout(300);
      await page.screenshot({ caret: "initial", path: `${OUT}/t27-360-list.png` });
      // Stacking: with the mobile menu open, the menu covers the button.
      await page.locator('button[aria-label*="menu" i]').first().click();
      await page.waitForTimeout(600);
      const onTop = await page.evaluate(() => {
        const b = document.querySelector("[data-back-to-top]");
        const r = b.getBoundingClientRect();
        return b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
      });
      check(`${tag} #27 mobile menu covers the button`, !onTop, onTop ? "button on top of the menu" : "menu on top");
      await page.keyboard.press("Escape");
    }
    if (vp === "360" && view === "grid") {
      await page.evaluate(() => window.scrollTo(0, 2450));
      await page.waitForTimeout(300);
      await page.screenshot({ caret: "initial", path: `${OUT}/t27-360-grid.png` });
    }
    // Leave the shop in list view (the choice is remembered).
    if (view === "grid") await page.locator('main button[aria-label="List view"]').click();
    await ctx.close();
  }
}

// 4. Reduced motion: the jump is immediate.
{
  const ctx = await context(browser, { vp: "390", auth: true, images: false });
  const page = await ctx.newPage();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${BASE}/shop`, { waitUntil: "domcontentloaded", timeout: 180000 });
  await page.locator('main button[aria-label="Increase quantity"]').first().waitFor({ timeout: 180000 });
  await hydrated(page, "[data-back-to-top]");
  await page.evaluate(() => window.scrollTo(0, 2000));
  await page.waitForTimeout(300);
  await page.locator("[data-back-to-top]").tap();
  await page.waitForTimeout(60);
  const y = await page.evaluate(() => Math.round(window.scrollY));
  check("[390] #27 reduced motion: immediate jump to the top", y === 0, `scrollY ${y} after 60ms`);
  await ctx.close();
}

check("no page or console errors", errors.length === 0, errors.slice(0, 5).join(" | "));
await browser.close();
finish();
