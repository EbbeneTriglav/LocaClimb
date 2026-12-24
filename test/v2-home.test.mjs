// The start page (Rick 24/12/2026): climb cards, what to show near the rider, the remembered place.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { cardRow, readCards, miniProfile, nearCards, bestToday, packHere, unpackHere, homeRides, FAMOUS } from "../v2/lib/home.mjs";
import { gradeColor } from "../v2/lib/climb.mjs";
import { distKm } from "../v2/lib/near.mjs";

const C = { id: "a", name: "Prova", lat: 44.5, lon: 10.5, difficulty: 6 };
const R = { km: 12, top: 1200, avg: 5, side: "Da Valle", profile: [600, 600 + 6 * 30, 600 + 6 * 30 + 6 * 70] };   // 6 km at 3%, 6 km at 7%
test("card: km, average, side and a profile that keeps the real gradients", () => {
  const [c] = readCards([cardRow(C, R)]);
  assert.deepEqual([c.id, c.km, c.avg, c.side, c.elevation, c.difficulty], ["a", 12, 5, "Da Valle", 1200, 6]);
  assert.equal(c.p.length, 13); assert.equal(c.g, "3,3,3,3,3,3,7,7,7,7,7,7");
  const svg = miniProfile(c, 80, 40);
  assert.equal((svg.match(/<path/g) || []).length, 2, "same colour = one shape");
  assert.ok(svg.includes(gradeColor(3)) && svg.includes(gradeColor(7)));
  assert.equal(miniProfile({ p: "abc", g: "1" }), "", "a broken card draws nothing");
  assert.deepEqual(readCards([["x"], null]), []); assert.deepEqual(readCards(null), []);
});
test("near: inside the radius, closed ones out, a hard climb may be a little farther", () => {
  const at = (id, lat, difficulty) => ({ id, lat, lon: 10.5, difficulty });
  const cards = [at("easy", 44.52, 2), at("far", 45.6, 10), at("hard", 44.7, 9), at("flat", 44.51, 1), at("shut", 44.55, 9)];
  assert.deepEqual(nearCards(cards, C, distKm, { ok: (c) => c.id !== "shut" }).map((c) => c.id), ["hard", "easy"]);
});
test("best today: good weather first, 'good' only when all of them are, no forecast = not shown", () => {
  const r = (id, tone, maybe = false) => ({ c: { id }, v: { tone }, maybe });
  const x = bestToday([r("rain", "bad"), r("a", "good"), r("none", "na"), r("b", "good", true), r("c", "good")]);
  assert.deepEqual(x.list.map((y) => y.c.id), ["a", "c", "b"]); assert.equal(x.good, false, "one road may be closed");
  assert.equal(bestToday([r("a", "good"), r("b", "good"), r("c", "good")]).good, true);
  assert.deepEqual(bestToday([]), { list: [], good: false });
});
test("the remembered place is rounded and expires", () => {
  const s = packHere({ lat: 44.698912, lon: 10.631234 }, 1000);
  assert.deepEqual(unpackHere(s, 2000), { lat: 44.7, lon: 10.63 });
  assert.equal(unpackHere(s, 1000 + 61 * 864e5), null); assert.equal(unpackHere("x"), null); assert.equal(unpackHere(null), null);
});
test("rides: near when we know where, else the classics", () => {
  const p = [{ g: { id: 1, fonte: { tipo: "ente_turistico" } } }, { g: { id: 2, fonte: { tipo: "classico" } } }];
  assert.deepEqual(homeRides(p, { lat: 1, lon: 1 }).map((x) => x.g.id), [1, 2]);
  assert.deepEqual(homeRides(p, null).map((x) => x.g.id), [2]);
});
test("salite/schede.json: written with the pages, the classics are in it", { skip: !existsSync(new URL("../salite/schede.json", import.meta.url)) }, () => {
  const rows = JSON.parse(readFileSync(new URL("../salite/schede.json", import.meta.url), "utf8")), cards = readCards(rows);
  assert.equal(cards.length, rows.length); assert.ok(cards.length > 3000);
  const ids = new Set(cards.map((c) => c.id));
  for (const id of FAMOUS) assert.ok(ids.has(id), id);
  assert.ok(cards.every((c) => c.km > 0 && c.elevation && miniProfile(c)), "every card has numbers and a profile");
});
