// One search box for climbs, rides and events (lib/find.mjs, Rick 24/12/2026).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { findAll, readQuery, closestWord, didYouMean, vocabulary, fold } from "../v2/lib/find.mjs";
import { SEARCH_EXAMPLES } from "../v2/lib/home.mjs";
import { readyGiri } from "../v2/lib/giri.mjs";
import { normalizeEvents, upcoming } from "../v2/lib/events.mjs";

const climbs = [
  { id: "a", name: "Passo dello Stelvio", difficulty: 10, curated: true }, { id: "b", name: "Umbrail - Stelvio (Santa Maria)", difficulty: 9 },
  { id: "c", name: "Cà Bertacchi", difficulty: 3 }, { id: "d", name: "Monte Grappa", difficulty: 9, curated: true }, { id: "e", name: "Grappa di Sotto", difficulty: 2 },
  { id: "f", name: "Colle San Carlo", difficulty: 8, q: 1 }
];
const cal = (km, st) => ({ km, disl: 1000, stagioni: st });
const giri = [
  { id: "g1", nome: "Doppio Stelvio", regione: "Lombardia", calcolo: cal(85, { estate: "ideale" }) },
  { id: "g2", nome: "Stelvio da Prato", regione: "Alto Adige", calcolo: cal(58, { estate: "ideale" }) },
  { id: "g3", nome: "Lago di Garda", regione: "Veneto", calcolo: cal(140, { inverno: "buona" }) },
  { id: "g4", nome: "Anello del Baldo", regione: "Veneto", partenza: "Garda", calcolo: cal(70, { estate: "ideale" }) }
];
const eventi = [
  { id: "e1", type: "gara", name: "Giro d'Italia, tappa 16", date: "2027-05-25", climbs: ["a"], where: "Bormio" },
  { id: "e2", type: "granfondo", name: "La Stelvio Santini", date: "2027-06-06", climbs: ["a"], where: "Bormio" },
  { id: "e3", type: "granfondo", name: "Nove Colli", date: "2027-05-23", climbs: [], where: "Cesenatico" },
  { id: "e4", type: "bikeday", name: "Stelvio Bike Day", date: "2027-08-28", climbs: ["a"] }
];
const name = new Map(climbs.map((c) => [c.id, c.name])), D = { climbs, giri, eventi, over: new Map([["g4", ["Monte Grappa"]]]), nameOf: (id) => name.get(id) };
const find = (q, more) => Object.fromEntries(findAll(q, D, more).map((g) => [g.k, g.list.map((x) => x.id)]));

test("one word finds climbs, rides and events; the famous pass comes first", () => {
  const r = findAll("stelvio", D);
  assert.deepEqual(r.map((g) => g.k), ["salite", "giri", "eventi"]);
  assert.equal(r[0].list[0].id, "a");
  assert.deepEqual(find("stelvio").giri, ["g2", "g1"]);
  assert.deepEqual(find("stelvio").eventi, ["e2", "e4", "e1"], "name first, then the event that only climbs it");
});
test("words in any order, cut short, without accents or articles", () => {
  assert.deepEqual(find("grap mon").salite, ["d"]);
  assert.deepEqual(find("ca bertacchi").salite, ["c"]);
  assert.deepEqual(find("passo dello stelvio").salite, ["a"]);
  assert.deepEqual(find("CÀ BERT").salite, ["c"]);
});
test("a word that names a kind picks the kind", () => {
  assert.equal(findAll("giro stelvio", D)[0].k, "giri");
  assert.deepEqual(find("giri garda").giri, ["g3", "g4"]);
  assert.equal(findAll("eventi stelvio", D)[0].k, "eventi");
  assert.deepEqual(find("eventi").eventi, ["e3", "e1", "e2", "e4"], "alone: the next ones by date");
  assert.deepEqual(find("giro d'italia").eventi, ["e1"], "the Giro d'Italia is an event");
  assert.equal(readQuery("giro").kind, "giri");
});
test("events by month, kind and place; rides by the climb they ride over", () => {
  assert.deepEqual(find("granfondo giugno").eventi, ["e2"]);
  assert.deepEqual(find("cesenatico").eventi, ["e3"]);
  assert.deepEqual(find("grappa").giri, ["g4"]);
});
test("too short or unknown: nothing; 'more' opens a whole group", () => {
  assert.deepEqual(findAll("s", D), []); assert.deepEqual(findAll("  ", D), []); assert.deepEqual(findAll("zzzz", D), []);
  const many = Array.from({ length: 20 }, (_, i) => ({ id: "m" + i, name: "Monte " + i, difficulty: 5 }));
  const few = findAll("monte", { climbs: many })[0], all = findAll("monte", { climbs: many }, "salite")[0];
  assert.equal(few.list.length, 5); assert.equal(few.total, 20); assert.equal(all.list.length, 20);
});
test("typos: the closest known word, never a wild guess", () => {
  const v = vocabulary([climbs.map((c) => c.name), eventi.map((e) => e.name)]);
  assert.equal(didYouMean("strelvio", v), "stelvio"); assert.equal(didYouMean("stevlio", v), "stelvio");
  assert.equal(didYouMean("bertachi", v), "bertacchi");
  assert.equal(didYouMean("stelvio", v), null); assert.equal(didYouMean("qwertyuiop", v), null);
  assert.equal(closestWord("abc", v), null);
});

/* the real archive: what riders type must be there */
const DATA = new URL("../data/", import.meta.url), json = (f) => JSON.parse(readFileSync(new URL(f, DATA), "utf8"));
test("real data: Nove Colli, Sellaronda, Ghisallo", () => {
  const idx = json("osm_index.json").filter((c) => c.hasV), G = readyGiri(json("giri/giri.json")), E = upcoming(normalizeEvents(json("road_events.json"), []), "2026-12-24", 730);
  const byId = new Map(idx.map((c) => [String(c.id), c.name])), R = { climbs: idx, giri: G, eventi: E, nameOf: (id) => byId.get(String(id)) };
  const f = (q) => Object.fromEntries(findAll(q, R).map((g) => [g.k, g.list]));
  assert.ok(f("nove colli").eventi.some((e) => /nove colli/i.test(e.name)));
  assert.ok(f("sellaronda").eventi.length);
  assert.match(f("ghisallo").salite[0].name, /ghisallo/i);
  for (const q of Object.values(SEARCH_EXAMPLES).flat()) if (q !== "Stelvio") assert.ok(Object.keys(f(q)).length, "the example finds something: " + q);
  const t0 = performance.now(); for (let i = 0; i < 5; i++) findAll("monte san", R);
  assert.ok((performance.now() - t0) / 5 < 250, "fast enough to follow the typing");
  for (const g of G) assert.ok(fold(g.nome));
});
