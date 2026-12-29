/* v2/lib/bike.mjs - the rider's own bike: development, cadence km by km, the words on the climb page (Rick 29/12/2026) */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { KINDS, CASSETTES, DEFAULT_BIKE, cleanBike, firstBike, readFront, readCassette, gearRange, ringLadder, climbInGear, gearWords, gearLadder, band } from "../v2/lib/bike.mjs";
import { translate } from "../v2/lib/i18n.mjs";

const O = JSON.parse(readFileSync(new URL("../data/curated_overrides.json", import.meta.url), "utf8"));
const MAZZO = O.mortirolo.versanti.find((v) => v.side === "Da Mazzo di Valtellina"), PRATO = O.stelvio.versanti.find((v) => /Prato/.test(v.side));

test("bike: every preset is a valid bike, cassettes run from their first to their last cog", () => {
  for (const [kind, k] of Object.entries(KINDS)) for (const front of k.fronts) for (const cas of k.cas) assert.deepEqual(cleanBike({ kind, front, cas }), { kind, front, cas });
  for (const [k, c] of Object.entries(CASSETTES)) if (c) { assert.equal(c[0] + "-" + c[c.length - 1], k); assert.deepEqual(c, [...c].sort((a, b) => a - b)); }
  for (const kind of Object.keys(KINDS)) assert.ok(cleanBike(firstBike(kind)), kind);
});
test("bike: typed by hand - Campagnolo and old bikes yes, nonsense no", () => {
  assert.deepEqual(cleanBike({ kind: "road", front: "48/32", cas: "11-29" }), { kind: "road", front: "48/32", cas: "11-29" });
  assert.deepEqual(readFront("34/50"), [50, 34]);
  for (const x of ["", "50", "abc", "50/50", "90/34"]) assert.equal(cleanBike({ kind: "road", front: x, cas: "11-30" }), null, x);
  for (const x of ["", "30", "30-11", "11-99", "<b>"]) assert.equal(readCassette(x), null, x);
  assert.equal(cleanBike({ kind: "gravel1x", front: "46/30", cas: "10-44" }), null, "a single ring has one ring");
  for (const x of [null, {}, { kind: "moto" }]) assert.equal(cleanBike(x), null);
});
test("bike: development - 34x30 on the road 2.39 m, a 40x44 single ring rides like a 34x36", () => {
  const r = gearRange(DEFAULT_BIKE);
  assert.deepEqual([r.low.f, r.low.r, r.low.dev, r.high.dev], [34, 30, 2.39, 9.59]);
  assert.equal(gearRange({ kind: "gravel1x", front: "40", cas: "10-44" }).low.dev, 2);
  assert.equal(gearRange({ kind: "road", front: "50/34", cas: "11-36" }).low.dev, 1.99);
  assert.equal(ringLadder(DEFAULT_BIKE).length, 12); assert.equal(ringLadder({ ...DEFAULT_BIKE, cas: "11-28" }).length, 2);
});
test("bike: on a climb - Mortirolo very hard with 34x30, Stelvio at the limit, an easier gear always spins faster", () => {
  const m = climbInGear(MAZZO, 3, 2.39), s = climbInGear(PRATO, 3, 2.39);
  assert.equal(m.band, "low"); assert.ok(Math.abs(m.hard.rpm - 41) <= 1, String(m.hard.rpm));
  assert.equal(s.band, "mid"); assert.ok(Math.abs(s.hard.rpm - 55) <= 1, String(s.hard.rpm));
  assert.equal(m.kms[m.kms.length - 1].b, MAZZO.distance_km, "the km cover the whole side");
  assert.ok(m.run > 4 && m.push === null, "too long to pay with a peak of power");
  assert.ok(climbInGear(MAZZO, 3, 1.99).hard.rpm > m.hard.rpm && climbInGear(MAZZO, 3.5, 2.39).hard.rpm > m.hard.rpm);
  assert.deepEqual([band(60), band(59), band(48), band(47)], ["ok", "mid", "mid", "low"]);
});
test("bike: a short hard stretch can be ridden with more power", () => {
  const v = { distance_km: 6, avgGradient: 6, elevationProfile: [100, 140, 180, 320, 370, 420, 460] }, x = climbInGear(v, 3, 2.39);
  assert.ok(x.run >= 1 && x.run <= 4 && x.push > x.hard.rpm, JSON.stringify([x.run, x.push, x.hard]));
  assert.equal(climbInGear({ distance_km: 0 }, 3, 2.39), null);
});
test("bike: the words - never a no, always how; every sentence is translated", () => {
  const g = gearRange(DEFAULT_BIKE).low, short = { distance_km: 6, avgGradient: 6, elevationProfile: [100, 140, 180, 320, 370, 420, 460] };
  const all = [[MAZZO, 3], [MAZZO, 2.5], [PRATO, 3], [PRATO, 4.5], [short, 3], [{ distance_km: 5, avgGradient: 12, elevationProfile: [0, 160, 290, 400, 500, 600] }, 3]].map(([v, w]) => gearWords(climbInGear(v, w, g.dev), g, w));
  assert.deepEqual(all.slice(0, 4).map((x) => x.title), ["Molto dura con questi rapporti", "Molto dura con questi rapporti", "Dura, ma ci stai", "Giri bene"]);
  assert.match(all[0].lines[2], /^Con 3 W\/kg ci si riesce, risparmiandosi prima del km 4,2\.$/);
  for (const x of all) for (const t of [x.title, ...x.lines]) for (const l of ["en", "es"]) assert.notEqual(translate(t, l), t, l + ": " + t);
});
test("bike: gears to compare - the rider's own once, no doubles, the longest first", () => {
  for (const kind of Object.keys(KINDS)) {
    const l = gearLadder(firstBike(kind));
    assert.equal(l.filter((x) => x.own).length, 1, kind); assert.ok(l.length >= 4, kind);
    for (let i = 1; i < l.length; i++) assert.ok(l[i - 1].dev - l[i].dev >= 0.03, kind);
  }
});
