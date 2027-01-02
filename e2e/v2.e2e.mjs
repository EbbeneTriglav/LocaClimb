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
        await page.goto(BASE_URL);                       // the start page (24/12/2026), then the map with the climbs in view
        await page.waitForSelector("#panel #hq", { timeout: 45000 });
        assert.match(await page.locator("#panel h1").innerText(), lang === "en" ? /like a local/i : /come un local/i);
        await page.goto(BASE_URL + "#/mappa");
        await page.waitForSelector("#panel .ph h2", { timeout: 45000 });
        const h2 = await page.locator("#panel .ph h2").innerText();
        assert.match(h2, lang === "en" ? /climbs here|No climbs/i : /salite qui|Nessuna salita/i);
        await page.goto(BASE_URL + "#/s/stelvio");
        await page.waitForSelector("#panel .cl h1", { timeout: 30000 });
        assert.match(await page.locator("#panel h1").innerText(), /stelvio/i);
        assert.deepEqual(errors, []);
      } finally { await browser.close(); }
    });
  }
}

/* Old addresses: /v2/ links (bookmarks, shared climbs) land on the main page with their hash; the classic app
   was retired on 13/12/2026, so /classica/ sends to the main page and its old ?g= / ?discover= links stay there. */
if (chromium) {
  test("old links: /v2/#/s/..., /classica/ and ?g= / ?discover= land in the app", { timeout: 60000 }, async () => {
    const browser = await chromium.launch();
    try {
      const ctx = await browser.newContext();
      await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());   // only our own pages matter here
      const page = await ctx.newPage();
      await page.goto(BASE_URL + "v2/#/s/stelvio");
      await page.waitForURL((u) => !u.pathname.includes("/v2/"), { timeout: 15000 });
      assert.equal(new URL(page.url()).hash, "#/s/stelvio");
      await page.goto(BASE_URL + "classica/");
      await page.waitForURL((u) => !u.pathname.includes("/classica"), { timeout: 15000 });
      for (const q of ["?g=abc123", "?discover=lombardia"]) {
        await page.goto(BASE_URL + q);
        await page.waitForSelector("#map", { timeout: 15000 });
        assert.ok(!page.url().includes("/classica"), q + " stays in the app");
      }
    } finally { await browser.close(); }
  });
}

/* Giro (Rick 29/11/2026): stops reorder by dragging the grip in the list (and by arrow keys on it); the Giri
   consigliati filters stay one line each (a .days rule stacked them in a column on 28/11). Routing is off:
   the list must work without a route. */
if (chromium) {
  test("a climb link by id, already shared, opens the climb and the address gets its name", { timeout: 60000 }, async () => {
    const browser = await chromium.launch();
    try {
      const page = await (await browser.newContext()).newPage();
      await page.addInitScript(() => localStorage.setItem("locaride_lang", "it"));
      await page.route(/openfreemap\.org|amazonaws\.com|open-meteo\.com|nominatim\.openstreetmap\.org/, (r) => r.abort());
      await page.goto(BASE_URL + "#/s/osm-1334330072?da=Da%20Sault");
      await page.waitForSelector("#panel .cl h1", { timeout: 45000 });
      assert.match(await page.locator("#panel h1").innerText(), /ventoux/i);
      assert.match(await page.evaluate(() => location.hash), /^#\/s\/mont-ventoux(-1334330072)?\?da=Da%20Sault$/);   // the number only without data/app/
      assert.equal(await page.locator('[data-side][aria-pressed="true"]').innerText(), "Da Sault");
    } finally { await browser.close(); }
  });
  test("Giro: drag a stop in the list, arrow keys on the grip; Giri filters in one row", { timeout: 90000 }, async () => {
    const browser = await chromium.launch();
    try {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      await ctx.route(/openfreemap\.org|amazonaws\.com|open-meteo\.com|nominatim\.openstreetmap\.org|brouter\.de|project-osrm\.org|routing\.openstreetmap\.de|githubusercontent\.com/, (r) => r.abort());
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

/* "In tasca" (Rick 12/12/2026): navigating on a climb, the black pocket screen covers everything, shows the next
   turn, a short press does nothing, a long press on the lock brings the map back and navigation goes on.
   BRouter is answered with a fake 2 km route (one left turn); the ride is simulated (LR_NAVSIM). */
if (chromium) {
  test("navigator: Radio Corsa/Local picker, black pocket screen, touches blocked, long press to unlock", { timeout: 90000 }, async () => {
    const browser = await chromium.launch();
    try {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, geolocation: { latitude: 46.5285, longitude: 10.4535 }, permissions: ["geolocation"] });
      await ctx.addInitScript(() => { window.LR_NAVSIM = 1; window.LR_NAVSIM_X = 1; try { localStorage.setItem("locaride_lang", "it"); } catch { /* ignore */ } });
      await ctx.route(/openfreemap\.org|amazonaws\.com|open-meteo\.com|nominatim\.openstreetmap\.org|overpass/, (r) => r.abort());
      const line = []; for (let i = 0; i <= 10; i++) line.push([10.4535, 46.5285 + i * 0.0009, 1000 + i * 10]);
      for (let i = 1; i <= 10; i++) line.push([10.4535 - i * 0.0013, 46.5375, 1100 + i * 10]);
      await ctx.route(/brouter/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ type: "FeatureCollection", features: [{ type: "Feature", properties: { voicehints: [[10, 2, 0, 1000, -90]] }, geometry: { type: "LineString", coordinates: line } }] }) }));
      const page = await ctx.newPage(), errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(BASE_URL + "#/s/stelvio");
      await page.waitForSelector("#panel h1", { timeout: 45000 });
      await page.getByRole("button", { name: "Naviga fino alla salita" }).first().click();
      const side = page.locator(".spbtn").first();
      if (await side.isVisible({ timeout: 3000 }).catch(() => false)) await side.click();
      await page.waitForSelector(".nav .navpk", { timeout: 20000 });
      assert.equal(await page.locator("#navP").innerText(), "Radio Corsa", "default level");
      await page.click("#navP");
      await page.click("[data-radio=local]");   // the level picker, then the black screen
      const pk = page.locator(".navpocket");
      await pk.waitFor();
      assert.match(await pk.locator(".pkd").innerText(), /\d/, "distance to the next turn on the black screen");
      assert.equal(await page.evaluate(() => !!document.elementFromPoint(195, 420).closest(".navpocket")), true, "a touch on the screen hits the pocket, not the map");
      const box = await pk.locator(".pkl").boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2;
      await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(500); await page.mouse.up();
      assert.equal(await pk.count(), 1, "a short press does not unlock");
      await page.mouse.down(); await page.waitForTimeout(1800); await page.mouse.up();
      assert.equal(await page.locator(".navpocket").count(), 0, "a long press unlocks");
      assert.equal(await page.locator(".nav").count(), 1, "navigation goes on");
      assert.equal(await page.locator("#navP").innerText(), "Radio Local", "the chosen level shows on the button");
      assert.equal(await page.evaluate(() => localStorage.getItem("lr_navradio")), "local", "and is remembered");
      await page.click("#navP"); await page.click("[data-radio=corsa]"); await page.locator(".navpocket").waitFor();
      await page.keyboard.press("Escape");
      assert.equal(await page.locator(".navpocket").count(), 0, "Escape unlocks (keyboard)");
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}

/* Radio Local (Rick 12/12/2026): the street from Overpass in the banner and in the voice ("in Via Roma");
   Overpass down -> the rider is told once, navigation goes on. Speech is recorded, not played. */
if (chromium) {
  for (const down of [false, true]) {
    test(`Radio Local: street names ${down ? "unavailable -> warned" : "in banner and voice"}`, { timeout: 90000 }, async () => {
      const browser = await chromium.launch();
      try {
        const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, geolocation: { latitude: 46.5285, longitude: 10.4535 }, permissions: ["geolocation"] });
        await ctx.addInitScript(() => {
          window.LR_NAVSIM = 1; window.LR_NAVSIM_X = 6; window.LR_ROADS_RETRY_MS = 1000;
          try { localStorage.setItem("locaride_lang", "it"); localStorage.setItem("lr_navradio", "local"); } catch { /* ignore */ }
          window.__said = []; if (window.speechSynthesis) speechSynthesis.speak = (u) => { window.__said.push(u.text); };
        });
        await ctx.route(/openfreemap\.org|amazonaws\.com|open-meteo\.com|nominatim\.openstreetmap\.org/, (r) => r.abort());
        const line = []; for (let i = 0; i <= 10; i++) line.push([10.4535, 46.5285 + i * 0.0009, 1000]);
        for (let i = 1; i <= 10; i++) line.push([10.4535 - i * 0.0013, 46.5375, 1000]);
        await ctx.route(/brouter/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ features: [{ properties: { voicehints: [[10, 2, 0, 1000, -90]] }, geometry: { coordinates: line } }] }) }));
        await ctx.route(/overpass/, (r) => down ? r.abort() : r.fulfill({ contentType: "application/json", body: JSON.stringify({ elements: [{ type: "way", tags: { highway: "residential", name: "Via Roma" }, geometry: [{ lat: 46.5375, lon: 10.4535 }, { lat: 46.5375, lon: 10.44 }] }] }) }));
        const page = await ctx.newPage(), errors = [];
        page.on("pageerror", (e) => errors.push(e.message));
        await page.goto(BASE_URL + "#/s/stelvio");
        await page.waitForSelector("#panel h1", { timeout: 45000 });
        await page.getByRole("button", { name: "Naviga fino alla salita" }).first().click();
        const side = page.locator(".spbtn").first();
        if (await side.isVisible({ timeout: 3000 }).catch(() => false)) await side.click();
        await page.waitForSelector(".nav", { timeout: 20000 });
        if (down) {
          await page.waitForFunction(() => window.__said.some((s) => /Nomi delle vie non disponibili/.test(s)), null, { timeout: 30000 });   // after the second round (90 s apart in the app, 1 s here)
        } else {
          await page.waitForFunction(() => /Via Roma/.test(document.querySelector(".nav .nvt").textContent), null, { timeout: 20000 });
          await page.waitForFunction(() => window.__said.some((s) => /gira a sinistra in Via Roma/i.test(s)), null, { timeout: 40000 });
        }
        assert.equal(await page.locator(".nav").count(), 1, "navigation goes on");
        assert.deepEqual(errors, []);
      } finally { await browser.close(); }
    });
  }
}

/* The climb as a full page on phones (Rick 24/12/2026): the page covers the tabs, the live map sits in its box,
   "Apri la mappa 3D" gives it the whole screen with the profile, the way back keeps the reading position; the back
   arrow returns to the page the rider came from. On desktop the map stays next to the page. */
if (chromium) {
  test("climb page on a phone: full page, map in a box, map view and back", { timeout: 90000 }, async () => {
    const browser = await chromium.launch();
    try {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await ctx.addInitScript(() => { try { localStorage.setItem("locaride_lang", "it"); } catch { /* ignore */ } });
      await ctx.route(/openfreemap\.org|amazonaws\.com|open-meteo\.com|nominatim\.openstreetmap\.org/, (r) => r.abort());
      const page = await ctx.newPage(), errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(BASE_URL + "#/eventi");
      await page.waitForSelector(".evp", { timeout: 45000 });
      await page.evaluate(() => { location.hash = "#/s/stelvio?da=Da%20Prato%20allo%20Stelvio"; });
      await page.waitForSelector("#mapBox #map", { timeout: 45000 });
      assert.equal(await page.locator("[data-side][aria-pressed=true]").innerText(), "Da Prato allo Stelvio");
      const full = await page.evaluate(() => { const r = document.querySelector("#panel").getBoundingClientRect(); return r.top === 0 && r.bottom === innerHeight && !!document.elementFromPoint(195, 830).closest(".clbar"); });
      assert.ok(full, "the page covers the whole screen, its own buttons at the bottom");
      await page.locator("#mapBox a").scrollIntoViewIfNeeded();
      const y = await page.evaluate(() => document.querySelector("#panel").scrollTop);
      assert.ok(y > 0);
      await page.locator("#mapBox a").click();
      await page.waitForSelector("#mapCard #mapProf");
      assert.deepEqual(await page.evaluate(() => [document.querySelector("#map").parentElement.tagName, Math.round(document.querySelector("#map").getBoundingClientRect().height)]), ["BODY", 844]);
      await page.click("#toPage");
      await page.waitForSelector("#mapBox #map");
      assert.equal(await page.evaluate(() => document.querySelector("#panel").scrollTop), y, "the page is where it was left");
      await page.evaluate(() => { document.querySelector("#panel").scrollTop = 0; });
      await page.click("#clBack");
      await page.waitForFunction(() => location.hash === "#/eventi", null, { timeout: 5000 });
      await page.waitForSelector(".evmap #map.boxed", { timeout: 20000 });   // the events have the map in their own box (01/01/2027)
      await page.evaluate(() => { location.hash = "#/mappa"; });
      await page.waitForFunction(() => document.querySelector("#map").parentElement === document.body, null, { timeout: 20000 });   // and the map goes back behind the app
      // opened from outside (Google): nothing of ours behind, the arrow goes to the start and does not leave the site
      const p2 = await ctx.newPage();
      await p2.goto(BASE_URL + "#/s/stelvio"); await p2.waitForSelector("#clBack", { timeout: 45000 }); await p2.click("#clBack");
      await p2.waitForFunction(() => location.hash === "#/", null, { timeout: 5000 });
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}

/* A dot of the map (Rick 29/12/2026): first a small card with the map still there, the page with one more tap; from one
   dot to the next the way back is always the map, with the view it had. */
if (chromium) {
  for (const [name, viewport] of [["phone", { width: 390, height: 844 }], ["computer", { width: 1280, height: 800 }]]) test(`a dot opens the small card, then the page (${name})`, { timeout: 90000 }, async () => {
    const browser = await chromium.launch();
    try {
      const ctx = await browser.newContext({ viewport });
      await ctx.addInitScript(() => { try { localStorage.setItem("locaride_lang", "it"); localStorage.setItem("lr_hint_rot", "1"); } catch { /* ignore */ } });
      await ctx.route(/openfreemap\.org|amazonaws\.com|open-meteo\.com|nominatim\.openstreetmap\.org/, (r) => r.abort());
      await ctx.route(/\/v2\/app\.mjs/, async (r) => { const a = await r.fetch(); await r.fulfill({ response: a, body: (await a.text()).replace("const map = new maplibregl.Map({", "const map = window.__map = new maplibregl.Map({") }); });
      const page = await ctx.newPage(), errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(BASE_URL + "#/mappa");
      await page.waitForFunction(() => window.__map && window.__map.getLayer("c-dot"), null, { timeout: 45000 });
      const cam = () => page.evaluate(() => { const c = window.__map.getCenter(); return [c.lng, c.lat, window.__map.getZoom(), window.__map.getPitch()].map((x) => +x.toFixed(2)); });
      const named = (id) => page.evaluate(async (id) => (await import(new URL("v2/lib/climb.mjs?v=136", document.baseURI).href)).climbHash(id), id);   // the address with the name (31/12/2026)
      const dot = async (other) => {   // a dot with nothing of the app on top of it
        const at = await page.waitForFunction((other) => { const m = window.__map, k = m.getCanvas().getBoundingClientRect(); if (m.isMoving()) return null;
          for (const f of m.queryRenderedFeatures({ layers: ["c-dot"] })) { const q = m.project(f.geometry.coordinates), p = { x: q.x + k.left, y: q.y + k.top };
            if (f.properties.id !== other && p.x > 40 && p.y > 150 && p.x < innerWidth - 90 && document.elementFromPoint(p.x, p.y) === m.getCanvas()) return { id: f.properties.id, x: p.x, y: p.y }; } return null; }, other, { timeout: 20000 });
        const d = await at.jsonValue(); await page.mouse.click(d.x, d.y); return d.id;
      };
      await page.evaluate(() => window.__map.jumpTo({ center: [10.3, 46.3], zoom: 9.5 }));
      const before = await cam();
      const a = await dot("");
      await page.waitForSelector("#mapCard #openPage", { timeout: 20000 });
      assert.match(await page.evaluate(() => decodeURIComponent(location.hash)), /\?mappa$/);
      assert.equal(await page.locator("#toPage").innerText(), "Torna alla mappa");
      assert.equal(await page.evaluate(() => document.querySelector("#map").parentElement.tagName), "BODY", "the map stays");
      await page.evaluate(() => window.__map.jumpTo({ zoom: 9.5, pitch: 0, bearing: 0 }));
      const b = await dot(a);
      const bHash = await named(b); if (b.startsWith("osm-")) assert.ok(!bHash.includes("osm-") && /^#\/s\/[a-z0-9]/.test(bHash), bHash);
      await page.waitForFunction((h) => location.hash === h + "?mappa" && document.querySelector("#mapCard #openPage"), bHash, { timeout: 20000 });
      await page.click("#openPage");
      await page.waitForSelector("#mapBox #map", { timeout: 20000 });
      assert.equal(await page.evaluate(() => location.hash), bHash);
      await page.click("#clBack");
      await page.waitForSelector("#mapCard #openPage");
      await page.click("#toPage");
      await page.waitForFunction(() => location.hash === "#/mappa" && !document.querySelector("#mapCard") && !window.__map.isMoving(), null, { timeout: 10000 });
      await page.waitForTimeout(900);
      assert.deepEqual(await cam(), before, "the map as it was before the first dot");
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}

/* On a computer too (Rick 25/12/2026): the start page and the climb take the whole width, the map is a box in the page;
   the sections bar stays on top in every page and never covers it; the Giro keeps its own style next to the map. */
if (chromium) {
  test("computer: start page and climb over the whole width, map in a box, bar on top", { timeout: 90000 }, async () => {
    const browser = await chromium.launch();
    try {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      await ctx.addInitScript(() => { try { localStorage.setItem("locaride_lang", "it"); } catch { /* ignore */ } });
      await ctx.route(/openfreemap\.org|amazonaws\.com|open-meteo\.com|nominatim\.openstreetmap\.org/, (r) => r.abort());
      const page = await ctx.newPage(), errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const boxes = () => page.evaluate(() => { const r = (q) => { const b = document.querySelector(q).getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; }; return { bar: r(".tabs"), panel: r("#panel"), map: r("#map"), home: document.querySelector("#map").parentElement.tagName }; });
      await page.goto(BASE_URL);
      await page.waitForSelector(".hbody #map", { timeout: 45000 });
      let b = await boxes();
      assert.deepEqual([b.bar.slice(0, 3), b.panel], [[0, 0, 1280], [0, b.bar[3], 1280, 800 - b.bar[3]]], "the page under the bar, edge to edge");
      await page.evaluate(() => { location.hash = "#/s/stelvio"; });
      await page.waitForSelector("#mapBox #map", { timeout: 45000 });
      b = await boxes();
      assert.deepEqual(b.panel, [0, b.bar[3], 1280, 800 - b.bar[3]]);
      const prof = await page.evaluate(() => { const r = document.querySelector(".cp .prof").getBoundingClientRect(); return [r.right, r.width]; });
      assert.ok(prof[1] > 600 && prof[0] < b.map[0], "a wide profile, the map box at its right");
      await page.locator("#mapBox > a").click();
      await page.waitForSelector("#mapCard #mapProf");
      b = await boxes();
      assert.equal(b.home, "BODY"); assert.equal(b.map[2], 1280, "the map over the whole width");
      assert.ok(await page.locator(".tabs").isVisible(), "the bar stays");
      await page.click("#toPage");
      await page.waitForSelector("#mapBox #map");
      await page.evaluate(() => { location.hash = "#/giro"; });
      await page.waitForSelector("#panel .giro", { timeout: 20000 });
      b = await boxes();
      assert.equal(b.home, "BODY"); assert.ok(b.panel[2] < 640 && b.panel[1] === b.bar[3], "the Giro is a column next to its map");
      assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector("#panel .giro")).display), "block", "without the climb page's columns");
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}

/* One search for everything (Rick 24/12/2026): climbs, rides and events under their own titles; a typo gets the right
   word; an event opens the calendar on its own card; the results stay while the map finishes loading. */
if (chromium) {
  test("search: climbs, rides and events, typo, event card", { timeout: 90000 }, async () => {
    const browser = await chromium.launch();
    try {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await ctx.addInitScript(() => { try { localStorage.setItem("locaride_lang", "it"); } catch { /* ignore */ } });
      await ctx.route(/openfreemap\.org|amazonaws\.com|open-meteo\.com|nominatim\.openstreetmap\.org/, (r) => r.abort());
      const page = await ctx.newPage(), errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(BASE_URL + "#/giri");
      await page.waitForSelector(".gk", { timeout: 45000 });
      await page.fill("#q", "stelvio");
      await page.waitForSelector("a[data-hit=giri]", { timeout: 20000 });
      assert.deepEqual(await page.locator("#results .rh").allInnerTexts(), ["Salite", "Giri", "Eventi"]);
      assert.match(await page.locator("a[data-hit=salite]").first().innerText(), /Stelvio/);
      await page.fill("#q", "strelvio");
      await page.click("[data-fix]");
      await page.click("a[data-hit=eventi]");
      await page.waitForSelector("#evSel .evgo", { timeout: 10000 });   // every event has its page (02/01/2027): its card under the map first
      assert.match(await page.locator("#evSel b").first().innerText(), /stelvio/i);
      assert.match(await page.locator("#evSel a.pri").getAttribute("href"), /^\/eventi\/[a-z0-9-]+\/$/);
      assert.equal(await page.locator("#evSel [data-evshare]").count(), 1);
      await page.click("#evSel [data-evgo]");                            // and from there its row in the list
      await page.waitForSelector(".evk.hit", { timeout: 10000 });
      assert.match(await page.locator(".evk.hit h3").innerText(), /stelvio/i);
      assert.equal(await page.locator("#results").isHidden(), true);
      await page.fill("#q", "ghisallo"); await page.waitForSelector("a[data-hit=salite]"); await page.keyboard.press("Enter");
      await page.waitForFunction(() => /ghisallo/i.test(document.querySelector("#panel h1")?.textContent || ""), null, { timeout: 20000 });
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}

/* The start page (Rick 24/12/2026): nothing is asked at opening; the button asks the position, shows the climbs with good
   weather near it and their highest/lowest temperature; closed passes never sit in "Buone per oggi"; the search box and
   "Accedi" are there; coming back from a climb the page is where it was. */
if (chromium) {
  test("start page on a phone: search, near me with weather, sign in, way back", { timeout: 90000 }, async () => {
    const browser = await chromium.launch();
    try {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, geolocation: { latitude: 46.47, longitude: 10.37 }, permissions: [] });
      await ctx.addInitScript(() => { try { localStorage.setItem("locaride_lang", "it"); } catch { /* ignore */ } });
      await ctx.route(/openfreemap\.org|amazonaws\.com|nominatim\.openstreetmap\.org/, (r) => r.abort());
      const time = [], base = Date.parse(new Date().toISOString().slice(0, 10)); for (let d = 0; d < 2; d++) for (let h = 0; h < 24; h++) time.push(new Date(base + d * 864e5).toISOString().slice(0, 10) + "T" + String(h).padStart(2, "0") + ":00");
      const hourly = { time, temperature_2m: time.map((_, i) => 10 + (i % 24 === 14 ? 8 : 0) - (i % 24 === 5 ? 6 : 0)), precipitation_probability: time.map(() => 0), wind_speed_10m: time.map(() => 5), cape: time.map(() => 0), snow_depth: time.map(() => 0), snowfall: time.map(() => 0) };
      await ctx.route(/open-meteo\.com/, (r) => { const n = new URL(r.request().url()).searchParams.get("latitude").split(",").length; r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(n > 1 ? Array.from({ length: n }, () => ({ hourly })) : { hourly }) }); });
      const page = await ctx.newPage(), errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(BASE_URL);
      await page.waitForSelector("#hFam .hrow", { timeout: 45000 });
      assert.equal(await page.locator("#hNear").isHidden(), true, "no place known: nothing pretends to be near");
      assert.equal(await page.locator("#hIn").innerText(), "Accedi");
      await page.click("#hIn"); await page.waitForSelector("#acct"); await page.click("#acct [data-close]");
      await ctx.grantPermissions(["geolocation"]);
      await page.click("#hLoc");
      await page.waitForSelector("#hNear .hrow .mm", { timeout: 20000 });
      assert.deepEqual((await page.locator("#hNear .hrow .mm").first().innerText()).match(/-?\d+/g), ["18", "4"], "highest and lowest of the day");
      assert.equal(await page.locator("#hNear .hrow").count(), 3);
      const shut = await page.evaluate(() => [...document.querySelectorAll("#hFam .hrow")].filter((r) => r.querySelector(".hshut")).map((r) => r.querySelector("b").textContent));
      const near = await page.locator("#hNear .hrow .ht > b").allInnerTexts();
      assert.ok(!near.some((n) => shut.some((x) => x.toLowerCase() === n.toLowerCase())), "a pass shown as closed is not among the good ones: " + near.join(", "));
      await page.locator("#hFam .hrow").first().scrollIntoViewIfNeeded();
      const y = await page.evaluate(() => document.querySelector("#panel").scrollTop);
      await page.locator("#hFam .hrow").first().click();
      await page.waitForSelector("#clBack", { timeout: 30000 }); await page.click("#clBack");
      await page.waitForSelector("#hFam .hrow .mm");
      assert.ok(Math.abs(await page.evaluate(() => document.querySelector("#panel").scrollTop) - y) < 5, "back where the rider was");
      await page.evaluate(() => { document.querySelector("#panel").scrollTop = 0; });
      await page.click("[data-ex='granfondo giugno']");
      await page.waitForSelector("#hres a[data-hit=eventi]", { timeout: 20000 });
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}

/* A point of the map (Rick 29/12/2026): right click on the computer, long press on the phone, the link opens the same point */
if (chromium) {
  test("a point of the map: menu, long press, shared link, Giro; contour lines on by default", { timeout: 120000 }, async () => {
    const browser = await chromium.launch();
    try {
      const open = async (opt, hash) => {
        const ctx = await browser.newContext(opt), errors = [];
        await ctx.addInitScript(() => { try { localStorage.setItem("locaride_lang", "it"); } catch { /* ignore */ } });
        await ctx.route(/openfreemap\.org|amazonaws\.com|nominatim\.openstreetmap\.org|open-meteo\.com/, (r) => r.abort());
        await ctx.route(/\/v2\/app\.mjs/, async (r) => { const a = await r.fetch(); await r.fulfill({ response: a, body: (await a.text()).replace("const map = new maplibregl.Map({", "const map = window.__map = new maplibregl.Map({") }); });
        const page = await ctx.newPage(); page.on("pageerror", (e) => errors.push(e.message));
        await page.goto(BASE_URL + hash); await page.waitForFunction(() => window.__map && window.__map.getLayer("c-dot") && !window.__map.isMoving(), null, { timeout: 45000 }); return { ctx, page, errors };
      };
      const pc = await open({ viewport: { width: 1280, height: 800 }, permissions: ["clipboard-read", "clipboard-write"] }, "#/mappa");
      await pc.page.waitForTimeout(800);
      await pc.page.mouse.click(800, 380, { button: "right" });
      await pc.page.waitForSelector(".ptm [data-pt=copy]");
      const mb = await pc.page.locator(".ptm .maplibregl-popup-content").boundingBox(); assert.ok(mb.y > 130 && mb.y + mb.height <= 800, "the whole menu is in view: " + JSON.stringify(mb));
      assert.equal(await pc.page.locator(".ptm [data-pt]").count(), 5);
      await pc.page.click(".ptm [data-pt=copy]");
      assert.match(await pc.page.evaluate(() => navigator.clipboard.readText()), /^-?\d+\.\d{5}, -?\d+\.\d{5}$/);
      assert.equal(await pc.page.locator(".ptm").count(), 0, "the menu closes");
      await pc.page.mouse.click(800, 380, { button: "right" }); await pc.page.click(".ptm [data-pt=live]");
      await pc.page.waitForSelector("dialog[open] #lvGo"); await pc.page.click("dialog[open] [data-close]");   // live position, from the same menu
      await pc.ctx.grantPermissions(["geolocation", "clipboard-read", "clipboard-write"]); await pc.ctx.setGeolocation({ latitude: 45.85, longitude: 9.4 });
      await pc.page.click("#bnear"); await pc.page.waitForSelector("dialog[open] #nearOut .nl", { timeout: 20000 });   // near me finds the position by itself
      await pc.page.click("dialog[open] [data-close]"); await pc.page.click("#bloc");
      // contour lines: on by default, unticked they stay off at the next visit
      const lines = () => pc.page.evaluate(() => !!window.__map.getLayer("contour-line"));
      assert.equal(await lines(), true);
      await pc.page.click("#bmaps"); await pc.page.click("#contChk"); assert.equal(await lines(), false);
      await pc.page.reload(); await pc.page.waitForFunction(() => window.__map && window.__map.getLayer("c-dot"), null, { timeout: 45000 });
      assert.equal(await lines(), false);
      assert.deepEqual(pc.errors, []);

      const tel = await open({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true }, "#/mappa");
      await tel.page.waitForTimeout(800);
      const cdp = await tel.ctx.newCDPSession(tel.page), touch = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
      await touch("touchStart", [{ x: 150, y: 260 }]); await touch("touchMove", [{ x: 190, y: 300 }]); await tel.page.waitForTimeout(800); await touch("touchEnd", []);
      assert.equal(await tel.page.locator("#mapCard").count(), 0, "a drag is not a long press");
      await touch("touchStart", [{ x: 150, y: 260 }]); await tel.page.waitForTimeout(750); await touch("touchEnd", []);
      await tel.page.waitForSelector("#mapCard.pt");
      assert.match(new URL(tel.page.url()).hash, /^#\/p\/-?\d+\.\d{5},-?\d+\.\d{5}$/);
      await tel.page.waitForTimeout(900); assert.equal(await tel.page.locator("#mapCard.pt").count(), 1, "it stays when the map moves");
      await tel.page.click("#toPage"); await tel.page.waitForSelector("#mapCard", { state: "detached" });
      assert.equal(new URL(tel.page.url()).hash, "#/mappa");
      assert.deepEqual(tel.errors, []);

      const got = await open({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true }, "#/p/46.37540,10.50345");
      await got.page.waitForSelector("#mapCard.pt .ptgot", { timeout: 45000 });
      assert.match(await got.page.locator("#mapCard").innerText(), /46\.37540, 10\.50345/);
      await got.page.waitForFunction(() => /^\d+ m$|^1 km$/.test((document.querySelector(".mscale") || {}).textContent.trim()), null, { timeout: 15000 });   // close to the point, not the whole Alps
      await got.page.click("#mapCard [data-pt=giro]");
      await got.page.waitForFunction(() => location.hash.startsWith("#/giro") && /1 tappa/i.test(document.querySelector("#panel").innerText), null, { timeout: 15000 });
      assert.deepEqual(got.errors, []);
    } finally { await browser.close(); }
  });
}

/* The Giro in stretches (30/12/2026): a first line at once from OSRM, then BRouter's, and a new stop asks only for its own stretch */
if (chromium) {
  test("Giro: first line at once, one request per stretch, only the new one after a change", { timeout: 90000 }, async () => {
    const browser = await chromium.launch();
    try {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }), asked = [], H = { "access-control-allow-origin": "*" };
      await ctx.addInitScript(() => { try { localStorage.setItem("locaride_lang", "it"); } catch { /* ignore */ } });
      await ctx.route(/openfreemap\.org|amazonaws\.com|open-meteo\.com|nominatim\.openstreetmap\.org|overpass/, (r) => r.abort());
      await ctx.route(/routing\.openstreetmap\.de/, (r) => { const co = /driving\/([^?]+)/.exec(r.request().url())[1].split(";").map((x) => x.split(",").map(Number)); r.fulfill({ headers: H, json: { code: "Ok", waypoints: co.map((c) => ({ location: c, distance: 1 })), routes: [{ distance: 21000, geometry: { coordinates: co } }] } }); });
      await ctx.route(/brouter\.de\/brouter\/profile/, (r) => r.fulfill({ headers: H, json: { profileid: "custom_1", error: "refused" } }));
      await ctx.route(/brouter\.de\/brouter\?/, async (r) => {
        const q = new URL(r.request().url()).searchParams, co = q.get("lonlats").split("|").map((x) => x.split(",").map(Number)); asked.push(q.get("lonlats") + " " + q.get("profile"));
        await new Promise((k) => setTimeout(k, 1200));
        const N = 40, line = Array.from({ length: N + 1 }, (_, i) => [co[0][0] + (co[1][0] - co[0][0]) * i / N, co[0][1] + (co[1][1] - co[0][1]) * i / N, 100 + i * 5]);
        await r.fulfill({ headers: H, json: { features: [{ geometry: { coordinates: line }, properties: { "track-length": "10000", "filtered ascend": "200", messages: [["Distance", "WayTags"], ["10000", "highway=secondary surface=asphalt"]], voicehints: [] } }] } });
      });
      const page = await ctx.newPage(), errors = []; page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(BASE_URL + "#/giro?p=45.50000,10.70000;45.55000,10.80000;45.60000,10.90000");
      await page.waitForFunction(() => /km circa/.test(document.querySelector("#panel").innerText.toLowerCase()), null, { timeout: 45000 });
      await page.waitForSelector("#giroProf", { timeout: 20000 });
      assert.match(await page.locator("#panel .strip").first().innerText(), /20,0[\s\S]*\+400/);
      assert.deepEqual([...asked].sort(), ["10.70000,45.50000|10.80000,45.55000 fastbike", "10.80000,45.55000|10.90000,45.60000 fastbike"]);
      asked.length = 0;
      await page.locator("[data-rm='0']").click();                                       // the second stretch alone: already known
      await page.waitForFunction(() => /10,0/.test(document.querySelector("#panel .strip b")?.textContent || ""), null, { timeout: 5000 });
      assert.deepEqual(asked, [], "nothing asked again");
      // our profile arrives in the meantime (tunnels): a new stop still asks only for its own stretch first
      await page.evaluate(() => localStorage.setItem("lr_brp3_fastbike", JSON.stringify({ id: "custom_9", t: Date.now() })));
      await page.evaluate(() => { location.hash = "#/giro?p=45.55000,10.80000;45.60000,10.90000;45.65000,11.00000"; });
      await page.waitForFunction(() => /20,0/.test(document.querySelector("#panel .strip b")?.textContent || "") && document.querySelector("#giroProf"), null, { timeout: 15000 });
      assert.equal(asked[0], "10.90000,45.60000|11.00000,45.65000 custom_9");
      await page.waitForTimeout(1600); assert.deepEqual(asked.slice(1), ["10.80000,45.55000|10.90000,45.60000 custom_9"], "then, quietly, the tunnels of the other one");
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}

/* Posizione in tempo reale (30/12/2026): two phones, the real handler of cf/live.js behind scripts/serve.mjs */
if (chromium) {
  test("live position: one phone shares, the other sees it move, stop ends it", { timeout: 120000 }, async () => {
    const browser = await chromium.launch();
    try {
      const phone = async (geo) => {
        const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true, ...(geo ? { geolocation: geo, permissions: ["geolocation"] } : {}) }), errors = [];
        await ctx.addInitScript(() => { try { localStorage.setItem("locaride_lang", "it"); localStorage.setItem("lr_tip_dots", "1"); } catch { /* ignore */ } });
        await ctx.route(/openfreemap\.org|amazonaws\.com|open-meteo\.com|nominatim\.openstreetmap\.org/, (r) => r.abort());
        const page = await ctx.newPage(); page.on("pageerror", (e) => errors.push(e.message)); return { ctx, page, errors };
      };
      const a = await phone({ latitude: 46.5, longitude: 10.4, accuracy: 5 }), b = await phone();
      await a.page.addInitScript(() => { navigator.share = async (d) => { window.__shared = d.url; }; });
      await a.page.goto(BASE_URL + "#/mappa"); await a.page.waitForSelector("#panel [data-id], #panel .card", { timeout: 45000 }).catch(() => {}); await a.page.waitForTimeout(1500);
      await a.page.click("#bloc"); await a.page.click("#bnear"); await a.page.click("#nearLive");
      await a.page.fill("#lvName", "Rick"); await a.page.click("[data-h='1']"); await a.page.click("#lvGo");
      await a.page.waitForSelector("#lvSend", { timeout: 20000 }); await a.page.click("#lvSend");
      const url = await a.page.evaluate(() => window.__shared); assert.match(url, /#\/live\/[\w-]{22}\.[\w-]{22}$/);
      await a.page.click("dialog [data-close]"); assert.equal(await a.page.locator(".livebar").count(), 1, "the rider sees it is on");
      const asked = []; b.page.on("request", (r) => asked.push(r.url()));
      await b.page.goto(BASE_URL + new URL(url).hash);
      await b.page.waitForSelector(".seedot", { timeout: 45000 });
      const seen = await b.page.locator("#mapCard").innerText(); assert.match(seen, /RICK/i); assert.match(seen, /adesso/); assert.match(seen, /Condivisa fino alle/);
      const key = new URL(url).hash.split(".")[1]; assert.ok(!asked.some((u) => u.replace(/#.*/, "").includes(key)), "the key never leaves the phone");
      const x0 = await b.page.evaluate(() => fetch("/api/live/" + location.hash.split("/")[2].split(".")[0]).then((r) => r.json()));
      await a.page.waitForTimeout(16000); await a.ctx.setGeolocation({ latitude: 46.51, longitude: 10.41, accuracy: 5 });
      await a.page.waitForTimeout(2500);
      const x1 = await b.page.evaluate(() => fetch("/api/live/" + location.hash.split("/")[2].split(".")[0]).then((r) => r.json()));
      assert.ok(x1.at > x0.at && x1.d !== x0.d, "a new position went up");
      await a.page.click(".livebar"); await a.page.click("#lvStop"); await a.page.waitForSelector(".livebar", { state: "detached" });
      await b.page.waitForFunction(() => /Condivisione finita/i.test(document.querySelector("#mapCard").innerText), null, { timeout: 20000 });
      assert.equal(await b.page.locator(".seedot").count(), 0);
      assert.deepEqual(a.errors, []); assert.deepEqual(b.errors, []);
    } finally { await browser.close(); }
  });
}

/* Segui il Gruppetto (30/12/2026): the organiser, a friend, somebody who only watches; the real handler of cf/group.js */
if (chromium) {
  test("group: create from a GPX, join by link, arrival times at the top, leave, close for everybody", { timeout: 150000 }, async () => {
    const browser = await chromium.launch();
    try {
      const phone = async (geo, lang = "it") => {
        const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true, ...(geo ? { geolocation: { accuracy: 5, ...geo }, permissions: ["geolocation"] } : {}) }), errors = [];
        await ctx.addInitScript((l) => { try { localStorage.setItem("locaride_lang", l); localStorage.setItem("lr_tip_dots", "1"); } catch { /* ignore */ } navigator.share = async (d) => { window.__shared = d.url; }; }, lang);
        await ctx.route(/openfreemap\.org|amazonaws\.com|open-meteo\.com|nominatim\.openstreetmap\.org/, (r) => r.abort());
        await ctx.route(/openfreemap\.org\/styles/, (r) => r.fulfill({ json: { version: 8, sources: {}, layers: [] }, headers: { "access-control-allow-origin": "*" } }));      // an empty style: the map still loads, moves and draws the track
        const page = await ctx.newPage(); page.on("pageerror", (e) => errors.push(e.message)); return { ctx, page, errors };
      };
      // 25 km towards the Stelvio side: up all the way
      const at = (i) => ({ latitude: 46.3 + i * 0.0009, longitude: 10.3 }), gpx = `<gpx><trk><trkseg>${Array.from({ length: 251 }, (_, i) => `<trkpt lat="${at(i).latitude.toFixed(5)}" lon="10.3"><ele>${600 + i * 5}</ele></trkpt>`).join("")}</trkseg></trk></gpx>`;
      const a = await phone(at(50)), b = await phone(at(20)), w = await phone(null, "en");
      await a.page.goto(BASE_URL + "#/mappa"); await a.page.waitForTimeout(2500);
      await a.page.click("#bnear"); await a.page.click("#nearLive"); await a.page.click("#lvGrp");
      await a.page.fill("#grName", "Sabato in salita"); await a.page.setInputFiles("#grFile", { name: "giro.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(gpx) });
      await a.page.waitForFunction(() => /2[45],\d km/.test(document.querySelector("#grTrk").innerText), null, { timeout: 30000 });
      await a.page.click("#grGo"); await a.page.waitForSelector("#giSend", { timeout: 20000 }); await a.page.click("#giSend");
      const url = await a.page.evaluate(() => window.__shared); assert.match(url, /#\/gruppo\/[\w-]{22}\.[\w-]{22}$/); const hash = new URL(url).hash, key = hash.split(".")[1];
      await a.page.click("dialog [data-close]"); await a.page.waitForSelector("#grJoin"); await a.page.fill("#grMe", "Rick"); await a.page.click("#grJoin button");
      await a.page.waitForSelector(".grl [data-gw]", { timeout: 20000 }); assert.match(await a.page.locator(".grl").innerText(), /Rick[\s\S]*tu[\s\S]*km/);
      const asked = []; b.page.on("request", (r) => asked.push(r.url() + (r.postData() || "")));
      await b.page.goto(BASE_URL + hash); await b.page.waitForSelector("#grJoin", { timeout: 45000 }); assert.match(await b.page.locator("#mapCard").innerText(), /SABATO IN SALITA/i);
      await b.page.click("#grJoin button"); assert.match(await b.page.locator("#grJm").innerText(), /Scrivi il tuo nome/); await b.page.fill("#grMe", "Sara"); await b.page.click("#grJoin button");
      await b.page.waitForFunction(() => document.querySelectorAll(".grl [data-gw]").length === 2, null, { timeout: 20000 });
      const rows = await b.page.locator(".grl").innerText(); assert.ok(rows.indexOf("Rick") < rows.indexOf("Sara"), "who is ahead is on top: " + rows); assert.match(rows, /\d\d:\d\d[\s\S]*−\d+'/, "times, and how far ahead of me");
      assert.equal(await b.page.locator(".grpin").count(), 2); assert.ok(!asked.some((u) => u.replace(/#.*/, "").includes(key) || u.includes("Sara")), "key and names never leave the phone in the clear");
      await w.page.goto(BASE_URL + hash); await w.page.waitForFunction(() => document.querySelectorAll(".grl [data-gw]").length === 2, null, { timeout: 45000 }); assert.match(await w.page.locator("#mapCard").innerText(), /live, until[\s\S]*Join/i, "who only watches, in English");
      // elsewhere in the app I am still in it, and a reload does not throw me out
      await b.page.click("#toPage"); await b.page.waitForSelector(".grbar"); await b.page.reload(); await b.page.waitForSelector(".grbar", { timeout: 45000 }); await b.page.click(".grbar"); await b.page.waitForSelector("[data-gr=leave]", { timeout: 20000 });
      // the Radio: the friend navigates the same track and hears who is missing when she gets there
      await b.page.evaluate(() => { window.__said = []; speechSynthesis.speak = (u) => window.__said.push(u.text); });
      await b.page.click("[data-gr=nav]"); await b.page.waitForSelector("#navGr"); assert.equal(await b.page.isChecked("#navGr"), false, "the turns are a tick");
      // Rick 31/12/2026: the radio opens on the whole ride with the friends, not on my dot; it stays still while I ride
      await b.page.click("[data-radio=gruppetto]"); await b.page.waitForTimeout(1200); assert.equal(await b.page.locator(".navpocket").count(), 0, "the map stays on");
      const seen = () => b.page.evaluate(() => { const top = document.querySelector(".nvw").getBoundingClientRect().bottom, low = document.querySelector(".navrow").getBoundingClientRect().top; return [...document.querySelectorAll(".grpin, .navme")].map((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= top && r.bottom <= low; }); });
      await b.ctx.setGeolocation({ accuracy: 5, ...at(21) }); await b.page.waitForTimeout(2500); assert.deepEqual(await seen(), [true, true], "Rick and my arrow in view"); assert.match(await b.page.locator(".nvm").innerText(), /Rick\s+2,[89] km davanti/); assert.equal(await b.page.locator(".navtop").isVisible(), false, "no turns wanted, no green sign");
      await b.page.click("[data-nvw=me]"); await b.page.waitForTimeout(1200); assert.ok((await seen()).includes(false), "the navigator behind my back is one tap away"); assert.equal(await b.page.locator(".navtop").isVisible(), true);
      await b.page.click("[data-nvw=all]"); await b.page.waitForTimeout(1200); assert.deepEqual(await seen(), [true, true]);
      await b.page.click("#navP"); await b.page.check("#navBk"); await b.page.click("[data-radio=gruppetto]"); assert.match(await b.page.locator(".navpocket small").first().innerText(), /Radio Gruppetto/);
      await b.page.waitForTimeout(16000); await b.ctx.setGeolocation({ accuracy: 5, ...at(247) }); await b.page.waitForTimeout(1500); await b.ctx.setGeolocation({ accuracy: 5, ...at(249.9) });
      await b.page.waitForFunction(() => window.__said.some((x) => /^Sei all'arrivo\. Manca Rick, tra \d+ minuti\.$/.test(x)), null, { timeout: 30000 }).catch(async () => assert.fail("heard: " + JSON.stringify(await b.page.evaluate(() => window.__said))));
      assert.ok(!(await b.page.evaluate(() => window.__said)).some((x) => /svolta|gira|percorso giusto/i.test(x)), "no turns"); assert.deepEqual(await b.page.locator(".grpin span").allInnerTexts(), ["Rick"], "the friend on the navigator's map, not me"); assert.match(await b.page.locator(".pkt").innerText(), /Manca Rick/);
      await b.page.keyboard.press("Escape"); await b.page.click("#navX"); assert.match(b.page.url(), /#\/gruppo\//, "back on the card of the group"); await b.page.waitForSelector("[data-gr=leave]", { timeout: 20000 });
      // a finger on the map moves the map, nothing else: no climb opens, no point, the route stays
      { const h = b.page.url(); await b.page.evaluate(() => { const c = document.querySelector("#map canvas"), r = c.getBoundingClientRect(), at = { clientX: r.width / 2, clientY: 200, bubbles: true }; c.dispatchEvent(new MouseEvent("contextmenu", at)); c.dispatchEvent(new MouseEvent("mousedown", at)); c.dispatchEvent(new MouseEvent("mouseup", at)); c.dispatchEvent(new MouseEvent("click", at)); }); await b.page.waitForTimeout(800); assert.equal(b.page.url(), h); assert.equal(await b.page.locator(".ptm").count(), 0); }
      // the friend rides past the organiser; the watcher sees it
      await b.page.waitForTimeout(1000); await b.ctx.setGeolocation({ accuracy: 5, ...at(249) });
      await w.page.waitForFunction(() => /arrived/.test(document.querySelector(".grl").innerText), null, { timeout: 50000 });
      await b.page.click("[data-gr=leave]"); await b.page.waitForFunction(() => document.querySelectorAll(".grl [data-gw]").length === 1); assert.equal(await b.page.locator(".grbar").count(), 0);
      await a.page.click("[data-gr=leave]"); await a.page.click("#geAll"); await a.page.waitForFunction(() => /Gruppo finito/i.test(document.querySelector("#mapCard").innerText));
      await w.page.waitForFunction(() => /Group over/i.test(document.querySelector("#mapCard").innerText), null, { timeout: 25000 }); assert.equal(await w.page.locator(".grpin").count(), 0);
      assert.deepEqual([a.errors, b.errors, w.errors], [[], [], []]);
    } finally { await browser.close(); }
  });
}

/* the public profile (30/12/2026): a small Firestore in memory stands for the real one; who may write what is firestore-rules.emu.mjs */
function fakeFirebase([db0, user]) {
  localStorage.setItem("lr_dev_firebase", "1"); const db = window.__db = db0, clone = (x) => (x === undefined ? x : JSON.parse(JSON.stringify(x))); let n = 0;
  const snap = (path) => ({ id: path.split("/").pop(), exists: path in db, data: () => clone(db[path]) });
  const docRef = (path) => ({ path, id: path.split("/").pop(), get: async () => snap(path), set: async (v, o) => { db[path] = o && o.merge ? { ...db[path], ...clone(v) } : clone(v); }, update: async (v) => { Object.assign(db[path], clone(v)); }, delete: async () => { delete db[path]; }, collection: (c) => col(path + "/" + c) });
  const query = (path, f) => ({ where: (k, _, v) => query(path, [...f, [k, v]]), orderBy: () => query(path, f), limit: () => query(path, f), get: async () => Object.keys(db).filter((k) => k.startsWith(path + "/") && !k.slice(path.length + 1).includes("/") && f.every(([a, b]) => db[k][a] === b)).map(snap) });
  const col = (path) => ({ ...query(path, []), doc: (id) => docRef(path + "/" + id), add: async (v) => { const id = "auto" + (++n) + "x" + Math.random().toString(36).slice(2, 10); db[path + "/" + id] = clone(v); return { id }; } });
  const fs = () => ({ collection: col, batch: () => { const l = []; return { set: (r, v, o) => l.push(() => r.set(v, o)), delete: (r) => l.push(() => r.delete()), commit: async () => { for (const f of l) await f(); } }; } });
  const auth = () => ({ onAuthStateChanged: (cb) => { setTimeout(() => cb(user), 0); return () => {}; }, signOut: async () => {}, currentUser: user }); auth.GoogleAuthProvider = function () {};
  Object.defineProperty(window, "firebase", { value: { apps: [1], initializeApp() {}, auth, firestore: fs }, writable: false });
}
if (chromium) {
  test("public profile: private at first, a switch per item, somebody else sees only that, private again", { timeout: 120000 }, async () => {
    const browser = await chromium.launch();
    try {
      const track = Array.from({ length: 300 }, (_, i) => `${(45.7 + i * 0.0008).toFixed(5)},9.66000,${300 + i}`).join(";");
      const db = { "users/u1": {}, "users/u1/climbs/stelvio": { passId: "stelvio", name: "Passo dello Stelvio", elevation: 2758, lastAt: "2026-07-01", dates: ["2026-07-01"], efforts: [{ sec: 5432, date: "2026-07-01" }] }, "users/u1/climbs/gavia": { passId: "gavia", name: "Passo Gavia", dates: ["2026-08-01"] },
        "users/u1/routes/r1": { name: "Giro della valle", track, distKm: 26.6, ascent: 299, savedAt: 5, stops: [] }, "proposals/p1": { uid: "u1", status: "approved", name: "Salita di prova", lat: 45.8, lon: 9.7, elevation: 900 }, "proposals/p2": { uid: "u1", status: "pending", name: "Segreta", lat: 45.8, lon: 9.7 } };
      const open = async (db, user, hash, lang = "it") => { const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true }), errors = []; await ctx.route(/gstatic\.com|openfreemap\.org|amazonaws\.com|open-meteo\.com/, (r) => r.abort());
        await ctx.addInitScript((l) => { localStorage.setItem("locaride_lang", l); localStorage.setItem("lr_tip_dots", "1"); navigator.share = async (d) => { window.__shared = d.url; }; }, lang); await ctx.addInitScript(fakeFirebase, [db, user]); const page = await ctx.newPage(); page.on("pageerror", (e) => errors.push(e.message)); await page.goto(BASE_URL + hash); return { page, errors }; };
      const a = await open(db, { uid: "u1", email: "mario.privato@example.com", displayName: "Mario", emailVerified: true }, "#/profilo"), p = a.page;
      await p.waitForSelector("#pbEdit", { timeout: 45000 }); assert.match(await p.locator("#pubp").innerText(), /Adesso è privato/); await p.click("#pbEdit"); await p.waitForSelector("#pUser");
      assert.equal(await p.inputValue("#pUser"), "", "no name guessed from the email"); assert.deepEqual([await p.isChecked("#pProps"), await p.isChecked("#pDone"), await p.isChecked("[data-pr=r1]")], [true, false, false]);
      await p.fill("#pUser", "Mario Rossi"); await p.click("#pSave"); assert.match(await p.locator("#pMsg").innerText(), /14 anni/); await p.check("#pAge"); await p.check("#pDone"); await p.check("[data-pr=r1]"); await p.click("#pSave");
      await p.waitForSelector("#pbShare", { timeout: 20000 }); await p.click("#pbShare"); assert.equal(await p.evaluate(() => window.__shared), "https://locaride.app/#/u/mario.rossi");
      let now = await p.evaluate(() => window.__db); const pub = JSON.stringify(now["people/mario.rossi"]); assert.equal(now["users/u1"].uname, "mario.rossi"); assert.ok(!/5432|2026-0|example|Mario"/.test(pub), pub);
      const sh = Object.keys(now).filter((k) => k.startsWith("shared/")); assert.equal(sh.length, 1); assert.ok(!JSON.stringify(now[sh[0]]).includes("45.70000,"), "not from the door"); assert.ok(now[sh[0]].distKm < 25.5);
      // somebody else, without an account, in English
      const b = await open(now, null, "#/u/mario.rossi", "en"), q = b.page; await q.waitForSelector("#pcDone .hrow", { timeout: 45000 }); await q.waitForSelector("#pcProps .hrow", { timeout: 20000 });
      const t = await q.locator("#panel").innerText(); assert.match(t, /@mario\.rossi/i); assert.match(t, /Climbs done/i); assert.match(t, /Passo Gavia/i); assert.match(t, /Salita di prova/i); assert.doesNotMatch(t, /Segreta|example|1h|90'|2026/i);
      await q.click("[data-ride]"); await q.waitForFunction(() => location.hash.startsWith("#/giro") && document.querySelector("#panel .strip b"), null, { timeout: 20000 });
      const c = await open(now, null, "#/u/nessuno"); await c.page.waitForFunction(() => /Qui non c'è nessuno/i.test(document.querySelector("#panel").innerText), null, { timeout: 45000 });
      // one item off, then all private
      await p.click("#pbEdit"); await p.waitForSelector("#pUser"); assert.ok(await p.isChecked("[data-pr=r1]")); await p.uncheck("#pDone"); await p.uncheck("[data-pr=r1]"); await p.click("#pSave"); await p.waitForFunction(() => !Object.keys(window.__db).some((k) => k.startsWith("shared/")), null, { timeout: 15000 });
      now = await p.evaluate(() => window.__db); assert.deepEqual(Object.keys(now["people/mario.rossi"]).sort(), ["props", "t", "uid"]);
      await p.waitForSelector("#pbShare"); await p.click("#pbEdit"); await p.waitForSelector("#pClose"); await p.click("#pClose"); await p.click("#pClose"); await p.waitForFunction(() => /Adesso è privato/.test(document.querySelector("#pubp").innerText), null, { timeout: 15000 });
      now = await p.evaluate(() => window.__db); assert.ok(!("people/mario.rossi" in now)); assert.equal(now["users/u1"].uname, ""); assert.deepEqual([a.errors, b.errors, c.errors], [[], [], []]);
    } finally { await browser.close(); }
  });
}

/* the link of a group on a phone outside the app, and a rider near the start (Rick's test, 30/12/2026) */
if (chromium) {
  test("group: from a browser into the app, a pasted link, and the way to the start instead of a new route", { timeout: 150000 }, async () => {
    const browser = await chromium.launch(), UA = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36";
    try {
      const asked = [], phone = async (geo, { ua = UA, app = false } = {}) => { const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true, userAgent: ua, geolocation: { accuracy: 5, ...geo }, permissions: ["geolocation"] }), errors = [];
        await ctx.addInitScript((app) => { localStorage.setItem("locaride_lang", "it"); localStorage.setItem("lr_tip_dots", "1"); navigator.share = async (d) => { window.__shared = d.url; }; window.__said = []; speechSynthesis.speak = (u) => window.__said.push(u.text);
          if (app || localStorage.getItem("test_app")) { const m = window.matchMedia; window.matchMedia = (q) => (/standalone/.test(q) ? { matches: true, addEventListener() {}, addListener() {} } : m.call(window, q)); } }, app);
        await ctx.route(/openfreemap\.org|amazonaws\.com|open-meteo\.com|nominatim\.openstreetmap\.org|gstatic/, (r) => r.abort());
        await ctx.route(/brouter\.de/, (r) => { const q = new URL(r.request().url()).searchParams.get("lonlats"); if (!q) return r.abort(); const ll = q.split("|").map((x) => x.split(",").map(Number)); asked.push(ll); const c = []; for (let k = 1; k < ll.length; k++) for (let i = 0; i < 20; i++) c.push([ll[k - 1][0] + (ll[k][0] - ll[k - 1][0]) * i / 20, ll[k - 1][1] + (ll[k][1] - ll[k - 1][1]) * i / 20, 600]); c.push([...ll[ll.length - 1].slice(0, 2), 600]); r.fulfill({ json: { features: [{ geometry: { coordinates: c }, properties: { voicehints: [] } }] }, headers: { "access-control-allow-origin": "*" } }); });
        const page = await ctx.newPage(); page.on("pageerror", (e) => errors.push(e.message)); return { ctx, page, errors }; };
      const gpx = `<gpx><trk><trkseg>${Array.from({ length: 251 }, (_, i) => `<trkpt lat="${(46.3 + i * 0.0009).toFixed(5)}" lon="10.3"><ele>${600 + i * 5}</ele></trkpt>`).join("")}</trkseg></trk></gpx>`;
      // a kilometre west of the start, in the app
      const a = await phone({ latitude: 46.301, longitude: 10.287 }, { app: true }), p = a.page; await p.goto(BASE_URL + "#/giro"); await p.waitForSelector("#ghave", { timeout: 45000 }); await p.click("#ghave"); await p.waitForSelector("#grPaste");
      await p.setInputFiles("#grFile", { name: "g.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(gpx) }); await p.waitForFunction(() => /km/.test(document.querySelector("#grTrk").innerText)); await p.click("#grGo"); await p.waitForSelector("#giSend", { timeout: 40000 }); await p.click("#giSend");
      const url = await p.evaluate(() => window.__shared), hash = new URL(url).hash; await p.click("dialog [data-close]"); await p.waitForSelector("#grJoin"); assert.equal(await p.locator(".grin").count(), 0, "in the app: no invitation to install it"); await p.fill("#grMe", "Rick"); await p.click("#grJoin button"); await p.waitForSelector("[data-gr=nav]", { timeout: 25000 });
      assert.match(await p.locator(".grl").innerText(), /verso la partenza/); asked.length = 0; await p.click("[data-gr=nav]"); await p.waitForSelector("#navGr"); await p.click("dialog [data-close]");
      for (let i = 0; i < 15 && !(await p.evaluate(() => window.__said.some((x) => /^La partenza è a/.test(x)))); i++) { await p.waitForTimeout(1200); await a.ctx.setGeolocation({ accuracy: 5, latitude: 46.301 + i * 1e-6, longitude: 10.287 }); }
      assert.ok(await p.evaluate(() => window.__said.some((x) => /^La partenza è a/.test(x))), "heard: " + JSON.stringify([await p.evaluate(() => window.__said), asked.length])); const way = asked.find((l) => l.length === 2 && Math.abs(l[0][0] - 10.287) < 1e-3); assert.ok(way && Math.abs(way[1][1] - 46.3) < 1e-4 && Math.abs(way[1][0] - 10.3) < 1e-4, "to the start: " + JSON.stringify(asked)); assert.ok(Math.abs(+(await p.locator(".nvk").innerText()) - 26) <= 1, "one kilometre, then the whole route");
      // the friend: Chrome without the app, then the app opened from its icon
      const b = await phone({ latitude: 46.301, longitude: 10.287 }), q = b.page; await q.goto(url); await q.waitForSelector(".grin", { timeout: 45000 }); assert.match(await q.locator(".grin").innerText(), /Installa l'app/i); assert.ok(await q.locator("#grMe").isVisible(), "the browser stays possible");
      await q.evaluate(() => localStorage.setItem("test_app", "1")); await q.goto(BASE_URL + "privacy.html"); await q.goto(BASE_URL); await q.waitForSelector("#grJoin", { timeout: 45000 }); assert.equal(new URL(q.url()).hash, hash); assert.equal(await q.locator(".grin").count(), 0);
      // an installed app with its own memory: the link is pasted; and Telegram: out of there first
      await q.evaluate(() => { location.hash = "#/giro"; }); await q.waitForSelector("#ghave"); await q.click("#ghave"); await q.fill("#grPaste", "Segui il Gruppetto: Sabato\n" + url); await q.waitForSelector("#grJoin", { timeout: 20000 });
      const t = await phone({ latitude: 46.301, longitude: 10.287 }, { ua: UA + " Telegram-Android/12.1" }); await t.page.goto(url); await t.page.waitForSelector(".grin a", { timeout: 45000 }); assert.equal(await t.page.getAttribute(".grin a", "href"), `intent://${url.replace(/^https?:\/\//, "")}#Intent;scheme=https;action=android.intent.action.VIEW;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end`);
      assert.deepEqual([a.errors, b.errors, t.errors], [[], [], []]);
    } finally { await browser.close(); }
  });
}

/* "Come installarla" and "Manda al dispositivo": one thing under the other. The four-step bar of the Profile (v108)
   shared the class name .steps and squeezed both into 64 px, text over text (Rick, 31/12/2026). */
if (chromium) {
  const IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.0.0 Mobile/15E148 Safari/604.1", ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36";
  // what overlaps in the open dialog: neighbours in the form, in the list and among the device's buttons
  const overlaps = () => { const out = [], d = document.querySelector("dialog[open] .dform"); for (const box of [d, ...d.querySelectorAll("ol, #devSteps")]) { const k = [...box.children].filter((e) => e.getBoundingClientRect().height); for (const e of k) if (e.scrollHeight > e.clientHeight + 2 && e.clientHeight) out.push("spills: " + e.className); for (let i = 1; i < k.length; i++) if (k[i].getBoundingClientRect().top < k[i - 1].getBoundingClientRect().bottom - 1) out.push(k[i].textContent.trim().slice(0, 30)); } return out; };
  test("install steps and send-to-device: nothing over anything, iPhone and Android, three languages", { timeout: 150000 }, async () => {
    const browser = await chromium.launch();
    try {
      for (const [ua, name] of [[IOS, "iphone"], [ANDROID, "android"]]) for (const lang of ["it", "en", "es"]) {
        const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, userAgent: ua }), errors = [];
        await ctx.addInitScript((l) => { try { localStorage.setItem("locaride_lang", l); } catch { /* ignore */ } }, lang);
        await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
        const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(e.message));
        await p.goto(BASE_URL + "#/profilo"); await p.waitForSelector("#instBtn", { timeout: 45000 }); await p.click("#instBtn"); await p.waitForSelector("dialog[open] .inst ol li");
        if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${name}-${lang}.png` });
        assert.deepEqual(await p.evaluate(overlaps), [], `install, ${name} ${lang}`);
        assert.equal(await p.evaluate(() => new Set([...document.querySelectorAll(".inst ol li")].map((e) => Math.round(e.getBoundingClientRect().left))).size), 1, "steps in one column");
        await p.goto(BASE_URL + "#/s/stelvio"); await p.reload(); await p.waitForSelector("#sendBtn", { state: "attached", timeout: 45000 }); await p.evaluate(() => document.querySelector("#sendBtn").click()); await p.waitForSelector("dialog[open] #devSave");
        if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${name}-${lang}-send.png` });
        assert.deepEqual(await p.evaluate(overlaps), [], `send to device, ${name} ${lang}`);
        assert.deepEqual(errors, []); await ctx.close();
      }
    } finally { await browser.close(); }
  });
}

/* the guide to every function (31/12/2026): from the top of the start page, the radios speak, every line leads somewhere */
if (chromium) {
  test("guide: one tap from the start page, the radios can be heard, three languages, nothing wider than the phone", { timeout: 120000 }, async () => {
    const browser = await chromium.launch();
    try {
      for (const [lang, word, say] of [["it", /Tutto quello che puoi fare/i, /Marco non si muove/], ["en", /Everything you can do/i, /Marco hasn't moved/], ["es", /Todo lo que puedes hacer/i, /Marco lleva 4 minutos/]]) {
        const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true }), errors = [];
        await ctx.addInitScript((l) => { localStorage.setItem("locaride_lang", l); window.__said = []; speechSynthesis.speak = (u) => window.__said.push(u.text); }, lang);
        await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
        const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(e.message));
        await p.goto(BASE_URL); await p.waitForSelector("#hLoc", { timeout: 45000 }); const box = await p.locator(".hguide").boundingBox(); assert.ok(box.y + box.height < 740, "in the first screen");
        await p.click(".hguide"); await p.waitForSelector(".gradio"); assert.match(await p.locator("#panel h1").innerText(), word);
        await p.click("[data-say=gruppetto]"); assert.match((await p.evaluate(() => window.__said)).join(), say);
        assert.ok(await p.evaluate(() => document.querySelector("#panel").scrollWidth <= innerWidth), "no sideways scroll");
        if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/guida-${lang}.png` });
        await p.click("#guGroup"); await p.waitForSelector("#grForm"); await p.click("dialog [data-close]"); await p.click('.hrow.gu[href="#/oggi"]'); await p.waitForFunction(() => location.hash === "#/oggi" && !document.querySelector(".guide"));
        assert.deepEqual(errors, []); await ctx.close();
      }
    } finally { await browser.close(); }
  });
}

/* "Bici + treno" (31/12/2026): a link opens the trip, the clock runs along it, getting off earlier changes the next stretch */
if (chromium) {
  test("bike + train: a trip from its link, off the train earlier, a night, three languages", { timeout: 120000 }, async () => {
    const browser = await chromium.launch(), at = (h, m = 0) => new Date(2027, 1, 6, h, m).toISOString();
    const ride = { cat: "regional", mode: "REGIONAL_RAIL", name: "RE8", agency: "Trenord", from: { name: "Lecco", lat: 45.856, lon: 9.393 }, to: { name: "Tirano", lat: 46.2157, lon: 10.1667 }, dep: at(9, 2), arr: at(10, 52), geom: [[45.856, 9.393], [46.137, 9.57], [46.2157, 10.1667]], stops: [{ name: "Morbegno", lat: 46.137, lon: 9.57, arr: at(9, 59) }, { name: "Sondrio", lat: 46.168, lon: 9.87, arr: at(10, 19) }] };
    try {
      for (const [lang, off, sleep] of [["it", /Scendi prima/, /Dormi qui/], ["en", /Get off earlier/, /Sleep here/], ["es", /Bajar antes/, /Dormir aquí/]]) {
        const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true }), errors = [];
        await ctx.addInitScript((l) => localStorage.setItem("locaride_lang", l), lang);
        await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
        await ctx.route(/\/api\/transit\/plan/, (r) => r.fulfill({ json: { source: "transitous", itineraries: [{ dep: ride.dep, arr: ride.arr, legs: [ride] }] } }));
        const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(e.message));
        await p.goto(BASE_URL + "#/cicloviaggio?d=2027-02-06&h=0800&p=45.85600,9.39300,Lecco;46.21570,10.16670,Tirano,s;46.46800,10.37200,Bormio&m=tb"); await p.waitForSelector(".trides", { timeout: 45000 });
        assert.match(await p.locator("#tMain").innerText(), /09:02 → 10:52/); assert.match(await p.locator("[data-off]").innerText(), off);
        assert.ok(await p.evaluate(() => document.querySelector("#panel").scrollWidth <= innerWidth), "no sideways scroll");
        await p.click("[data-pt='1']"); await p.click("[data-do=night]"); await p.waitForSelector(".tnight"); assert.match(await p.locator(".tnight").innerText(), sleep);
        await p.click("[data-wake]"); await p.selectOption("[data-off]", "0"); await p.waitForFunction(() => /Morbegno,s;46\.46800/.test(location.hash));
        if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/viaggio-${lang}.png` });
        assert.deepEqual(errors, []); await ctx.close();
      }
    } finally { await browser.close(); }
  });
}

/* the trips in the profile (Rick 31/12/2026): saved, changed later in the same place, copied, still the same after a reload */
if (chromium) {
  test("a bike trip saved in the profile, opened again, changed, copied and removed", { timeout: 150000 }, async () => {
    const browser = await chromium.launch(), LINK = "#/cicloviaggio?d=2027-02-06&h=0800&p=45.85600,9.39300,Lecco;46.21570,10.16670,Tirano,s;46.46800,10.37200,Bormio&m=oo&o=0.0900.1050.Treno;1.1100.1230.Bus";
    try {
      for (const [lang, saved, dirty, count] of [["it", /Salvato nel profilo/, /Modifiche da salvare/, /treni e bus/], ["en", /Saved in your profile/, /Changes to save/, /trains and buses/], ["es", /Guardado en tu perfil/, /Cambios sin guardar/, /trenes y buses/]]) {
        const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true }), errors = [], shot = async (n) => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/salvati-${n}-${lang}.png` }); };
        await ctx.addInitScript((l) => { localStorage.setItem("locaride_lang", l); localStorage.setItem("lr_tip_dots", "1"); }, lang);
        await ctx.addInitScript(fakeFirebase, [{ "users/u1": {} }, { uid: "u1", email: "m@example.com", displayName: "Mario", emailVerified: true }]);
        await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
        const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(e.message)); const trips = () => p.evaluate(() => Object.entries(window.__db).filter(([k]) => k.startsWith("users/u1/trips/")).map(([k, v]) => ({ k, ...v })));
        const fits = async (w) => assert.ok(await p.evaluate(() => document.querySelector("#panel").scrollWidth <= innerWidth), "no sideways scroll: " + w);
        await p.goto(BASE_URL + LINK); await p.waitForSelector("#tSave", { timeout: 45000 }); assert.equal(await p.locator(".tsaved").count(), 0, "a link is nobody's trip yet");
        await p.click("#tSave"); await p.waitForSelector("#tripName"); assert.equal(await p.inputValue("#tripName"), "Lecco → Bormio"); await p.fill("#tripName", "Valtellina"); await p.click("#tSaveF [value=save]");
        await p.waitForSelector(".tsaved"); assert.match(await p.locator(".tsaved").innerText(), saved); assert.equal(await p.locator("#tSaveNow").count(), 0); let l = await trips(); assert.equal(l.length, 1); assert.equal(l[0].name, "Valtellina"); assert.equal(l[0].moves, 2);
        // in the profile, and back to the page to change it: the same trip, not a second one
        await p.evaluate(() => { location.hash = "#/profilo"; }); await p.waitForSelector("[data-topen]", { timeout: 30000 }); assert.match(await p.locator("#trips").innerText(), /Valtellina/); assert.match(await p.locator("#trips").innerText(), count); await p.locator("#trips").scrollIntoViewIfNeeded(); await fits("profile"); await shot("profilo");
        await p.click("[data-topen='0']"); await p.waitForSelector(".tsaved"); assert.equal(await p.locator("#tSaveNow").count(), 0);
        await p.click("[data-pt='1']"); await p.click("[data-do=night]"); await p.waitForSelector("#tSaveNow"); assert.match(await p.locator(".tsaved").innerText(), dirty); await fits("trip"); await shot("modifica");
        const now = l;
        await p.click("#tSaveNow"); await p.waitForFunction(() => !document.querySelector("#tSaveNow") && document.querySelector(".tsaved")); l = await trips(); assert.equal(l.length, 1); assert.equal(l[0].k, now[0].k); assert.notEqual(l[0].hash, now[0].hash); assert.equal(l[0].name, "Valtellina");
        // the page reloaded: still that trip; another link: not that trip
        await p.reload(); await p.waitForSelector(".tsaved", { timeout: 45000 }); await p.evaluate((h) => { location.hash = h; }, LINK.replace("h=0800", "h=0730")); await p.waitForFunction(() => document.querySelector("#tSave") && !document.querySelector(".tsaved"), null, { timeout: 15000 });
        // a copy, then one of them removed with two taps
        await p.click("#tSave"); await p.fill("#tripName", "Uno"); await p.click("#tSaveF [value=save]"); await p.waitForSelector(".tsaved"); await p.click("#tSave"); await p.waitForSelector("#tSaveF [value=new]"); await p.fill("#tripName", "Due"); await p.click("#tSaveF [value=new]"); await p.waitForFunction(() => /Due/.test(document.querySelector(".tsaved").innerText)); assert.deepEqual((await trips()).map((x) => x.name).sort(), ["Due", "Uno"]);
        await p.evaluate(() => { location.hash = "#/profilo"; }); await p.waitForSelector("[data-tdel='1']"); await p.click("[data-tdel='0']"); assert.equal((await trips()).length, 2, "one tap is not enough"); await p.click("[data-tdel='0']"); await p.waitForFunction(() => document.querySelectorAll("[data-tdel]").length === 1); assert.equal((await trips()).length, 1);
        assert.deepEqual(errors, []); await ctx.close();
      }
    } finally { await browser.close(); }
  });
}

/* the trip on the map (Rick 31/12/2026): places tapped and dragged; a long stretch when brouter.de makes us wait: rough figures at
   once, the real ones later, the day of the last arrival, and nothing asked again after a reload */
if (chromium) {
  const osrm = (u) => { const ll = /driving\/([^?]+)/.exec(u)[1].split(";").map((x) => x.split(",").map(Number)), c = []; for (let k = 1; k < ll.length; k++) for (let i = 0; i < 60; i++) c.push([ll[k - 1][0] + (ll[k][0] - ll[k - 1][0]) * i / 60, ll[k - 1][1] + (ll[k][1] - ll[k - 1][1]) * i / 60]); c.push(ll[ll.length - 1]); return { code: "Ok", routes: [{ distance: 330000, geometry: { coordinates: c } }], waypoints: ll.map((l) => ({ location: l, distance: 1 })) }; };
  const brouter = (u) => { const ll = new URL(u).searchParams.get("lonlats").split("|").map((x) => x.split(",").map(Number)), c = []; for (let k = 1; k < ll.length; k++) for (let i = 0; i < 40; i++) c.push([ll[k - 1][0] + (ll[k][0] - ll[k - 1][0]) * i / 40, ll[k - 1][1] + (ll[k][1] - ll[k - 1][1]) * i / 40, 100 + (i % 40) * 5]); c.push([...ll[ll.length - 1], 100]); return { features: [{ geometry: { coordinates: c }, properties: { "track-length": String((ll.length - 1) * 40000), "filtered ascend": String((ll.length - 1) * 200) } }] }; };
  const H = { "access-control-allow-origin": "*" };
  test("bike trip on the map: two taps for start and finish, a stop added and dragged, undone, from the search too", { timeout: 180000 }, async () => {
    const browser = await chromium.launch();
    try {
      for (const [lang, w, big] of [["it", ["Parti da qui", "Arrivi qui", "Passa di qui", "Annulla", "Usa questo punto"], true], ["en", ["Start here", "Finish here", "Ride through here", "Cancel", "Use this point"], true], ["es", ["Salir de aquí", "Llegar aquí", "Pasar por aquí", "Cancelar", "Usar este punto"], false]]) {
        const ctx = await browser.newContext(big ? { viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 860 } }), errors = [], shot = async (n) => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/mappa-${n}-${lang}.png` }); };
        await ctx.addInitScript((l) => { localStorage.setItem("locaride_lang", l); localStorage.setItem("lr_tip_dots", "1"); }, lang);
        await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
        await ctx.route(/routing\.openstreetmap\.de/, (r) => r.fulfill({ headers: H, json: osrm(r.request().url()) })); await ctx.route(/brouter\.de\/brouter\?/, (r) => r.fulfill({ headers: H, json: brouter(r.request().url()) }));
        let town = 0; await ctx.route(/nominatim.*reverse/, (r) => r.fulfill({ headers: H, json: { address: { village: "Paese " + ++town } } }));
        const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(e.message)); const btn = (t) => p.locator("#tBar .btn", { hasText: t }), hash = () => p.evaluate(() => decodeURIComponent(location.hash));
        await p.goto(BASE_URL + "#/cicloviaggio"); await p.waitForSelector("#tForm [data-q=a]", { timeout: 45000 }); await shot("vuota");
        if (big) await p.click("#tBig"); const box = await p.locator("#mapBox").boundingBox(), tap = (x, y) => (big ? p.touchscreen.tap(box.x + box.width * x, box.y + box.height * y) : p.mouse.click(box.x + box.width * x, box.y + box.height * y));
        await p.waitForTimeout(1200); await tap(0.3, 0.3); await btn(w[0]).click(); await tap(0.7, 0.5); await p.waitForSelector("#tBar .btn"); await shot("tocco"); await btn(w[1]).click(); assert.equal(await p.locator(".tmk").count(), 2);
        await p.locator("#tBar .btn.pri").click(); await p.waitForSelector("[data-prop='-1']"); assert.match(await p.locator("#tForm").innerText(), /Paese 1[\s\S]*Paese 2/); await p.click("[data-prop='-1']"); await p.waitForSelector(".tbigl"); assert.equal(await p.locator("#mapBox.big").count(), 0);
        // a stop in the middle from the map, dragged, put back
        if (big) await p.click("#tBig"); await p.waitForTimeout(1200); await tap(0.5, 0.35); await btn(w[2]).click(); await p.waitForFunction(() => document.querySelectorAll(".tmk").length === 3 && /Paese 3/.test(decodeURIComponent(location.hash))); const was = await hash(); await shot("tappa");
        const m = await p.locator(".tmk[data-n='1']").boundingBox(), x = m.x + 22, y = m.y + 22;
        if (big) { const c = await ctx.newCDPSession(p), t = (type, a, b) => c.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: a, y: b }] }); await t("touchStart", x, y); for (let i = 1; i <= 8; i++) await t("touchMove", x + i * 6, y + i * 8); await t("touchEnd"); }
        else { await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 48, y + 64, { steps: 8 }); await p.mouse.up(); }
        await p.waitForFunction(() => /Paese 4/.test(decodeURIComponent(location.hash))); assert.equal(await p.locator(".tmk").count(), 3); assert.notEqual(await hash(), was); await shot("spostata"); await btn(w[3]).click(); await p.waitForFunction((h) => decodeURIComponent(location.hash) === h, was);
        if (big) { await p.click("#tSmall"); assert.equal(await p.locator("#tBar").count(), 0); }
        // the search dialog: the point is chosen on the map
        await p.click("#tAdd"); await p.click("[data-map]"); await p.waitForSelector("#tBar"); await p.waitForTimeout(1200); await tap(0.6, 0.3); await btn(w[4]).click(); await p.waitForFunction(() => /Paese 5/.test(decodeURIComponent(location.hash)) && document.querySelectorAll(".tpt").length === 4); assert.equal(await p.locator("#mapBox.big").count(), 0);
        assert.ok(await p.evaluate(() => document.querySelector("#panel").scrollWidth <= innerWidth), "no sideways scroll");
        await p.evaluate(() => { location.hash = "#/giro"; }); await p.waitForFunction(() => !document.querySelector(".tmk")); assert.deepEqual(errors, []); await ctx.close();
      }
    } finally { await browser.close(); }
  });
  test("a long bike trip while brouter.de refuses: rough figures, then the real ones; every arrival has its day; kept after a reload", { timeout: 180000 }, async () => {
    const browser = await chromium.launch();
    try {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true }), errors = []; let asked = 0, on = 0, top = 0, refuse = 2;
      await ctx.addInitScript(() => { localStorage.setItem("locaride_lang", "it"); localStorage.setItem("lr_tip_dots", "1"); });
      await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
      await ctx.route(/routing\.openstreetmap\.de/, (r) => r.fulfill({ headers: H, json: osrm(r.request().url()) }));
      await ctx.route(/brouter\.de\/brouter\?/, async (r) => { asked++; top = Math.max(top, ++on); await new Promise((k) => setTimeout(k, 150)); on--; if (refuse-- > 0) return r.fulfill({ status: 403, headers: H, body: "Please, retry later!" }); r.fulfill({ headers: H, json: brouter(r.request().url()) }); });
      const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(e.message)); const text = () => p.locator("#tMain").innerText();
      await p.goto(BASE_URL + "#/cicloviaggio?d=2027-06-12&h=0800&p=44.69800,10.63100,Reggio%20Emilia;46.89700,11.43000,Vipiteno;48.13700,11.57500,Monaco&m=bb");
      await p.waitForFunction(() => /Metri indicativi/.test(document.querySelector("#tMain")?.innerText || ""), null, { timeout: 45000 }); assert.match(await text(), /Circa 330 km/); if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/lunga-circa.png`, fullPage: false });
      await p.waitForFunction(() => /\+[\d.]+ m/.test(document.querySelector("#tMain").innerText) && !/Circa/.test(document.querySelector("#tMain").innerText), null, { timeout: 60000 });
      assert.equal(await p.locator(".tbigl").count(), 2); assert.ok(top <= 2, "at a time: " + top); assert.ok(asked <= 8, "questions: " + asked);
      const heads = await p.locator(".tday").allInnerTexts(); assert.ok(heads.length >= 2 && /^Giorno 1/.test(heads[0]) && /^Giorno [2-9]/.test(heads.at(-1)), JSON.stringify(heads));
      assert.ok(await p.evaluate(() => { const r = [...document.querySelectorAll(".tline > li")], z = r.findIndex((x) => x.classList.contains("z")); return r.slice(0, z).findLast((x) => x.matches(".tday")) === [...document.querySelectorAll(".tday")].at(-1); }), "the last arrival stands under its own day");
      assert.match(await p.locator(".tsum").innerText(), /→ [a-z]{3} \d+ giu · \d\d:\d\d/); await p.evaluate(() => document.querySelector(".tsum").scrollIntoView({ block: "end" })); if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/lunga.png` });
      const n = asked; await p.waitForTimeout(500); await p.reload(); await p.waitForFunction(() => document.querySelectorAll(".tbigl").length === 2, null, { timeout: 45000 }); assert.equal(asked, n, "kept on the device: nothing asked again"); assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}

/* The events page shows where the events are (1/1/2027): on a phone the map sits in the page, on a computer beside it.
   An event with a page of its own opens from the map's card. */
if (chromium) {
  test("events: the map is in the page on a phone, a picked event links to its own page", { timeout: 90000 }, async () => {
    const browser = await chromium.launch();
    try {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await ctx.addInitScript(() => { try { localStorage.setItem("locaride_lang", "it"); } catch { /* ignore */ } });
      await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
      const page = await ctx.newPage(), errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(BASE_URL + "#/eventi?e=giro2027-t16");
      await page.waitForSelector("#evSel a[href*='/eventi/giro-d-italia-2027-tappa-16/']", { timeout: 45000 });
      assert.ok(await page.locator("#map.boxed").count(), "the map is inside the page");
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "no sideways scroll");
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}

/* a GPX opened as a ride (Rick 02/01/2027, "like Garmin Connect"): the file's own line, kept through a reload, and the router is asked only
   when the rider wants to edit it */
if (chromium) {
  test("giro: a GPX opens as a whole ride, stays as it is after a reload, and becomes editable on request", { timeout: 90000 }, async () => {
    const browser = await chromium.launch();
    try {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: "block" }); let asked = 0;
      await ctx.addInitScript(() => { try { localStorage.setItem("locaride_lang", "it"); } catch { /* ignore */ } });
      await ctx.route(/openfreemap\.org|amazonaws\.com|open-meteo\.com|nominatim\.openstreetmap\.org/, (r) => r.abort());
      await ctx.route(/brouter\.de|routing\.openstreetmap\.de|project-osrm\.org/, (r) => { if (!/\/profile$/.test(r.request().url())) asked++; return r.abort(); });
      const p = await ctx.newPage(), errors = []; p.on("pageerror", (e) => errors.push(e.message));
      const pts = Array.from({ length: 401 }, (_, i) => `<trkpt lat="${(45.5 + i * 0.0005).toFixed(5)}" lon="10.70000"><ele>${200 + (i < 200 ? i * 3 : (400 - i) * 3)}</ele></trkpt>`).join("");
      const file = { name: "domenica.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(`<gpx><trk><name>Domenica sul lago</name><trkseg>${pts}</trkseg></trk></gpx>`) };
      const open = async (f) => { const [ch] = await Promise.all([p.waitForEvent("filechooser"), p.click("#gopen")]); await ch.setFiles(f); };
      await p.goto(BASE_URL + "#/giro"); await p.waitForSelector("#gopen", { timeout: 45000 });
      await open({ name: "x.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from("niente") });
      await p.waitForFunction(() => /non trovo una traccia/.test(document.body.innerText));
      await open(file);
      await p.waitForSelector("[data-gs]"); assert.equal(await p.locator("[data-gs]").count(), 5); assert.equal(await p.locator('[data-gs][aria-pressed="true"]').getAttribute("data-gs"), "bici");
      await p.click('[data-gs="gravel"]');
      const shown = () => p.waitForFunction(() => { const t = document.querySelector("#panel").innerText; return /Domenica sul lago/.test(t) && /22,2/.test(t) && /\b600\b/.test(t) && !document.querySelector("#panel .stops"); }, null, { timeout: 20000 });
      await shown(); assert.equal(await p.locator('[data-sport="gravel"]').getAttribute("aria-pressed"), "true"); await p.reload(); await p.waitForSelector("#gedit", { timeout: 45000 }); await shown();
      assert.equal(asked, 0, "the file's line is not routed again");
      const req = p.waitForRequest((r) => /brouter\?/.test(r.url()), { timeout: 20000 });
      await p.evaluate(() => document.querySelector("#gedit").click()); await p.click("#askYes");
      await p.waitForSelector("#panel .stops", { timeout: 20000 });
      await p.waitForFunction(() => !document.querySelector("#gedit")); await req;                       // editing asks the router
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}

/* Android, "Condividi" on a GPX -> LocaRide (Rick 02/01/2027): the browser sends the file as a form to ./apri-gpx, sw.js takes it */
if (chromium) {
  test("giro: a GPX shared from another app opens through the service worker, once", { timeout: 90000 }, async () => {
    const browser = await chromium.launch();
    try {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await ctx.addInitScript(() => { try { localStorage.setItem("locaride_lang", "it"); } catch { /* ignore */ } });
      await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
      const p = await ctx.newPage(), errors = []; p.on("pageerror", (e) => errors.push(e.message));
      await p.goto(BASE_URL + "#/giro"); await p.waitForSelector("#gopen", { timeout: 45000 });
      await p.evaluate(async () => { await navigator.serviceWorker.register("./sw.js"); await navigator.serviceWorker.ready; if (!navigator.serviceWorker.controller) await new Promise((r) => navigator.serviceWorker.addEventListener("controllerchange", r, { once: true })); });
      const share = () => p.evaluate(() => {
        const pts = Array.from({ length: 60 }, (_, i) => `<trkpt lat="${(46 + i * 0.001).toFixed(5)}" lon="11"><ele>${500 + i}</ele></trkpt>`).join(""), dt = new DataTransfer();
        dt.items.add(new File([`<gpx><trk><name>Da un'altra app</name><type>hiking</type><trkseg>${pts}</trkseg></trk></gpx>`], "x.gpx"));
        const f = document.createElement("form"); f.method = "POST"; f.action = "./apri-gpx"; f.enctype = "multipart/form-data"; const i = document.createElement("input"); i.type = "file"; i.name = "gpx"; i.files = dt.files; f.append(i); document.body.append(f); f.submit();
      });
      await Promise.all([p.waitForNavigation(), share()]);
      await p.waitForSelector("[data-gs]", { timeout: 45000 }); assert.equal(await p.locator('[data-gs][aria-pressed="true"]').getAttribute("data-gs"), "escursione", "the file says so");
      await p.click('[data-gs="escursione"]'); await p.waitForFunction(() => /Da un'altra app/.test(document.querySelector("#panel").innerText), null, { timeout: 20000 });
      assert.equal(new URL(p.url()).hash, "#/giro"); await p.reload(); await p.waitForSelector("#gedit", { timeout: 45000 }); await p.waitForTimeout(500);
      assert.equal(await p.locator("[data-gs]").count(), 0, "not asked again"); assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}
