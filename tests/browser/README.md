# Browser QA checks

Browser acceptance checks for the storefront's client requirements (numbers such as #27 refer to the client
report). They drive the system Chrome through `playwright-core`.

**Local stack only.** `lib.mjs` refuses any URL other than `localhost` / `127.0.0.1`. The checks sign in as the
local QA buyer, add and remove cart lines, and empty that account's cart when they finish. They never place
orders or send email. `t4-newsletter.mjs` is the one script that stores data: it signs up four addresses named
`qa-t4-<run>-…@example.test` in the **local** `newsletter_subscribers` table (the API is limited to 5 sign-ups a
minute per IP, so wait a minute between runs). Remove them afterwards with
`DELETE FROM newsletter_subscribers WHERE email LIKE 'qa-t4-%@example.test';`.

## Setup

```sh
cd tests/browser
npm install            # installs playwright-core only; uses the Chrome already on the machine
```

The checks expect the storefront on `http://localhost:3000` and the Gateway API on `http://127.0.0.1:8000`.
The QA account's token and password live in a folder outside git (`.qa/` by default, which is ignored):

- `token.txt`: an API token for `qa.buyer@example.test`. It is refreshed automatically when it expires.
- `qa_pw.txt`: that account's password, used for the refresh.

You can override any default with these environment variables:

| Variable | Default | Purpose |
|---|---|---|
| `QA_BASE` | `http://localhost:3000` | Storefront URL |
| `QA_API` | `http://127.0.0.1:8000/api` | Gateway API URL |
| `QA_CHROME` | `C:/Program Files/Google/Chrome/Application/chrome.exe` | Chrome executable |
| `QA_STATE_DIR` | `./.qa` | Folder holding `token.txt` and `qa_pw.txt` |
| `QA_OUT` | `<QA_STATE_DIR>/output` | Screenshot folder |

## Scripts

| Script | Covers |
|---|---|
| `t27-back-to-top.mjs` | #27: the button never covers a quantity control. Checks the audit's 21 scroll positions at 360, 390 and 768, in list and grid view. Also checks real "+" taps, the 16 px gap above the cart bar, scroll-to-top with focus, reduced motion and the mobile menu stacking. Since 2026-12-07 it also checks that the button never covers the footer's newsletter field or "Sign up" button; where that form fills the button's row on a phone, the button steps aside (counted, not a failure). |
| `t4-newsletter.mjs` | #4: real sign-ups against the local Gateway at 360, 390, 768 and 1280 (stored, input cleared, "Thank you, you're subscribed." toast); the same answer for an address already on the list; a field error for a malformed address; the server's message for a rejected address (422), a storage failure (503) and the rate limit (429); a long message that wraps; one request per double click. Every notification must be inside the viewport, on top at its centre, and in a polite live region (`status` for success, `alert` for errors). No console or hydration errors. |
| `phase1.mjs` | #18 add from home, #2 footer clear of the cart bar, #29, #26, #5, #24 |
| `phase1c.mjs` | #12 and #3 pointer cursors, #18 quantity starts at 1, #21, #20 toasts, #22 variant link and remove labels, #23, #25 |
| `t28.mjs` | #28: mouse drag, wheel and click at 1280 and 1920; touch swipe and tap at 390 |
| `listings.mjs` | Listing pages, compared with the live site (2026-12-07). The menu's "Feature Product" and "Best Sellers" open `/featured` and `/best-sellers` (1280, 1920, 390, 360). `/sale` lists exactly the API's `?on_sale=1` products, with the same count, or an honest empty state. The brand filter on `/featured`, `/best-sellers` and `/sale` offers only brands with a product there, and a ticked brand gives products. `/new` is titled "New Arrivals". No horizontal overflow on the four pages at 360–1920. No console errors. |
| `hydration.mjs` | Hydration watch: first loads in fresh contexts on 10 pages (`/featured`, `/best-sellers` and `/sale` were added on 2026-12-07), at 390, 1280 and 1920, as guest and buyer, with and without images. Any warning fails the run and writes React's full diff to `hydration-full.log`. Use `--rounds=<n>` to repeat. |

**Screenshots:** always pass `caret: "initial"` to `page.screenshot()`. Playwright's default (`caret: "hide"`) adds an inline `caret-color` to every input. Taken before React hydrates, that causes a hydration warning that real visitors never see; the 2026-12-06 audit traced the header warning to exactly this.

```sh
node t27-back-to-top.mjs   # or: npm run t27 / npm run all
```

Each check prints `PASS` or `FAIL` with the measured values, followed by a `RESULT` line. The exit code is 0 only
when every check passed.

## Proving a check can fail

`--break=<id>` breaks one behaviour inside the test browser (CSS or DOM only; the app code is not changed). The
matching check must then fail, and the script must exit with code 1:

| Command | What it breaks | Must fail |
|---|---|---|
| `node t27-back-to-top.mjs --break=27` | Pins Back to top to the right corner | #27 "button over a quantity control" (list view) |
| `node t4-newsletter.mjs --break=4` | Hides the toast region | every "notification visible" check (9 of 16) |
| `node phase1.mjs --break=2` | Removes the space reserved for the cart bar | #2 reserve and footer checks |
| `node phase1c.mjs --break=3` | Default cursor on the newsletter button | #3 at 1280 and 360 |
| `node phase1c.mjs --break=18` | Removes the product quantity counter | both #18 quantity checks |
| `node phase1c.mjs --break=22` | Copies "+ Add variant" onto a single product | #22 "+ Add variant" check |
| `node t28.mjs --break=28` | Turns off the rail's native sideways scrolling | #28 touch swipe and wheel |
| `node listings.mjs --break=sale` | Strips `on_sale` from the product request, so `/sale` lists everything | `/sale` count and rows |
| `node listings.mjs --break=brands` | Strips the page flag from the brand request, so every brand is offered | brand-filter checks |
| `node listings.mjs --break=nav` | Rewrites the two menu links to `/shop` in the page | menu checks at all 4 viewports |
| `node hydration.mjs --break=hydration` | Changes a header attribute before hydration | the hydration check |
