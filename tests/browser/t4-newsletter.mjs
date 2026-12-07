// #4 Newsletter sign-up, against the local Gateway: a real sign-up at 360, 390, 768 and 1280 (stored lower-cased),
// the same answer for an address already on the list, a field error for a malformed address, the server's own
// message for an address it rejects, a storage failure (simulated 503), the rate limit (simulated 429), a very long
// message, and one request for a double click. Every notification must be visible: inside the viewport, on top of
// everything at its centre, announced (status / alert in a polite live region). No console or hydration errors.
//
// It adds rows to the LOCAL newsletter_subscribers table, all named qa-t4-<run>-…@example.test (see README).
// --break=4 hides the toast region, so every "notification visible" check must fail.
import { BASE, OUT, launch, context, watchErrors, hydrated, check, finish, breaking } from "./lib.mjs";

const run = Date.now();
const browser = await launch();
const errors = [];
const FORM = "[data-newsletter-form]";

async function open(vp) {
  const ctx = await context(browser, { vp, images: false });
  const page = await ctx.newPage();
  watchErrors(page, errors);
  page.on("console", (m) => /hydrat/i.test(m.text()) && errors.push(`hydration: ${m.text().slice(0, 300)}`));
  if (breaking("4")) await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
    const s = document.createElement("style");
    s.textContent = "[data-toast-region]{display:none!important}";
    document.head.append(s);
  }));
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 180000 });
  await hydrated(page, `${FORM} button[type=submit]`);
  await page.locator(FORM).scrollIntoViewIfNeeded();
  return { ctx, page };
}

/** Submits and returns what the visitor sees: the inline line, the field error and the newest toast. */
async function submit(page, email) {
  await page.locator("[data-toast-region] button").evaluateAll((bs) => bs.forEach((b) => b.click()));
  await page.fill("#newsletter-email", email);
  await page.click(`${FORM} button[type=submit]`);
  await page.waitForFunction(() => {
    const s = document.querySelector("#newsletter-status")?.dataset.newsletterStatus;
    return s === "subscribed" || s === "error" || !!document.querySelector("#newsletter-email-error");
  }, null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(300);
  return page.evaluate(() => {
    const t = [...document.querySelectorAll("[data-toast-region] > div")].at(-1);
    const r = t?.getBoundingClientRect();
    const visible = !!r && r.width > 0 && r.height > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight &&
      t.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    return {
      status: document.querySelector("#newsletter-status")?.dataset.newsletterStatus,
      inline: document.querySelector("#newsletter-status")?.textContent.trim(),
      fieldError: document.querySelector("#newsletter-email-error")?.textContent.trim() ?? null,
      value: document.querySelector("#newsletter-email").value,
      toast: t ? { text: t.textContent.trim(), role: t.getAttribute("role"), visible, live: t.parentElement.getAttribute("aria-live"), height: Math.round(r.height) } : null,
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  });
}

const okToast = (s, text, role) => !!s.toast && s.toast.visible && s.toast.role === role && s.toast.live === "polite" && s.toast.text === text;

// Real sign-ups: 4 viewports plus one duplicate = 5 requests, the per-minute limit. Everything else is simulated.
for (const vp of ["360", "390", "768", "1280"]) {
  const { ctx, page } = await open(vp);
  const address = `qa-t4-${run}-${vp}@example.test`;
  const s = await submit(page, `  ${address.toUpperCase()} `);
  check(`[${vp}] #4 sign-up confirmed by the server, notification visible`, s.status === "subscribed" && okToast(s, "Thank you, you're subscribed.", "status") && s.value === "", s);
  check(`[${vp}] #4 no horizontal overflow`, s.overflow <= 0, `${s.overflow}px`);
  await page.screenshot({ path: `${OUT}/t4-${vp}-subscribed.png`, caret: "initial" });

  if (vp === "390") {
    const dup = await submit(page, address);
    check("[390] #4 an address already on the list gets the same answer", dup.status === "subscribed" && okToast(dup, "Thank you, you're subscribed.", "status"), dup);

    const bad = await submit(page, "not-an-email");
    check("[390] #4 malformed address: field error, no request", bad.fieldError === "Enter a valid email address, like name@example.com." && bad.status === "invalid", bad);

    const mock = async (status, message) => page.route("**/api/newsletter/subscribe", (r) => r.fulfill({ status, contentType: "application/json", body: JSON.stringify({ message }) }));
    await mock(422, "Enter a valid email address, like name@example.com.");
    const rejected = await submit(page, `qa-t4-${run}-rejected@example.test`);
    check("[390] #4 address the server rejects: its message, as an alert", rejected.status === "error" && okToast(rejected, "Enter a valid email address, like name@example.com.", "alert"), rejected);
    await page.unroute("**/api/newsletter/subscribe");

    await mock(503, "We couldn't save your email address just now. Please try again in a moment.");
    const down = await submit(page, `qa-t4-${run}-down@example.test`);
    check("[390] #4 storage failure: no success, the server's message", down.status === "error" && okToast(down, "We couldn't save your email address just now. Please try again in a moment.", "alert"), down);
    await page.unroute("**/api/newsletter/subscribe");

    await mock(429, "Too Many Attempts.");
    const limited = await submit(page, `qa-t4-${run}-limited@example.test`);
    check("[390] #4 rate limit: a readable message", limited.status === "error" && okToast(limited, "Too many requests at once. Please wait a moment and try again.", "alert"), limited);
    await page.unroute("**/api/newsletter/subscribe");

    const long = "We couldn't save your email address just now. ".repeat(6).trim();
    await mock(503, long);
    const wrapped = await submit(page, `qa-t4-${run}-long@example.test`);
    check("[390] #4 a long message wraps inside a visible notification", okToast(wrapped, long, "alert") && wrapped.overflow <= 0, { height: wrapped.toast?.height, overflow: wrapped.overflow });
    await page.unroute("**/api/newsletter/subscribe");

    let posts = 0;
    await page.route("**/api/newsletter/subscribe", async (r) => {
      posts++;
      await new Promise((res) => setTimeout(res, 400));
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "subscribed", message: "Thank you, you're subscribed." }) });
    });
    await page.fill("#newsletter-email", `qa-t4-${run}-double@example.test`);
    await page.dblclick(`${FORM} button[type=submit]`);
    await page.waitForTimeout(1200);
    check("[390] #4 a double click sends one request", posts === 1, `${posts} request(s)`);
    await page.unroute("**/api/newsletter/subscribe");
  }
  await ctx.close();
}

check("#4 no page, console or hydration errors", errors.length === 0, errors.slice(0, 5));
await browser.close();
console.log(`\nStored addresses: qa-t4-${run}-{360,390,768,1280}@example.test (local database).`);
finish();
