// The climb as a page (Rick 24/12/2026): its address, the profile km by km, the day at the top in one look.
import { test } from "node:test";
import assert from "node:assert/strict";
import { climbIds, climbNames, mergeIndex, packClimbs, setNameFixes, unpackClimbs } from "../v2/lib/data.mjs";
import { parseClimbHash, climbHash, climbName, setClimbNames, mapViewFrom, kmShapes, kmTable, gradeColor } from "../v2/lib/climb.mjs";
import { dayTemps, rideDay, verdictText, dayVerdict } from "../v2/lib/weather.mjs";

test("climb address: id, side of the static pages, whole-screen map", () => {
  assert.deepEqual(parseClimbHash("#/s/stelvio"), { id: "stelvio", da: "", map: false });
  assert.deepEqual(parseClimbHash("#/s/stelvio?da=Da%20Bormio"), { id: "stelvio", da: "Da Bormio", map: false });
  assert.deepEqual(parseClimbHash(climbHash("usr-a/b", { map: true })), { id: "usr-a/b", da: "", map: true });
  assert.equal(parseClimbHash("#/oggi"), null);
  assert.equal(parseClimbHash("#/s/"), null);
  assert.equal(parseClimbHash("#/s/100%").id, "100%", "a broken escape does not throw");
});

// 2.5 km: 5%, 10%, then 500 m at 2%
const V = { distance_km: 2.5, elevationProfile: [500, 525, 550, 600, 650, 660] };
test("profile km by km: one area per road book row, same number and colour, edge to edge", () => {
  const s = kmShapes(V, 250, 100, 10), rows = kmTable(V);
  assert.equal(s.length, 3);
  assert.deepEqual(s.map((x) => x.g), rows.map((r) => r.g));
  assert.deepEqual(s.map((x) => x.color), rows.map((r) => gradeColor(r.g)));
  assert.deepEqual(s.map((x) => x.w), [100, 100, 50]);
  assert.equal(s[0].mid, 50);
  assert.match(s[0].d, /^M0 100 L0 90 /); assert.match(s[2].d, /L250 10 L250 100 Z$/);
  assert.deepEqual(kmShapes({ distance_km: 1, elevationProfile: [] }, 100, 50), []);
});

const hours = (days, f) => { const time = [], temperature_2m = []; for (let d = 0; d < days; d++) for (let h = 0; h < 24; h++) { time.push(`2026-12-${24 + d}T${String(h).padStart(2, "0")}:00`); temperature_2m.push(f(d, h)); } return { time, temperature_2m, precipitation_probability: time.map(() => 0), wind_speed_10m: time.map(() => 5), cape: time.map(() => 0) }; };
test("highest and lowest of the day: the whole day, not the ride hours; nothing when half the day is missing", () => {
  const H = hours(2, (d, h) => (d ? 20 : 10) + (h === 4 ? -5.6 : 0) + (h === 15 ? 2.4 : 0));
  assert.deepEqual(dayTemps(H, 0), { max: 12, min: 4 });
  assert.deepEqual(dayTemps(H, 1), { max: 22, min: 14 });
  assert.equal(dayTemps(H, 2), null);
  const late = { time: H.time.slice(14), temperature_2m: H.temperature_2m.slice(14) };   // MET Norway starts from now
  assert.equal(dayTemps(late, 0), null);
  assert.equal(dayTemps({}, 0), null);
});

test("from 18 on the page speaks about tomorrow", () => {
  assert.equal(rideDay(17), 0); assert.equal(rideDay(18), 1);
});

test("verdict: never 'si sale' on a closed or doubtful road", () => {
  const good = dayVerdict(hours(1, () => 15), 0);
  assert.equal(verdictText(good).head, "Oggi si sale");
  assert.equal(verdictText(good, { day: 1 }).head, "Domani si sale");
  assert.equal(verdictText(good).sub, "In cima il tempo è buono tutto il giorno.");
  const shut = verdictText(good, { shut: true });
  assert.equal(shut.tone, "na"); assert.doesNotMatch(shut.head, /si sale/);
  const maybe = verdictText(good, { maybe: true });
  assert.equal(maybe.tone, "warn"); assert.doesNotMatch(maybe.head, /si sale/);
  const storm = hours(1, () => 15); for (let h = 15; h < 20; h++) { storm.cape[h] = 3000; storm.precipitation_probability[h] = 80; }
  const s = verdictText(dayVerdict(storm, 0));
  assert.match(s.sub, /fino alle 15/); assert.equal(s.more, "Dalle 15 sale il rischio temporali.");
  assert.equal(verdictText({ cells: [] }), null);
});

test("the map view goes back to the map only when it was opened from a dot", () => {
  assert.equal(mapViewFrom({ lr: 2, from: "#/mappa", peek: true }), "map");
  assert.equal(mapViewFrom({ lr: 2, from: "#/s/stelvio" }), "page");
  assert.equal(mapViewFrom(null), "page", "a link opened from outside");
});

test("the address of a climb has its name, and the links by id already shared stay good (Rick 31/12/2026)", () => {
  const c = (id, name, slug) => ({ id, name, lat: 45, lon: 9, fs: [0], co: [], ...(slug ? { slug } : {}) });
  const climbs = [c("osm-1334330072", "Mont Ventoux", "mont-ventoux"), c("osm-5", "Monte Croce", "monte-croce-746"), c("osm-746", "Altro"), c("osm-6", "Monte Croce"), c("osm-rt4217641x-154113", "Accés Estivella"),
    c("x-oropa", "Santuario di Oropa"), { ...c("stelvio", "Passo dello Stelvio", "passo-dello-stelvio"), twins: [{ id: "osm-9" }] }];
  setClimbNames(climbNames(climbs));
  try {
    assert.equal(climbHash("osm-1334330072"), "#/s/mont-ventoux");
    assert.equal(climbHash("osm-6", { map: true }), "#/s/monte-croce-6?mappa", "a name shared by many keeps its number");
    assert.equal(climbHash("x-oropa"), "#/s/x-oropa");
    for (const x of climbs) assert.equal(parseClimbHash(climbHash(x.id)).id, x.id);
    assert.equal(parseClimbHash("#/s/monte-croce-746").id, "osm-5", "the page's name before the number");
    assert.deepEqual(parseClimbHash("#/s/osm-1334330072?da=Da%20Sault"), { id: "osm-1334330072", da: "Da Sault", map: false });
    assert.equal(parseClimbHash("#/s/osm-9").id, "osm-9"); assert.equal(climbHash("osm-9"), "#/s/passo-dello-stelvio", "a merged climb leads to the one shown");
    assert.equal(parseClimbHash("#/s/nome-mai-visto").id, "nome-mai-visto");
  } finally { setClimbNames({ name: (id) => id, id: (n) => n }); }
  const back = unpackClimbs(packClimbs(climbs.slice(0, 5)));
  assert.deepEqual(back.map((x) => x.slug), ["mont-ventoux", "monte-croce-746", undefined, undefined, undefined]);
  assert.deepEqual(back.map(climbName), climbs.slice(0, 5).map(climbName));
});

test("the same climb under the name of a point on its road: one climb, its link leads there, no side twice", () => {
  setNameFixes({ "osm-2": { same: "osm-1" }, "osm-3": { same: "stelvio" }, "osm-4": { same: "osm-99" } });
  try {
    const p = (id, lat) => ({ id, name: id, lat, lon: 9, hasV: 1, f: 0 }), cur = { id: "stelvio", name: "Passo dello Stelvio", lat: 46.5, lon: 10.4, twins: [] };
    const out = mergeIndex([p("osm-2", 45.1), p("osm-1", 45), p("osm-3", 46), p("osm-4", 47)], [cur]);
    assert.deepEqual(out.map((c) => c.id), ["osm-1", "osm-4"], "without the real one the climb stays");
    assert.deepEqual(out[0].co, [{ id: "osm-2", fs: null }], "no file to read: its sides are the same road");
    const by = climbIds([cur, ...unpackClimbs(packClimbs(out))]);
    assert.equal(by.get("osm-2").id, "osm-1"); assert.equal(by.get("osm-3").id, "stelvio");
  } finally { setNameFixes({}); }
});
