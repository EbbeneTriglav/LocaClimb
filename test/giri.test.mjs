// Giri consigliati: pure helpers (scripts/lib/giri.mjs) and the catalog itself (data/giri/catalogo.json).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { goodMonths, seasons, kmCheck, livello, routeStops, matchClimb, thin, monthlyClimate, validateCatalog, norm } from "../scripts/lib/giri.mjs";

const month = (tTop, tStart = tTop + 8, rain = 6) => ({ tTop, tStart, rain });

test("a mild Apennine climb is good in spring and autumn, not in the summer heat or winter cold", () => {
  // 1000 m top: Jan 4, Feb 5, Mar 9, Apr 13, May 17, Jun 22, Jul 25, Aug 25, Sep 20, Oct 15, Nov 9, Dec 5 (start +8, Jul/Aug 33)
  const tops = [4, 5, 9, 13, 17, 22, 25, 25, 20, 15, 9, 5];
  const m = tops.map((t, i) => month(t, i === 6 || i === 7 ? 33 : t + 8));
  const good = goodMonths(m, 1000);
  assert.deepEqual(good.map((g) => g.ok), [false, false, true, true, true, true, false, false, true, true, true, false]);
  assert.equal(good[6].why, "caldo");
  assert.equal(good[0].why, "freddo");
  const s = seasons(good);
  assert.equal(s.primavera, "ideale");
  assert.equal(s.autunno, "ideale");
  assert.equal(s.estate, null);
  assert.equal(s.inverno, null);
});

test("a high pass is closed November-May even on a warm spell", () => {
  const good = goodMonths(Array.from({ length: 12 }, () => month(12, 20)), 2758);
  assert.deepEqual(good.map((g) => g.ok), [false, false, false, false, false, true, true, true, true, true, false, false]);
  assert.equal(good[4].why, "chiuso");
});

test("a Mallorca or Riviera ride is a winter ride", () => {
  const good = goodMonths([15, 15, 17, 19, 22, 26, 29, 29, 26, 22, 18, 15].map((t) => month(t, t + 1)), 400);
  assert.equal(seasons(good).inverno, "ideale");
  assert.equal(good[6].why, "caldo");
});

test("missing climate data never makes a month good", () => {
  assert.equal(goodMonths([null, { tTop: null }], 500).every((g) => !g.ok), true);
});

test("km check: same ride within 12% or 3 km", () => {
  assert.equal(kmCheck(140, 138), "ok");
  assert.equal(kmCheck(160, 138), "da_verificare");
  assert.equal(kmCheck(12, 10), "ok");
  assert.equal(kmCheck(50, null), null);
});

test("route stops close loops and come back on out-and-back rides", () => {
  const S = "S", A = "A", B = "B";
  assert.deepEqual(routeStops(S, [A, B], "anello"), [S, A, B, S]);
  assert.deepEqual(routeStops(S, [A, B], "andata-ritorno"), [S, A, B, A, S]);
  assert.deepEqual(routeStops(S, [A, B], "lineare"), [S, A, B]);
});

test("a via-point matches our climbs only by full name and only near the start", () => {
  const climbs = [{ name: "Passo San Pellegrino", lat: 46.38, lon: 11.79 }, { name: "San Pellegrino in Alpe", lat: 44.19, lon: 10.47 }];
  assert.equal(matchClimb("San Pellegrino in Alpe", climbs, [44.3, 10.6]).lat, 44.19);
  assert.equal(matchClimb("Passo San Pellegrino", climbs, [44.3, 10.6]), null);   // 260 km away: not the same giro
  assert.equal(norm("Passo Gavia"), norm("Gavia"));   // "Passo" is noise in a name
});

test("thin keeps the ends and rounds the coordinates", () => {
  const tr = Array.from({ length: 101 }, (_, i) => [45 + i * 0.0001, 10, 500 + i]);   // ~11 m apart
  const t = thin(tr, 80);
  assert.deepEqual(t[0], [45, 10, 500]);
  assert.deepEqual(t.at(-1), [45.01, 10, 600]);
  assert.ok(t.length < 20);
});

test("monthly climate: mean max temperature and wet days per year", () => {
  const daily = { time: ["2020-01-01", "2020-01-02", "2021-01-01", "2020-07-01"], temperature_2m_max: [2, 4, 6, 30], precipitation_sum: [0, 3, 1, 0] };
  const m = monthlyClimate(daily);
  assert.deepEqual(m[0], { tmax: 4, rain: 1 });
  assert.deepEqual(m[6], { tmax: 30, rain: 0 });
  assert.equal(m[3], null);
});

test("the catalog is valid, has at least 500 giri and cites a source for each", () => {
  const doc = JSON.parse(fs.readFileSync(new URL("../data/giri/catalogo.json", import.meta.url), "utf8"));
  assert.deepEqual(validateCatalog(doc), []);
  assert.ok(doc.giri.length >= 500, `solo ${doc.giri.length} giri`);
  const sources = new Set(doc.giri.map((g) => g.fonte.tipo));
  for (const t of ["ente_turistico", "giro_di_rick", "classico"]) assert.ok(sources.has(t), t);
});

test("validateCatalog catches the mistakes that matter", () => {
  const bad = { giri: [
    { id: "a", nome: "A", fonte: { tipo: "ente_turistico", nome: "X" }, stato: "da_tracciare", partenza: null, passaggi: [], forma: "anello", tipo: "strada" },
    { id: "a", nome: "B", fonte: { tipo: "giro_di_rick", nome: "R", url: "https://www.strava.com/activities/1" }, stato: "da_definire", forma: "anello", tipo: "strada" },
  ] };
  const e = validateCatalog(bad).join("\n");
  assert.match(e, /senza partenza/);
  assert.match(e, /doppio/);
  assert.match(e, /Strava/);
});

test("validateCatalog: a giro can be defined by the source's own points instead of names", () => {
  const base = { nome: "T", fonte: { tipo: "ente_turistico", nome: "Visit Trentino" }, stato: "da_tracciare", partenza: null, passaggi: [], forma: "lineare", tipo: "strada" };
  assert.deepEqual(validateCatalog({ giri: [{ ...base, id: "ok", punti: [[46.2, 11.09], [46.16, 11.05]] }] }), []);
  const e = validateCatalog({ giri: [
    { ...base, id: "one", punti: [[46.2, 11.09]] },
    { ...base, id: "nan", punti: [[46.2, "x"], [46.1, 11]] },
    { ...base, id: "flip", punti: [[146.2, 11], [46.1, 11]] },
  ] }).join("\n");
  assert.match(e, /one: punti/); assert.match(e, /nan: punti/); assert.match(e, /flip: punti/);
});

test("livello: easy rides are found, short steep ones are not easy", () => {
  assert.equal(livello(78, 35), "facile");          // Modena - Ferrara
  assert.equal(livello(58, 387), "facile");         // Terre del Lambrusco
  assert.equal(livello(40, 1000), "medio");         // short but steep: not easy
  assert.equal(livello(141, 320), "impegnativo");   // long flat day
  assert.equal(livello(98, 2000), "impegnativo");
  assert.equal(livello(138, 4230), "epico");        // Maratona dles Dolomites
  assert.equal(livello(null, 500), null);
});

test("an Alpine summer with many wet days is still a summer ride (ERA5 drizzle, first run 28/11/2026)", () => {
  // Passo Manghen, 2046 m: Jun-Sep 15-16 C at the top but 21-23 'wet days' a month in ERA5
  const tops = [-2.2, -0.2, 1.5, 4.7, 8.7, 14.9, 16.4, 16.3, 12, 8.1, 2.1, -0.8];
  const good = goodMonths(tops.map((t) => ({ tTop: t, tStart: t + 10, rain: 22 })), 2046);
  assert.deepEqual(good.map((g) => g.ok), [false, false, false, false, false, true, true, true, true, true, false, false]);
  assert.equal(seasons(good).estate, "ideale");
});

test("climbsOnTrack: the road over the top counts, a valley road below it does not", async () => {
  const { climbGrid, climbsOnTrack } = await import("../scripts/lib/giri.mjs");
  const grid = climbGrid([{ id: "pass", lat: 46.1732, lon: 11.4416, ele: 2042 }, { id: "far", lat: 46.30, lon: 11.60, ele: 900 }]);
  assert.deepEqual(climbsOnTrack([[46.17, 11.44, 1990], [46.1733, 11.4417, 2040]], grid), ["pass"]);
  assert.deepEqual(climbsOnTrack([[46.1733, 11.4417, 1700]], grid), []);       // 340 m below: a tunnel or the valley
  assert.deepEqual(climbsOnTrack([[46.1760, 11.4416, 2030]], grid), []);       // 300 m away
  assert.deepEqual(climbsOnTrack(null, grid), []);
});
