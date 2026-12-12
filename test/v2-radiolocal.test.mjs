// Radio Local: street names and landmarks at the turns (v2/lib/radiolocal.mjs, Rick 12/12/2026)
import { test } from "node:test";
import assert from "node:assert/strict";
import { pointAfter, streetsQuery, streetAt, streetNames, landmarkAt, turnLine } from "../v2/lib/radiolocal.mjs";
import { cumKm } from "../v2/lib/nav.mjs";

// 1 km north then 1 km east; the turn is at index 10
const T = [];
for (let i = 0; i <= 10; i++) T.push([46 + i * 0.0009, 10]);
for (let i = 1; i <= 10; i++) T.push([46.009, 10 + i * 0.0013]);
const C = cumKm(T), TURN = { lat: 46.009, lon: 10 };

test("radiolocal: the point after a turn lies on the new road", () => {
  const p = pointAfter(T, C, 10, 0.03);
  assert.ok(Math.abs(p.lat - 46.009) < 1e-6, "same latitude: on the eastward road");
  assert.ok(p.lon > 10.0003 && p.lon < 10.0005, "about 30 m east");
  assert.deepEqual(pointAfter(T, C, 20, 0.03), { lat: 46.009, lon: 10.013 }, "past the end: the last point");
});

test("radiolocal: one Overpass request for all turns, capped", () => {
  const q = streetsQuery([{ lat: 46.0090012, lon: 10.0004 }, { lat: 46.1, lon: 10.2 }]);
  assert.match(q, /^\[out:json\]/);
  assert.equal((q.match(/way\(around:15,/g) || []).length, 2);
  assert.ok(q.includes("46.00900,10.00040"), "5 decimals");
  assert.equal((streetsQuery(Array(200).fill({ lat: 46, lon: 10 })).match(/way\(/g) || []).length, 80);
});

test("radiolocal: street = nearest named road within 15 m, else nothing", () => {
  const p = pointAfter(T, C, 10);
  const ways = [
    { tags: { name: "Via Roma" }, geometry: [{ lat: 46.00905, lon: 10 }, { lat: 46.00905, lon: 10.01 }] },     // ~6 m away
    { tags: { name: "Via Lontana" }, geometry: [{ lat: 46.0093, lon: 10 }, { lat: 46.0093, lon: 10.01 }] },   // ~33 m
    { tags: {}, geometry: [{ lat: 46.009, lon: 10 }, { lat: 46.009, lon: 10.01 }] }                            // no name
  ];
  assert.equal(streetAt(p, ways), "Via Roma");
  assert.equal(streetAt(p, ways.slice(1)), "", "only a road 33 m away: say no name");
  assert.equal(streetAt(p, null), "");
});

test("radiolocal: landmark = a fountain before a named bar, within 40 m; unnamed bars never", () => {
  const bar = { lat: 46.00905, lon: 10.0001, kind: "food", label: "Bar", name: "Bar Gino" };       // ~9 m
  const water = { lat: 46.0092, lon: 10.0002, kind: "water", label: "Fontana", name: "" };          // ~28 m
  assert.deepEqual(landmarkAt(TURN, [bar, water]), { kind: "water", name: "" }, "the fountain wins even if a bit farther");
  assert.deepEqual(landmarkAt(TURN, [bar]), { kind: "bar", name: "Bar Gino" });
  assert.equal(landmarkAt(TURN, [{ ...bar, name: "" }]), null, "a bar without a name is no landmark");
  assert.equal(landmarkAt(TURN, [{ ...water, lat: 46.0095 }]), null, "55 m away: too far");
  assert.equal(landmarkAt(TURN, [{ ...bar, label: "Ristorante" }]), null, "only bars and water");
});

test("radiolocal: the sentence, landmark only at the turn, street always", () => {
  const m = { k: "right", street: "Via Roma", mark: { kind: "water", name: "" } };
  assert.equal(turnLine("Gira a destra", m, false), "Gira a destra in Via Roma");
  assert.equal(turnLine("Gira a destra", m, true), "Alla fontana, gira a destra in Via Roma");
  assert.equal(turnLine("Gira a destra", { k: "right", mark: { kind: "bar", name: "Bar Gino" } }, true), "Al Bar Gino, gira a destra");
  assert.equal(turnLine("Gira a destra", { k: "right", mark: { kind: "bar", name: "Da Gino" } }, true), "Al bar Da Gino, gira a destra");
  assert.equal(turnLine("Alla rotonda prendi la 2ª uscita", { k: "roundabout", street: "Via Roma", mark: { kind: "water" } }, true), "Alla rotonda prendi la 2ª uscita");
  assert.equal(turnLine("Turn right", m, true, "en"), "At the fountain, turn right onto Via Roma");
  assert.equal(turnLine("Gira a la derecha", { k: "right", mark: { kind: "bar", name: "Gino" } }, true, "es"), "En el bar Gino, gira a la derecha");
  assert.equal(turnLine("Gira a destra", null, true), "Gira a destra");
});

test("radiolocal: a road is named once, not at every bend", () => {
  const w = (n, lat) => ({ tags: { name: n }, geometry: [{ lat, lon: 10 }, { lat, lon: 10.01 }] });
  const ways = [w("Via Valassina", 46), w("Via Colombo", 46.01)];
  const p = (lat) => ({ lat, lon: 10.005 });
  assert.deepEqual(streetNames([p(46), p(46), p(46.005), p(46.01), p(46)], ways), ["Via Valassina", "", "", "Via Colombo", "Via Valassina"],
    "repeat dropped; an unnamed spot does not reset it; a new road is said");
});
