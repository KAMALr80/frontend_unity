// Phase 1 checks at 390 (buyer): #18 add from home, #2 cart bar never covers the footer (on /shop), #29 mobile menu above the
// cart bar, #26 shop toolbar fits, #5 no category wall on /new, #24 cart shipping wording.
// Replaces the old phase1/phase1b probes; #2 now asserts against the cart bar itself (the old probe sampled the
// home page footer, where there is no cart bar, and printed "COVERED by undefined" without failing).
// --break=2 removes the space reserved for the cart bar, so the footer ends up underneath it.
import { BASE, OUT, api, launch, context, watchErrors, hydrated, lastToast, check, finish, breaking, validToken } from "./lib.mjs";

const token = await validToken();
await api("/cart", { method: "DELETE", token });

const browser = await launch();
const errors = [];
const ctx = await context(browser, { vp: "390", auth: true, images: false });
const page = await ctx.newPage();
watchErrors(page, errors);
if (breaking("2")) await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
  const s = document.createElement("style");
  s.textContent = "body{padding-bottom:0!important}";
  document.head.append(s);
}));

/** The fixed cart bar: full width, pinned to the bottom of the screen. */
const cartBar = () => [...document.querySelectorAll("body div")].find((d) => {
  const r = d.getBoundingClientRect();
  return getComputedStyle(d).position === "fixed" && r.height > 30 && Math.abs(r.bottom - innerHeight) < 2 && r.width >= innerWidth - 1;
});

// #18 add to cart from the home page shows a confirmation.
await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 180000 });
const add = page.locator('main button[title="Add to Cart"]:not([disabled])').first();
await add.waitFor({ timeout: 180000 });
await hydrated(page, 'main button[title="Add to Cart"]');
await add.scrollIntoViewIfNeeded();
await add.click();
const toast = await lastToast(page);
check("#18 home: Add to cart confirms", !!toast && /cart/i.test(toast), toast ?? "no toast");

// #2 the cart bar reserves its height and the footer ends above it. The bar is shown on browse pages and the
// product page (not on the home page), so this runs on /shop.
await page.goto(`${BASE}/shop`, { waitUntil: "domcontentloaded", timeout: 180000 });
await page.locator('main button[aria-label="Increase quantity"]').first().waitFor({ timeout: 180000 });
await page.waitForFunction(`!!(${cartBar})()`, null, { timeout: 30000 }).catch(() => {});
await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
await page.waitForTimeout(700);
const reserve = await page.evaluate((find) => {
  const bar = (0, eval)(find)();
  if (!bar) return null;
  const barTop = bar.getBoundingClientRect().top;
  const footer = document.querySelector("footer").getBoundingClientRect();
  // Points along the footer's bottom edge: none may land inside the bar (Back to top is skipped on purpose).
  const y = Math.min(footer.bottom, innerHeight) - 4;
  const samples = [0.1, 0.3, 0.5, 0.7, 0.9].map((f) => document.elementFromPoint(innerWidth * f, y)).filter((el) => el && !el.closest("[data-back-to-top]"));
  return {
    barHeight: Math.round(bar.getBoundingClientRect().height),
    bodyPadding: Math.round(parseFloat(getComputedStyle(document.body).paddingBottom)),
    footerBottom: Math.round(footer.bottom),
    barTop: Math.round(barTop),
    footerPointsUnderBar: samples.filter((el) => bar.contains(el)).length,
  };
}, `(${cartBar})`);
check("#2 cart bar present after adding", !!reserve, reserve ? `bar ${reserve.barHeight}px` : "no cart bar");
if (reserve) {
  check("#2 page reserves the cart bar's height", reserve.bodyPadding === reserve.barHeight, `body padding ${reserve.bodyPadding}px, bar ${reserve.barHeight}px`);
  check("#2 footer ends above the cart bar", reserve.footerBottom <= reserve.barTop + 1 && reserve.footerPointsUnderBar === 0, reserve);
}
await page.screenshot({ caret: "initial", path: `${OUT}/phase1-shop-bottom.png` });

// #29 with the mobile menu open, the menu (not the cart bar) is on top at the bar's position.
await page.evaluate(() => window.scrollTo(0, 0));
await page.locator('button[aria-label*="menu" i]').first().click();
await page.waitForTimeout(700);
const onTop = await page.evaluate(() => {
  const el = document.elementFromPoint(innerWidth / 2, innerHeight - 20);
  return el?.closest("nav") ? "NAV" : (el?.tagName ?? "nothing");
});
check("#29 mobile menu covers the cart bar", onTop === "NAV", `element on top: ${onTop}`);
await page.keyboard.press("Escape");

// #26 the shop toolbar fits the phone.
await page.goto(`${BASE}/shop`, { waitUntil: "domcontentloaded", timeout: 180000 });
await page.locator('main select[aria-label="Sort products"]').waitFor({ timeout: 180000 });
const shop = await page.evaluate(() => {
  const s = document.querySelector('main select[aria-label="Sort products"]').getBoundingClientRect();
  return { overflow: document.documentElement.scrollWidth - innerWidth, sortLeft: Math.round(s.left), sortRight: Math.round(s.right), vw: innerWidth };
});
check("#26 /shop: no horizontal overflow, sort inside the screen", shop.overflow <= 0 && shop.sortLeft >= 0 && shop.sortRight <= shop.vw, shop);

// #5 New Arrivals has no wall of category links.
await page.goto(`${BASE}/new`, { waitUntil: "domcontentloaded", timeout: 180000 });
await page.locator("main").waitFor();
await page.waitForTimeout(2500);
const pills = await page.locator('main a[href^="/category/"]').count();
check("#5 /new: no category pill links", pills === 0, `${pills} links`);

// #24 cart summary: shipping says "At checkout", never "TBD".
await page.goto(`${BASE}/cart`, { waitUntil: "domcontentloaded", timeout: 180000 });
await page.getByText("At checkout").first().waitFor({ timeout: 60000 }).catch(() => {});
const summary = await page.locator("main").textContent();
check("#24 cart: shipping 'At checkout', no 'TBD'", /At checkout/.test(summary) && !/\bTBD\b/i.test(summary), (summary.match(/Shipping.{0,30}/) ?? ["no shipping row"])[0]);

check("no page or console errors", errors.length === 0, errors.slice(0, 5).join(" | "));
await browser.close();
await api("/cart", { method: "DELETE", token });
finish();
