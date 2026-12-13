// Giri consigliati in the v2 app (v2/lib/giri.mjs): which giri show, in which order, and the link to the route builder.
import { test } from "node:test";
import assert from "node:assert/strict";
import { seasonOf, readyGiri, pickGiri, giroHash, goodMonthsText, monthRuns } from "../v2/lib/giri.mjs";
import { decodeStops } from "../v2/lib/route.mjs";

const giro = (id, over = {}) => ({
  id, nome: id, tipo: "strada", regione: "X", fonte: { tipo: "ente_turistico", nome: "Fonte" },
  calcolo: { esito: "ok", km: 50, disl: 400, livello: "facile", controllo_km: "ok", partenza_ll: [45, 10],
    tappe: [[45, 10], [45.1, 10.1], [45, 10]], stagioni: { inverno: null, primavera: "ideale", estate: "buona", autunno: "ideale" },
    mesi: [0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0], ...over },
});

test("meteorological seasons", () => {
  assert.equal(seasonOf(new Date(2026, 11, 1)), "inverno");
  assert.equal(seasonOf(new Date(2027, 1, 28)), "inverno");
  assert.equal(seasonOf(new Date(2027, 2, 1)), "primavera");
  assert.equal(seasonOf(new Date(2027, 6, 15)), "estate");
  assert.equal(seasonOf(new Date(2027, 9, 15)), "autunno");
});

test("only giri our pipeline traced and checked are shown", () => {
  const list = readyGiri({ giri: [
    giro("ok"),
    giro("verify", { controllo_km: "da_verificare" }),
    giro("failed", { esito: "punto_non_trovato" }),
    { id: "notyet", calcolo: null },
    giro("nostops", { tappe: [[45, 10]] }),
    giro("nokm", { controllo_km: null }),
    { ...giro("classic", { controllo_km: null }), fonte: { tipo: "classico", nome: "GPM" } },
  ] });
  assert.deepEqual(list.map((g) => g.id), ["ok", "classic"]);   // no source km to check against: hidden
  assert.deepEqual(readyGiri(null), []);
});

test("season and level filter; nearest first wherever you are (Rick 29/11), the ideal season breaks ties", () => {
  const list = [
    giro("far-ideal", { partenza_ll: [46, 11] }),
    giro("near-good", { partenza_ll: [45, 10], stagioni: { primavera: "buona" } }),
    giro("near-ideal", { partenza_ll: [45, 10.01] }),
    giro("hard", { livello: "impegnativo" }),
    giro("winter-only", { stagioni: { inverno: "ideale" } }),
  ];
  const dist = (a, b) => Math.hypot(a.lat - b.lat, a.lon - b.lon);
  const ids = pickGiri(list, { stagione: "primavera", livello: "facile", here: { lat: 45, lon: 10 }, dist }).map((r) => r.g.id);
  assert.deepEqual(ids, ["near-good", "near-ideal", "far-ideal"]);
  const tie = [giro("good", { stagioni: { primavera: "buona" } }), giro("ideal")];
  assert.deepEqual(pickGiri(tie, { stagione: "primavera", here: { lat: 45, lon: 10 }, dist }).map((r) => r.g.id), ["ideal", "good"]);
  assert.deepEqual(pickGiri(list, { stagione: "inverno" }).map((r) => r.g.id), ["winter-only"]);
  assert.equal(pickGiri(list, { stagione: "primavera", livello: "tutti" }).length, 4);
});

test("Apri nel Giro: the stops go to the route builder, gravel keeps its sport", () => {
  const h = giroHash(giro("a"));
  assert.match(h, /^#\/giro\?p=/);
  const stops = decodeStops(h.slice("#/giro?p=".length));
  assert.deepEqual(stops.map((s) => [s.lat, s.lon]), [[45, 10], [45.1, 10.1], [45, 10]]);
  assert.match(giroHash({ ...giro("g"), tipo: "gravel" }), /&s=gravel$/);
});

test("good months as short ranges, across the new year too", () => {
  assert.equal(goodMonthsText([0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0]), "mar–apr");
  assert.equal(goodMonthsText([0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0]), "mar–nov");
  assert.equal(goodMonthsText([1, 1, 0, 0, 0, 1, 1, 1, 0, 0, 0, 1]), "dic–feb, giu–ago");
  assert.equal(goodMonthsText([0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]), "lug");
  assert.deepEqual(monthRuns(Array(12).fill(1)), [[0, 11]]);
  assert.equal(goodMonthsText([0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0], ["Jan", "Feb", "Mar", "Apr"]), "Mar–Apr");
  assert.equal(goodMonthsText([0, 0, "freddo", 1, 0, 0, 0, 0, 0, 0, 0, 0]), "apr");
  assert.equal(goodMonthsText(null), "");
});

test("giriForClimb: only the giri shown, this season's first, then shorter", async () => {
  const { giriForClimb } = await import("../v2/lib/giri.mjs");
  const g = (id, km, inv) => ({ id, calcolo: { km, stagioni: inv ? { inverno: "buona" } : { estate: "ideale" } } });
  const ready = [g("a", 90, false), g("b", 40, true), g("c", 120, true), g("x", 10, true)];
  assert.deepEqual(giriForClimb(["a", "b", "c", "zzz"], ready, "inverno").map((r) => r.id), ["b", "c", "a"]);
  assert.deepEqual(giriForClimb(undefined, ready, "inverno"), []);
});
