/*
 * v2.e2e.mjs - v2 (the main page "/" since 31/10/2026) boots in BOTH languages: no uncaught error, the list of climbs
 * in view appears, a climb page opens. Added after a release where the Italian start crashed
 * ("Cannot access 'LOC' before initialization") while the English one worked.
 * Third-party network (basemap, weather, geocoding) is not asserted.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

let chromium;
try { ({ chromium } = await import("playwright")); } catch {}
const BASE_URL = (process.env.BASE_URL || "http://localhost:8000/").replace(/\/?$/, "/");

if (!chromium) {
  test("v2 smoke", { skip: "playwright not installed - `npm install playwright --no-save`" }, () => {});
} else {
  for (const lang of ["it", "en"]) {
    test(`v2 boots in ${lang}: list of climbs and a climb page`, { timeout: 90000 }, async () => {
      const browser = await chromium.launch();
      try {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
        await ctx.addInitScript((l) => { try { localStorage.setItem("locaride_lang", l); } catch { /* ignore */ } }, lang);
        // third-party network is not under test and made this flaky in CI: basemap, DEM, weather, geocoding off.
        // The panel must still work without them (it renders from our data, not from the map).
        await ctx.route(/openfreemap\.org|amazonaws\.com|open-meteo\.com|nominatim\.openstreetmap\.org|brouter\.de/, (r) => r.abort());
        const page = await ctx.newPage(), errors = [];
        page.on("pageerror", (e) => errors.push(e.message));
        await page.goto(BASE_URL);
        await page.waitForSelector("#panel h2", { timeout: 45000 });
        const h2 = await page.locator("#panel h2").innerText();
        assert.match(h2, lang === "en" ? /climbs here|No climbs/i : /salite qui|Nessuna salita/i);
        await page.goto(BASE_URL + "#/s/stelvio");
        await page.waitForSelector("#panel h1", { timeout: 30000 });
        assert.match(await page.locator("#panel h1").innerText(), /stelvio/i);
        assert.deepEqual(errors, []);
      } finally { await browser.close(); }
    });
  }
}

/* Old addresses after the switch: /v2/ links (bookmarks, shared climbs) land on the main page with
   their hash; the classic app's shared-ride and discover links open /classica/. */
if (chromium) {
  test("old links: /v2/#/s/... and ?g= / ?discover= land in the right app", { timeout: 60000 }, async () => {
    const browser = await chromium.launch();
    try {
      const ctx = await browser.newContext();
      await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());   // only our own pages matter here
      const page = await ctx.newPage();
      await page.goto(BASE_URL + "v2/#/s/stelvio");
      await page.waitForURL((u) => !u.pathname.includes("/v2/"), { timeout: 15000 });
      assert.equal(new URL(page.url()).hash, "#/s/stelvio");
      await page.goto(BASE_URL + "?g=abc123");
      await page.waitForURL(/\/classica\/\?g=abc123/, { timeout: 15000 });
      await page.goto(BASE_URL + "?discover=lombardia");
      await page.waitForURL(/\/classica\/\?discover=lombardia/, { timeout: 15000 });
    } finally { await browser.close(); }
  });
}

/* Giro (Rick 29/11/2026): stops reorder by dragging the grip in the list (and by arrow keys on it); the Giri
   consigliati filters stay one line each (a .days rule stacked them in a column on 28/11). Routing is off:
   the list must work without a route. */
if (chromium) {
  test("Giro: drag a stop in the list, arrow keys on the grip; Giri filters in one row", { timeout: 90000 }, async () => {
    const browser = await chromium.launch();
    try {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      await ctx.route(/openfreemap\.org|amazonaws\.com|open-meteo\.com|nominatim\.openstreetmap\.org|brouter\.de|project-osrm\.org|githubusercontent\.com/, (r) => r.abort());
      await ctx.addInitScript(() => { try { localStorage.setItem("locaride_lang", "it"); } catch { /* ignore */ } });   // the texts waited for below
      const page = await ctx.newPage(), errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const A = "45.50000,10.70000", B = "45.60000,10.80000", C = "45.70000,10.90000";
      await page.goto(BASE_URL + `#/giro?p=${A};${B};${C}`);
      // routing is off: wait for the Giro to give up (it re-renders the list when it does, 28/11 CI race)
      const settle = () => page.waitForFunction(() => /Percorso non trovato/.test(document.querySelector("#panel")?.textContent || ""), null, { timeout: 30000 });
      await page.waitForSelector("ol.stops [data-grip='0']", { timeout: 45000 });
      await settle();
      const order = async () => decodeURIComponent(/[?&]p=([^&]+)/.exec(await page.evaluate(() => location.hash))[1]);
      // drag stop 1 below stop 3
      const g = await page.locator("[data-grip='0']").boundingBox(), last = await page.locator("ol.stops li").nth(2).boundingBox();
      await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
      await page.mouse.down();
      for (let k = 1; k <= 8; k++) await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2 + (last.y + last.height - g.y) * k / 8);
      await page.mouse.up();
      await page.waitForFunction((b) => location.hash.includes("p=" + b), B, { timeout: 5000 });
      assert.ok((await order()).startsWith(B), "the second stop is now the first");
      assert.ok((await order()).endsWith(A), "the dragged stop is now the last");
      await page.waitForTimeout(600); await settle();
      // keyboard: the last stop back up by one
      await page.locator("[data-grip='2']").focus();
      await page.keyboard.press("ArrowUp");
      await page.waitForFunction((c) => location.hash.endsWith(c) || location.hash.includes(c + "&"), C, { timeout: 5000 });
      // Giri consigliati: season and level rows are one line each
      await page.goto(BASE_URL + "#/giri");
      await page.waitForSelector(".og.evp .days button", { timeout: 30000 });
      const rows = await page.locator(".og.evp .days").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
      assert.ok(rows.length === 2 && rows.every((h) => h < 50), "filter rows on one line: " + rows.join(", "));
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}
