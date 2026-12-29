/* v2/lib/coppi.mjs - Cima Coppi by climb and the title over the forecast (Rick 29/12/2026) */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { COPPI, coppiFor, meteoTitle } from "../v2/lib/coppi.mjs";

test("Cima Coppi: one climb a year since 1965, in date order, each one a climb of the app", () => {
  const all = COPPI.flatMap((p) => p.years);
  assert.equal(new Set(all).size, all.length, "never two in the same Giro");
  for (const p of COPPI) assert.deepEqual(p.years, [...p.years].sort((a, b) => a - b), p.name);
  const idx = JSON.parse(readFileSync(new URL("../data/osm_index.json", import.meta.url), "utf8"));
  for (const p of COPPI) assert.ok(idx.some((c) => Math.abs(c.elevation - 2000) < 900 && coppiFor(c.lat, c.lon) === p), p.name);
  // years missing on purpose: cancelled climbs (1988, 1989, 1995, 2001) and tops that are not climbs of the app
  const miss = []; for (let y = 1965; y <= 2026; y++) if (!all.includes(y)) miss.push(y);
  assert.deepEqual(miss, [1967, 1968, 1974, 1981, 1988, 1989, 1995, 2001, 2003, 2013, 2023]);
});
test("Cima Coppi: the curated and the OSM point match, a pass next door does not", () => {
  assert.equal(coppiFor(46.5285, 10.4534).name, "Passo dello Stelvio");
  assert.equal(coppiFor(46.3447, 10.4886).name, "Passo Gavia");
  assert.equal(coppiFor(46.5189, 12.0097), null, "Falzarego is not Valparola");
});
test("title over the forecast", () => {
  const at = (name, lat = 40, lon = 9) => meteoTitle({ name, lat, lon });
  assert.equal(at("Passo dello Stelvio", 46.5285, 10.4534), "Meteo sulla Cima Coppi del 2020");
  assert.equal(at("Passo Gavia", 46.3447, 10.4886), "Meteo sulla Cima Coppi del 2027");
  for (const n of ["Passo del Mortirolo", "Simplonpass", "Col du Galibier", "Colle del Ghisallo", "Timmelsjoch"]) assert.equal(at(n), "Meteo sul passo", n);
  for (const n of ["Monte Zoncolan", "Blockhaus", "Alpe d'Huez", "Collio", "Passeier"]) assert.equal(at(n), "Meteo sul GPM", n);
});
