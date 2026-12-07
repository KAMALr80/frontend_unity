// #28 product/category rails: mouse drag scrolls and snaps without opening a product (1280, 1920); wheel still
// scrolls; a plain click opens the product; a touch swipe on a phone scrolls (390) and a tap opens the product.
// The touch swipe uses real touch events (Input.dispatchTouchEvent). The old probe used a synthetic scroll gesture
// that did not move the rail in headless Chrome and printed "0 → 0" without failing.
// --break=28 turns off the rail's native sideways scrolling: the touch swipe and wheel checks must fail (the mouse
// drag is scripted and still moves the rail, so it keeps passing).
import { BASE, launch, context, watchErrors, hydrated, check, finish, breaking } from "./lib.mjs";

const TRACK = "section .category-track";
const browser = await launch();
const errors = [];
const sabotage = (page) => page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
  const s = document.createElement("style");
  s.textContent = ".category-track{overflow-x:hidden!important;touch-action:none!important}";
  document.head.append(s);
}));

async function openHome(ctx) {
  const page = await ctx.newPage();
  watchErrors(page, errors);
  if (breaking("28")) await sabotage(page);
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 180000 });
  await hydrated(page, TRACK);
  const track = page.locator(TRACK).first();
  await track.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  return { page, track, scrollLeft: () => track.evaluate((t) => Math.round(t.scrollLeft)) };
}

for (const vp of ["1280", "1920"]) {
  const ctx = await context(browser, { vp, images: false });
  const { page, track, scrollLeft } = await openHome(ctx);
  const box = await track.boundingBox();
  const y = box.y + box.height * 0.4;
  const cardW = await track.evaluate((t) => t.firstElementChild.getBoundingClientRect().width);
  const url0 = page.url();

  // Drag 2.5 cards to the left, starting on a card (over its link).
  await page.mouse.move(box.x + box.width * 0.7, y);
  await page.mouse.down();
  for (let i = 1; i <= 15; i++) await page.mouse.move(box.x + box.width * 0.7 - (cardW * 2.5 * i) / 15, y);
  await page.mouse.up();
  await page.waitForTimeout(900);
  const after = await scrollLeft();
  const snapped = Math.abs(after / cardW - Math.round(after / cardW)) < 0.03;
  check(`[${vp}] #28 mouse drag scrolls the rail and snaps to a card`, after > cardW && snapped, `scrollLeft ${after}, card ${Math.round(cardW)}px`);
  check(`[${vp}] #28 drag does not open a product or select text`, page.url() === url0 && (await page.evaluate(() => getSelection().toString())) === "", page.url());

  // Wheel / trackpad sideways scroll still works.
  const beforeWheel = await scrollLeft();
  await page.mouse.move(box.x + box.width / 2, y);
  await page.mouse.wheel(cardW, 0);
  await page.waitForTimeout(900);
  const afterWheel = await scrollLeft();
  check(`[${vp}] #28 wheel scrolls the rail`, afterWheel !== beforeWheel, `${beforeWheel} → ${afterWheel}`);

  // A plain click on a product in the rail opens it.
  const link = track.locator("a[href]").first();
  await link.scrollIntoViewIfNeeded();
  const lb = await link.boundingBox();
  const target = await link.getAttribute("href");
  await page.mouse.click(lb.x + lb.width / 2, lb.y + Math.min(lb.height / 2, 40));
  const opened = await page.waitForURL((u) => u.pathname === target, { timeout: 60000 }).then(() => true, () => false);
  check(`[${vp}] #28 plain click opens the item`, opened, `${target} → ${new URL(page.url()).pathname}`);
  await ctx.close();
}

// Touch swipe on a phone with real touch events, then a tap opens the item.
{
  const ctx = await context(browser, { vp: "390", images: false });
  const { page, track, scrollLeft } = await openHome(ctx);
  const box = await track.boundingBox();
  const url0 = page.url();
  const cdp = await ctx.newCDPSession(page);
  const x0 = Math.round(box.x + box.width * 0.85);
  const y = Math.round(box.y + 60);
  const before = await scrollLeft();
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x0, y }] });
  for (let i = 1; i <= 12; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x0 - i * 22, y }] });
    await page.waitForTimeout(16);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(1500);
  const after = await scrollLeft();
  check("[390] #28 touch swipe scrolls the rail", after - before >= 100 && page.url() === url0, `scrollLeft ${before} → ${after}`);

  const links = track.locator("a[href]");
  let tapped = null;
  for (let i = 0; i < (await links.count()); i++) {
    const bb = await links.nth(i).boundingBox();
    if (bb && bb.x >= 0 && bb.x + bb.width <= 390) { tapped = { href: await links.nth(i).getAttribute("href"), bb }; break; }
  }
  if (tapped) {
    await page.touchscreen.tap(tapped.bb.x + tapped.bb.width / 2, tapped.bb.y + 30);
    const opened = await page.waitForURL((u) => u.pathname === tapped.href, { timeout: 60000 }).then(() => true, () => false);
    check("[390] #28 tap opens the item", opened, `${tapped.href} → ${new URL(page.url()).pathname}`);
  } else check("[390] #28 tap opens the item", false, "no item fully on screen");
  await ctx.close();
}

check("no page or console errors", errors.length === 0, errors.slice(0, 5).join(" | "));
await browser.close();
finish();
