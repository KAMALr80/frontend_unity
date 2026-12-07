// Listing pages checked against the live site (https://unitywholesales.com/, 2026-12-07) and against the API:
// - menu: "Feature Product" opens /featured and "Best Sellers" opens /best-sellers (desktop and mobile menu);
// - /sale lists exactly the API's sale products (?on_sale=1), with the right count, or an honest empty state;
// - the brand filter of /featured, /best-sellers and /sale offers only brands with a product on that page, and a
//   ticked brand gives products;
// - /new is titled "New Arrivals" (it lists the newest products; it is not limited to this month);
// - no horizontal overflow at 360, 390, 768, 1280 and 1920; no console errors.
// --break=sale filters /sale in the browser as before (the old behaviour), --break=brands drops the page filter
// from the brand request, --break=nav rewrites the two menu links to /shop in the page: the matching checks must fail.
import { BASE, api, launch, context, watchErrors, hydrated, check, finish, breaking } from "./lib.mjs";

const browser = await launch();
const errors = [];

const pages = [
  { path: "/featured", flag: "featured", title: "Featured Products" },
  { path: "/best-sellers", flag: "best_seller", title: "Best Sellers" },
  { path: "/sale", flag: "on_sale", title: "Sale & clearance" },
];
const allBrands = new Set(((await api("/brands")).json?.data ?? []).map((b) => b.name));

async function sabotage(page) {
  if (breaking("brands")) {
    await page.route("**/api/brands?*", (route) => {
      const url = new URL(route.request().url());
      for (const k of ["featured", "best_seller", "on_sale"]) url.searchParams.delete(k);
      route.continue({ url: url.toString() });
    });
  }
  if (breaking("sale")) {
    await page.route("**/api/products?*", (route) => {
      const url = new URL(route.request().url());
      if (!url.searchParams.has("on_sale")) return route.continue();
      url.searchParams.delete("on_sale");
      route.continue({ url: url.toString() });
    });
  }
}

// 1. Lists, counts and brand filters at 1280 (sidebar visible).
for (const { path, flag, title } of pages) {
  const expected = await api(`/products?${flag}=1&per_page=48`);
  const expectedBrands = ((await api(`/brands?${flag}=1`)).json?.data ?? []).map((b) => b.name).sort();
  const ctx = await context(browser, { vp: "1280", images: false });
  const page = await ctx.newPage();
  watchErrors(page, errors);
  await sabotage(page);
  await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded", timeout: 180000 });
  await page.locator("main h1").first().waitFor({ timeout: 180000 });
  await page.waitForFunction(() => /\d[\d,]* SKUs|No products found/i.test(document.querySelector("main")?.innerText ?? ""), null, { timeout: 120000 });
  await page.waitForTimeout(2500); // brand list and rows settle
  const shown = await page.evaluate(() => {
    const main = document.querySelector("main");
    const text = main.innerText;
    const total = Number((text.match(/([\d,]+) SKUs/) ?? [, "-1"])[1].replace(/,/g, ""));
    const rows = new Set([...main.querySelectorAll('a[href^="/product/"]')].map((a) => a.getAttribute("href"))).size;
    // Only the Brand section (category names can be brand names too: BAGS, CANDY, JUUL …).
    const brandBox = main.querySelector('input[placeholder="Search brands…"]')?.nextElementSibling;
    const labels = brandBox ? [...brandBox.querySelectorAll("label")].map((l) => l.textContent.trim()) : [];
    return { h1: main.querySelector("h1")?.textContent.trim(), total, rows, empty: /No products found/i.test(text), labels };
  });
  const brandsShown = shown.labels.filter((l) => allBrands.has(l)).sort();
  const apiTotal = expected.json?.meta?.total ?? -1;
  check(`[1280] ${path} title`, shown.h1 === title, shown.h1);
  check(`[1280] ${path} count equals the API (?${flag}=1)`, shown.total === apiTotal || (apiTotal === 0 && shown.empty && shown.total <= 0), `page ${shown.total}, API ${apiTotal}`);
  check(`[1280] ${path} rows on page 1 equal the API`, apiTotal === 0 ? shown.empty : shown.rows === Math.min(apiTotal, 48), `rows ${shown.rows}, empty ${shown.empty}`);
  check(`[1280] ${path} brand filter = brands with a product here`, JSON.stringify(brandsShown) === JSON.stringify(expectedBrands), `${brandsShown.length} shown, ${expectedBrands.length} expected`);
  if (expectedBrands.length > 0) {
    const first = expectedBrands[0];
    await hydrated(page, "main label input[type=checkbox]");
    // click, not check(): the box is ticked once the URL has changed, which Playwright's check() does not wait for.
    const brandBox = page.locator('main input[placeholder="Search brands…"] + div');
    await brandBox.locator("label", { hasText: new RegExp(`^${first.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) }).first().click();
    await page.waitForFunction(() => /brand_id=/.test(location.search), null, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(2500);
    const after = await page.evaluate(() => ({ empty: /No products found/i.test(document.querySelector("main").innerText), rows: document.querySelectorAll('main a[href^="/product/"]').length }));
    check(`[1280] ${path} a brand from the filter gives products`, !after.empty && after.rows > 0, `${first}: ${after.rows} product links`);
  }
  await ctx.close();
}

// 2. /new title.
{
  const ctx = await context(browser, { vp: "1280", images: false });
  const page = await ctx.newPage();
  watchErrors(page, errors);
  await page.goto(`${BASE}/new`, { waitUntil: "domcontentloaded", timeout: 180000 });
  await page.locator("main h1").first().waitFor({ timeout: 180000 });
  const h1 = (await page.locator("main h1").first().textContent()).trim();
  check("[1280] /new is titled 'New Arrivals' (not 'this month')", h1 === "New Arrivals", h1);
  await ctx.close();
}

// 3. Menu links: desktop bar and mobile menu.
for (const vp of ["1280", "1920", "390", "360"]) {
  const ctx = await context(browser, { vp, images: false });
  const page = await ctx.newPage();
  watchErrors(page, errors);
  await sabotage(page);
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 180000 });
  await hydrated(page, "nav a[href]");
  if (Number(vp) < 1280) {
    await page.locator('button[aria-label*="menu" i]').first().click();
    await page.waitForTimeout(600);
  }
  // The menu comes from the server-rendered CMS settings, so the break rewrites the links in the page.
  if (breaking("nav")) await page.evaluate(() => document.querySelectorAll("nav a[href=\"/featured\"], nav a[href=\"/best-sellers\"]").forEach((a) => a.setAttribute("href", "/shop")));
  const hrefs = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll("nav a[href]")]
    .filter((a) => a.getBoundingClientRect().width > 0)
    .map((a) => [a.textContent.trim(), a.getAttribute("href")])));
  check(`[${vp}] menu: Feature Product → /featured, Best Sellers → /best-sellers`, hrefs["Feature Product"] === "/featured" && hrefs["Best Sellers"] === "/best-sellers", { "Feature Product": hrefs["Feature Product"], "Best Sellers": hrefs["Best Sellers"] });
  // Follow one: it opens the page, not the shop.
  await page.locator("nav a:visible", { hasText: /^Best Sellers$/ }).first().click();
  await page.waitForURL((u) => u.pathname !== "/", { timeout: 60000 }).catch(() => {});
  check(`[${vp}] menu: Best Sellers opens its page`, new URL(page.url()).pathname === "/best-sellers", new URL(page.url()).pathname);
  await ctx.close();
}

// 4. No horizontal overflow on the listing pages at every viewport (buyer, so steppers and prices are drawn).
for (const vp of ["360", "390", "768", "1280", "1920"]) {
  const ctx = await context(browser, { vp, auth: true, images: false });
  const page = await ctx.newPage();
  watchErrors(page, errors);
  const results = [];
  for (const path of ["/featured", "/best-sellers", "/sale", "/new"]) {
    await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded", timeout: 180000 });
    await page.waitForFunction(() => /\d[\d,]* SKUs|No products found/i.test(document.querySelector("main")?.innerText ?? ""), null, { timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(800);
    results.push(`${path} ${await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)}`);
  }
  check(`[${vp}] no horizontal overflow on the listing pages`, results.every((r) => Number(r.split(" ")[1]) <= 0), results.join(", "));
  await ctx.close();
}

check("no page or console errors", errors.length === 0, errors.slice(0, 5).join(" | "));
await browser.close();
finish();
