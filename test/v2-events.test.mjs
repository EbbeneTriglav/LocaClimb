import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { normalizeEvents, upcoming, forClimb, onDay, addDays, isoDay, EVENT_TYPES, EVENT_FILTERS, byMonth, eventKm, eventPoint, eventGroup, eventFeatures } from "../v2/lib/events.mjs";
import { eventsWithoutClimb, validateRoadEvents } from "../scripts/validate_data.mjs";

const J = { events: [
  { id: "a", type: "gara", name: "Giro t16", date: "2027-05-25", climbs: ["mortirolo", "gavia"], url: "https://x", source: "s" },
  { id: "b", type: "bikeday", name: "Sellaronda", date: "2027-06-05", end: "2027-06-06", climbs: ["pordoi"], url: "https://x", source: "s" },
  { id: "c", type: "boh", name: "bad type", date: "2027-06-05", climbs: ["x"] },
  { id: "d", type: "chiusura", name: "bad date", date: "5/6/2027", climbs: ["x"] }
] };
const LEGACY = [{ name: "Enjoy Stelvio", date: "2027-06-12", passes: ["stelvio"], hours: "8:00-14:00", url: "https://www.enjoystelvio.it" }];

test("events: curated file and legacy BIKE_EVENTS become one sorted list, malformed entries dropped", () => {
  const e = normalizeEvents(J, LEGACY);
  assert.deepEqual(e.map((x) => x.id), ["a", "b", "legacy-2027-06-12-enjoy-stelvio"]);
  assert.equal(e[0].end, "2027-05-25", "a one-day event ends the day it starts");
  assert.equal(e[2].type, "bikeday");
  assert.deepEqual(e[2].climbs, ["stelvio"]);
  assert.deepEqual(normalizeEvents(null, null), []);
});

test("events: upcoming window, per climb, on the day of a ride", () => {
  const e = normalizeEvents(J, LEGACY);
  assert.deepEqual(upcoming(e, "2027-05-20", 10).map((x) => x.id), ["a"]);
  assert.deepEqual(upcoming(e, "2027-06-06", 60).map((x) => x.id), ["b", "legacy-2027-06-12-enjoy-stelvio"], "a two-day event still shows on its second day");
  assert.deepEqual(forClimb(e, ["gavia"], "2027-01-01").map((x) => x.id), ["a"]);
  assert.deepEqual(forClimb(e, ["gavia"], "2027-05-26"), [], "past events are gone");
  assert.deepEqual(onDay(e, ["osm-1", "pordoi"], "2027-06-06").map((x) => x.id), ["b"]);
  assert.deepEqual(onDay(e, ["pordoi"], "2027-06-07"), []);
});

test("events: calendar helpers", () => {
  assert.equal(addDays("2027-02-27", 2), "2027-03-01");
  assert.equal(isoDay(new Date(2027, 0, 5)), "2027-01-05");
  for (const k of ["chiusura", "bikeday", "granfondo", "randonnee", "evento", "gara"]) assert.ok(EVENT_TYPES[k].label);
});

test("road_events.json validator", () => {
  assert.deepEqual(validateRoadEvents({ events: [J.events[0]] }, new Set(["mortirolo", "gavia"])), []);
  assert.equal(validateRoadEvents({ events: [J.events[0]] }, new Set(["gavia"])).length, 1, "unknown climb id");
  assert.ok(validateRoadEvents({ events: [J.events[2]] }).length >= 2, "bad type, no url, no source");
  assert.ok(validateRoadEvents({ events: [{ ...J.events[0], end: "2027-05-01" }] }).length === 1, "end before date");
  assert.ok(validateRoadEvents({ events: [J.events[0], J.events[0]] }).length === 1, "duplicate id");
  assert.equal(validateRoadEvents([]).length, 1);
});

test("road_events.json: the shipped file is valid", () => {
  const j = JSON.parse(readFileSync(new URL("../data/road_events.json", import.meta.url), "utf8"));
  assert.deepEqual(validateRoadEvents(j), []);
  assert.ok(normalizeEvents(j, []).length === j.events.length);
});

test("Eventi page: filters, months, distance to the nearest climb of the event", () => {
  const evs = normalizeEvents({ events: [
    { id: "a", type: "granfondo", name: "GF", date: "2027-06-20", climbs: ["x", "y"], url: "https://a", source: "s" },
    { id: "b", type: "bikeday", name: "Bike Day", date: "2027-06-05", climbs: ["y"], url: "https://a", source: "s" },
    { id: "c", type: "gara", name: "Tappa", date: "2027-07-19", end: "2027-07-23", climbs: ["z"], url: "https://a", source: "s" },
    { id: "d", type: "chiusura", name: "Frana", date: "2027-07-01", climbs: ["q"], url: "https://a", source: "s" }
  ] });
  assert.deepEqual(evs.filter(EVENT_FILTERS.granfondo).map((e) => e.id), ["a"]);
  assert.deepEqual(evs.filter(EVENT_FILTERS.chiuse).map((e) => e.id), ["b", "d"], "bike days and closures: roads closed to cars");
  assert.deepEqual(evs.filter(EVENT_FILTERS.corse).map((e) => e.id), ["c"]);
  assert.equal(evs.filter(EVENT_FILTERS.tutti).length, 4);
  assert.deepEqual(byMonth(evs).map((g) => [g.month, g.events.map((e) => e.id)]), [["2027-06", ["b", "a"]], ["2027-07", ["d", "c"]]]);
  const at = { x: { lat: 46.0, lon: 11.0 }, y: { lat: 46.5, lon: 11.0 } }, flat = (a, b, c, d) => Math.abs(a - c) * 100 + Math.abs(b - d) * 100;
  assert.equal(eventKm(evs[1], { lat: 46.4, lon: 11 }, (id) => at[id] || null, flat).toFixed(1), "10.0");
  assert.equal(eventKm(evs.find((e) => e.id === "a"), { lat: 46.1, lon: 11 }, (id) => at[id] || null, flat).toFixed(1), "10.0", "the nearest of its climbs");
  assert.equal(eventKm(evs.find((e) => e.id === "d"), { lat: 46, lon: 11 }, () => null, flat), null, "no known climb: no distance");
});

test("data/road_events.json: the Eventi page has granfondo and bike days with their official sites", () => {
  const j = JSON.parse(readFileSync(new URL("../data/road_events.json", import.meta.url), "utf8"));
  const gf = j.events.filter((e) => e.type === "granfondo" || e.type === "bikeday");
  assert.ok(gf.length >= 5);
  for (const e of gf) assert.match(e.url, /^https:\/\//, e.id);
});

test("Eventi page: every kind has its own filter, no event is left out, the list is by date", () => {
  const evs = normalizeEvents(JSON.parse(readFileSync(new URL("../data/road_events.json", import.meta.url), "utf8")), []);
  const kinds = Object.entries(EVENT_FILTERS).filter(([k]) => k !== "tutti").map(([, f]) => f);
  for (const t of Object.keys(EVENT_TYPES)) assert.equal(kinds.filter((f) => f({ type: t })).length, 1, t);
  assert.deepEqual(evs.map((e) => e.date), evs.map((e) => e.date).sort());
  assert.ok(evs.filter(EVENT_FILTERS.randonnee).length >= 6 && evs.filter(EVENT_FILTERS.altri).length >= 3);
  for (const e of evs) if (/randonn/i.test(e.name)) assert.equal(e.type, "randonnee", e.id);
});

test("an event on a climb without sides is pointed out (1/1/2027)", () => {
  const ev = { events: [{ name: "GF", climbs: ["a", "b", "stelvio"] }] }, index = [{ id: "a", hasV: 1 }, { id: "b", snapped: 1 }, { id: "a", snapped: 1 }];
  const w = eventsWithoutClimb(ev, index);
  assert.equal(w.length, 1, "a has sides in another file, stelvio is curated"); assert.match(w[0], /"GF" leads to b/);
});

test("the map: an event sits on the climb nearest to the middle of its climbs, in the colour of its kind", () => {
  const at = { a: { lat: 46, lon: 10 }, b: { lat: 46.2, lon: 10.2 }, c: { lat: 46.5, lon: 10.5 } }, of = (id) => at[id] || null;
  assert.equal(eventPoint({ climbs: ["a", "b", "c"] }, of), at.b);
  assert.equal(eventPoint({ climbs: ["zz"] }, of), null);
  assert.deepEqual(["gara", "granfondo", "randonnee", "evento", "bikeday", "chiusura"].map((type) => eventGroup({ type })), ["pro", "ride", "ride", "ride", "free", "free"]);
  const f = eventFeatures([{ id: "x", type: "gara", climbs: ["a"] }, { id: "y", type: "gara", climbs: ["zz"] }], of);
  assert.deepEqual(f.map((x) => [x.properties.id, x.geometry.coordinates]), [["x", [10, 46]]]);
});
