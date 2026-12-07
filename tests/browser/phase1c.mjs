// Phase 1 checks, part 2: #12 and #3 pointer cursors, #18 product quantity starts at 1 (it is a counter, not an
// input), #21 subtotal, #18/#20 add toast, #22 "+ Add variant" only on grouped lines and the right remove labels,
// #23 remove toast, #25 checkout wording before an address is chosen.
// Text is read with textContent and compared without regard to case: the cart shows these labels in uppercase
// through CSS, which is what broke the old #22 probe.
// --break=3 sets a default cursor on the newsletter button, --break=18 removes the product page quantity counter,
// --break=22 copies "+ Add variant" onto the single product's line.
import { BASE, OUT, api, launch, context, watchErrors, hydrated, lastToast, check, finish, breaking, validToken } from "./lib.mjs";

const token = await validToken();
await api("/cart", { method: "DELETE", token });
const seeded = await api("/cart/items", { method: "POST", token, body: { product_id: 5, quantity: 1 } }); // a variant of grouped product 4

const browser = await launch();
const errors = [];

// #12 and #3 as a guest at 1280 and 360: register button and the footer's newsletter button show a pointer.
for (const vp of ["1280", "360"]) {
  const ctx = await context(browser, { vp, images: false });
  const page = await ctx.newPage();
  watchErrors(page, errors);
  if (breaking("3")) await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
    const s = document.createElement("style");
    s.textContent = "[data-newsletter-form] button{cursor:default!important}";
    document.head.append(s);
  }));
  await page.goto(`${BASE}/register`, { waitUntil: "domcontentloaded", timeout: 180000 });
  const submit = page.locator('main button[type="submit"]');
  await submit.waitFor({ timeout: 180000 });
  check(`[${vp}] #12 register button cursor`, (await submit.evaluate((b) => getComputedStyle(b).cursor)) === "pointer", await submit.evaluate((b) => getComputedStyle(b).cursor));
  // /register has no footer; the newsletter form is in the footer of the regular pages.
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 180000 });
  const newsletter = page.locator('footer [data-newsletter-form] button[type="submit"]');
  const found = await newsletter.waitFor({ timeout: 180000 }).then(() => true, () => false);
  const cursor = found ? await newsletter.evaluate((b) => getComputedStyle(b).cursor) : "button not found";
  check(`[${vp}] #3 newsletter button cursor`, cursor === "pointer", cursor);
  await ctx.close();
}

const ctx = await context(browser, { vp: "360", auth: true, images: false });
const page = await ctx.newPage();
watchErrors(page, errors);

// #18 product page quantity starts at 1, "−" disabled at the minimum; #21 subtotal; #18/#20 add toast.
await page.goto(`${BASE}/product/41`, { waitUntil: "domcontentloaded", timeout: 180000 });
await page.locator('main button[title="Add to Cart"]').first().waitFor({ timeout: 180000 });
await hydrated(page, 'main button[title="Add to Cart"]');
if (breaking("18")) await page.evaluate(() => document.querySelector('main button[aria-label="Decrease quantity"]')?.parentElement?.remove());
const stepper = await page.evaluate(() => {
  const minus = document.querySelector('main button[aria-label="Decrease quantity"]');
  if (!minus) return null;
  return { value: minus.nextElementSibling?.textContent?.trim(), minusDisabled: minus.disabled };
});
check("#18 product quantity starts at 1", stepper?.value === "1", stepper ?? "quantity counter not found");
check("#18 '−' disabled at the minimum", stepper?.minusDisabled === true, stepper ?? "quantity counter not found");
const subtotal = await page.locator("main").getByText(/Subtotal ·/).first().textContent().catch(() => null);
check("#21 subtotal line", !!subtotal && /Subtotal · 1 × \$\d/.test(subtotal), subtotal ?? "not found");
await page.locator('main button[title="Add to Cart"]').first().click();
const addToast = await lastToast(page);
check("#18/#20 product page add confirms", !!addToast && /cart/i.test(addToast), addToast ?? "no toast");
await page.screenshot({ caret: "initial", path: `${OUT}/phase1c-product.png` });

// #22 cart with one grouped line (variant 5) and one single product (41).
await page.goto(`${BASE}/cart`, { waitUntil: "domcontentloaded", timeout: 180000 });
await page.locator('main button[title="Remove this product"]').first().waitFor({ timeout: 180000 });
await hydrated(page, 'main button[title="Remove this product"]');
if (breaking("22")) await page.evaluate(() => {
  const addVariant = [...document.querySelectorAll("main a")].find((a) => /\+\s*add variant/i.test(a.textContent));
  const single = document.querySelector('main button[title="Remove this product"]');
  if (addVariant && single) single.before(addVariant.cloneNode(true));
});
const cart = await page.evaluate(() => {
  const norm = (el) => el.textContent.replace(/\s+/g, " ").trim().toLowerCase();
  return {
    addVariant: [...document.querySelectorAll("main a, main button")].filter((el) => norm(el) === "+ add variant").length,
    removeLabels: [...document.querySelectorAll("main button")].map(norm).filter((t) => t === "remove" || t === "remove group").sort(),
  };
});
check("#22 '+ Add variant' only on the grouped line", seeded.status < 300 && cart.addVariant === 1, `${cart.addVariant} shown (seed ${seeded.status})`);
check("#22 remove labels 'Remove group' and 'Remove'", JSON.stringify(cart.removeLabels) === JSON.stringify(["remove", "remove group"]), cart.removeLabels);
await page.screenshot({ caret: "initial", path: `${OUT}/phase1c-cart.png`, fullPage: true });

// #23 removing a product confirms it.
await page.locator('main button[title="Remove this product"]').first().click();
const removeToast = await lastToast(page);
check("#23 remove confirms", !!removeToast && /removed/i.test(removeToast), removeToast ?? "no toast");

// #25 checkout, no address chosen yet: shipping and tax say "Select an address", never "TBD".
await page.goto(`${BASE}/checkout`, { waitUntil: "domcontentloaded", timeout: 180000 });
await page.getByText("Select an address").first().waitFor({ timeout: 60000 }).catch(() => {});
const checkout = await page.locator("main").textContent();
const selects = (checkout.match(/Select an address/g) ?? []).length;
check("#25 checkout: 'Select an address' for shipping and tax, no 'TBD'", selects >= 2 && !/\bTBD\b/i.test(checkout), `${selects}× "Select an address"`);

check("no page or console errors", errors.length === 0, errors.slice(0, 5).join(" | "));
await browser.close();
await api("/cart", { method: "DELETE", token });
finish();
