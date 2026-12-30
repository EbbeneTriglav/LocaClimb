// scripts/lib/download.mjs - OSM extract download with mirrors and retries (16/11/2026)
import { test } from "node:test";
import assert from "node:assert/strict";
import { mirrors, why, fetchWithRetry, UA, geofabrikFolder, mixedDumps, covered } from "../scripts/lib/download.mjs";
import { readFile } from "node:fs/promises";

const GF = "https://download.geofabrik.de/north-america/us/maine-latest.osm.pbf";
const res = (status) => ({ status, ok: status >= 200 && status < 300 });
const fake = (plan) => { const calls = []; return { calls, fetchImpl: async (u, o) => { calls.push([u, o]); const x = plan(u, calls.length); if (x instanceof Error) throw x; return res(x); } }; };
const opts = (f) => ({ fetchImpl: f.fetchImpl, sleep: async () => {}, log: () => {} });

test("geofabrikFolder: <parent>/<id>/<id>-latest.osm.pbf (Geofabrik layout since 11/2026)", () => {
  assert.equal(geofabrikFolder("https://download.geofabrik.de/europe/france/alsace-latest.osm.pbf"), "https://download.geofabrik.de/europe/france/alsace/alsace-latest.osm.pbf");
  assert.equal(geofabrikFolder("https://download.geofabrik.de/north-america/us/idaho-latest.osm.pbf"), "https://download.geofabrik.de/north-america/us/idaho/idaho-latest.osm.pbf");
  assert.equal(geofabrikFolder("https://download.geofabrik.de/europe/italy-latest.osm.pbf"), "https://download.geofabrik.de/europe/italy/italy-latest.osm.pbf");
  assert.equal(geofabrikFolder("https://download.geofabrik.de/europe/france/alsace/alsace-latest.osm.pbf"), null, "already new");
  assert.equal(geofabrikFolder("https://example.org/x-latest.osm.pbf"), null);
});

test("mirrors: new Geofabrik layout first, then the URL as given, then the osm.fr paths; other URLs alone", () => {
  assert.deepEqual(mirrors("https://download.geofabrik.de/europe/france/rhone-alpes-latest.osm.pbf"), [
    "https://download.geofabrik.de/europe/france/rhone-alpes/rhone-alpes-latest.osm.pbf",
    "https://download.geofabrik.de/europe/france/rhone-alpes-latest.osm.pbf",
    "https://download.openstreetmap.fr/extracts/europe/france/rhone-alpes.osm.pbf",
    "https://download.openstreetmap.fr/extracts/europe/france/rhone_alpes.osm.pbf"]);
  assert.equal(mirrors(GF).length, 4, "new layout, as given, osm.fr dash and underscore paths");
  assert.deepEqual(mirrors("https://example.org/x.pbf"), ["https://example.org/x.pbf"]);
});

test("a mirror answering 404 is dropped; Geofabrik's transient failures are retried until it works", async () => {
  const net = Object.assign(new Error("fetch failed"), { cause: { code: "ECONNRESET" } });
  const f = fake((u, n) => (u.includes("openstreetmap.fr") ? 404 : n < 5 ? net : 200));
  let saved = 0;
  const used = await fetchWithRetry(GF, async () => { saved++; }, opts(f));
  assert.equal(used, "https://download.geofabrik.de/north-america/us/maine/maine-latest.osm.pbf", "new Geofabrik layout first"); assert.equal(saved, 1);
  const fr = f.calls.filter(([u]) => u.includes("openstreetmap.fr")).map(([u]) => u);
  assert.equal(fr.length, new Set(fr).size, "each osm.fr path asked once, then dropped");
  assert.equal(f.calls[0][1].headers["User-Agent"], UA);
});

test("gives up after the waits with the same error message as before", async () => {
  const f = fake(() => new Error("fetch failed"));
  await assert.rejects(fetchWithRetry(GF, async () => {}, { ...opts(f), waits: [1, 1, 1] }), /download exhausted: /);
  assert.equal(f.calls.length, 4, "first try + one per wait");
  const g = fake(() => 404);
  await assert.rejects(fetchWithRetry(GF, async () => {}, opts(g)), /download exhausted/, "every candidate 404: stop at once");
  assert.equal(g.calls.length, 4);
});

test("why() shows the network cause hidden behind \"fetch failed\"", () => {
  assert.equal(why(Object.assign(new Error("fetch failed"), { cause: { code: "UND_ERR_CONNECT_TIMEOUT" } })), "fetch failed (UND_ERR_CONNECT_TIMEOUT)");
  assert.equal(why(new Error("HTTP 500")), "HTTP 500");
});

test("parts from different dumps (mirror, cache) are time-filtered after the merge; Geofabrik-only builds are not (28/11/2026)", async () => {
  const OF = "https://download.openstreetmap.fr/extracts/europe/spain.osm.pbf";
  const G2 = "https://download.geofabrik.de/europe/france/aquitaine/aquitaine-latest.osm.pbf";
  assert.equal(mixedDumps([GF, G2]), false, "one Geofabrik planet: same versions, merge keeps one");
  assert.equal(mixedDumps([OF]), false, "a single part never has two versions");
  assert.equal(mixedDumps([G2, OF]), true, "confine-fr-es 27/11: Geofabrik refused, osm.fr parts of other days");
  assert.equal(mixedDumps([OF, OF]), true);
  assert.equal(mixedDumps([GF, null]), true, "a cached part: its day is unknown");
  assert.equal(mixedDumps([]), false);
  const src = await readFile(new URL("../scripts/build_osm_passes.mjs", import.meta.url), "utf8");
  assert.match(src, /used\.push\(await download\(PBF_URLS\[i\], f\)\)/);
  assert.match(src, /const mixed = mixedDumps\(used\);[\s\S]{0,400}"time-filter", WORK \+ "\/merged_all\.osm\.pbf", "-o", WORK \+ "\/merged\.osm\.pbf"/,
    "the newest-version file keeps the name merged.osm.pbf (the shade step of osm-expand reads it)");
  assert.ok(src.indexOf('"time-filter"') < src.indexOf('osmium extract bbox'), "before the bbox extract that failed");
});

test("Italian macro-regions fall back on osm.fr's whole Italy, only when the build clips its zone, and only once (30/12/2026)", async () => {
  const it = (r) => "https://download.geofabrik.de/europe/italy/" + r + "-latest.osm.pbf", FR = "https://download.openstreetmap.fr/extracts/europe/italy.osm.pbf";
  assert.deepEqual(mirrors(it("centro"), true), ["https://download.geofabrik.de/europe/italy/centro/centro-latest.osm.pbf", it("centro"), FR]);
  assert.ok(!mirrors(it("centro")).includes(FR), "no bbox (Italy's refresh, italy-sud): never the whole country");
  assert.equal(mirrors(GF, true).length, 4, "other zones as before");
  const refused = Object.assign(new Error("fetch failed"), { cause: { code: "ECONNREFUSED" } });
  const f = fake((u) => (u.includes("geofabrik.de") ? refused : 200));
  assert.equal(await fetchWithRetry(it("nord-ovest"), async () => {}, { ...opts(f), clip: true }), FR);
  assert.equal(f.calls.length, 3, "third try, after 45 s");
  assert.equal(covered(it("nord-est"), [FR]), true, "er needs three parts: the country file already holds them");
  assert.equal(covered(it("nord-est"), [it("nord-ovest")]), false);
  assert.equal(covered("https://download.geofabrik.de/europe/austria-latest.osm.pbf", [FR]), false);
  const src = await readFile(new URL("../scripts/build_osm_passes.mjs", import.meta.url), "utf8");
  assert.match(src, /clip: !!BBOX/);
});
