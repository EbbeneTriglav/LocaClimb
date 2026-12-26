// Radio Local: street names and landmarks at the turns (v2/lib/radiolocal.mjs, Rick 12/12/2026)
import { test } from "node:test";
import assert from "node:assert/strict";
import { pointAfter, streetsQuery, roadAt, roadNames, roadLabel, fetchRoads, landmarkAt, turnLine } from "../v2/lib/radiolocal.mjs";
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
  assert.equal((q.match(/way\(around:15,/g) || []).length, 4, "2 clauses per point: named roads + paths (for CAI routes)");
  assert.ok(q.includes("46.00900,10.00040"), "5 decimals");
  assert.equal((streetsQuery(Array(200).fill({ lat: 46, lon: 10 })).match(/way\(/g) || []).length, 160, "80 points at most");
});

test("radiolocal: road = nearest named way (or numbered trail) within 15 m, else nothing", () => {
  const p = pointAfter(T, C, 10);
  const ways = [
    { tags: { highway: "residential", name: "Via Roma" }, geometry: [{ lat: 46.00905, lon: 10 }, { lat: 46.00905, lon: 10.01 }] },     // ~6 m away
    { tags: { highway: "residential", name: "Via Lontana" }, geometry: [{ lat: 46.0093, lon: 10 }, { lat: 46.0093, lon: 10.01 }] },   // ~33 m
    { tags: { highway: "residential" }, geometry: [{ lat: 46.009, lon: 10 }, { lat: 46.009, lon: 10.01 }] }                            // no name
  ];
  assert.deepEqual(roadAt(p, ways), { name: "Via Roma" });
  assert.equal(roadAt(p, ways.slice(1)), null, "only a road 33 m away: say no name");
  assert.equal(roadAt(p, null), null);
  const trail = (tags) => [{ tags, geometry: [{ lat: 46.009, lon: 10 }, { lat: 46.009, lon: 10.01 }] }];
  assert.deepEqual(roadAt(p, trail({ highway: "path", ref: "101;102" })), { trail: "101" }, "a CAI path: its (first) number");
  assert.deepEqual(roadAt(p, trail({ highway: "path", ref: "101", name: "Sentiero dei Fiori" })), { name: "Sentiero dei Fiori" }, "a name wins");
  assert.equal(roadAt(p, trail({ highway: "secondary", ref: "SP41" })), null, "a road known only by ref: not read aloud");
  assert.equal(roadAt(p, trail({ highway: "path" })), null, "a path with no name and no number: silence");
});

test("radiolocal: labels for voice and banner", () => {
  assert.equal(roadLabel({ name: "Via Roma" }), "Via Roma");
  assert.equal(roadLabel({ trail: "101" }), "sentiero 101");
  assert.equal(roadLabel({ trail: "101" }, "it", true), "Sentiero 101");
  assert.equal(roadLabel({ trail: "101" }, "en"), "trail 101");
  assert.equal(roadLabel(null), "");
});

test("radiolocal: Overpass mirrors - a busy one, an HTML page with status 200, then real JSON", async () => {
  const calls = [];
  const fake = (answers) => async (url) => { calls.push(url); const a = answers.shift(); if (a instanceof Error) throw a; return { ok: a.status === 200, text: async () => a.body }; };
  const els = [{ type: "way", tags: { name: "Via Roma" }, geometry: [] }];
  const got = await fetchRoads([{ lat: 46, lon: 10 }], { fetchFn: fake([{ status: 502, body: "# 502 at capacity" }, { status: 200, body: "<?xml version=\"1.0\"?><html>" }, { status: 200, body: JSON.stringify({ elements: els }) }]), urls: ["a", "b", "c"], proxy: null });
  assert.deepEqual(got, els);
  assert.deepEqual(calls, ["a", "b", "c"], "kept trying until real JSON");
  assert.equal(await fetchRoads([{ lat: 46, lon: 10 }], { fetchFn: fake([new Error("offline"), { status: 504, body: "" }]), urls: ["a", "b"], proxy: null }), null, "all down: null (the app tells the rider)");
  const slow = (url, o) => new Promise((res, rej) => o.signal.addEventListener("abort", () => rej(new Error("aborted"))));
  assert.equal(await fetchRoads([{ lat: 46, lon: 10 }], { fetchFn: slow, urls: ["a"], timeoutMs: 30, proxy: null }), null, "a mirror that never answers is dropped after the timeout");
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
  const m = { k: "right", road: { name: "Via Roma" }, mark: { kind: "water", name: "" } };
  assert.equal(turnLine("Gira a destra", m, false), "Gira a destra in Via Roma");
  assert.equal(turnLine("Gira a destra", m, true), "Alla fontana, gira a destra in Via Roma");
  assert.equal(turnLine("Gira a destra", { k: "right", mark: { kind: "bar", name: "Bar Gino" } }, true), "Al Bar Gino, gira a destra");
  assert.equal(turnLine("Gira a destra", { k: "right", mark: { kind: "bar", name: "Da Gino" } }, true), "Al bar Da Gino, gira a destra");
  assert.equal(turnLine("Alla rotonda prendi la 2ª uscita", { k: "roundabout", road: { name: "Via Roma" }, mark: { kind: "water" } }, true), "Alla rotonda prendi la 2ª uscita");
  assert.equal(turnLine("Turn right", m, true, "en"), "At the fountain, turn right onto Via Roma");
  assert.equal(turnLine("Gira a la derecha", { k: "right", mark: { kind: "bar", name: "Gino" } }, true, "es"), "En el bar Gino, gira a la derecha");
  assert.equal(turnLine("Gira a destra", null, true), "Gira a destra");
  assert.equal(turnLine("Gira a sinistra", { k: "left", road: { trail: "101" }, mark: { kind: "water", name: "" } }, true), "Alla fontana, gira a sinistra sul sentiero 101", "on foot: the trail number");
});

test("radiolocal: a road is named once, not at every bend", () => {
  const w = (n, lat) => ({ tags: { highway: "residential", name: n }, geometry: [{ lat, lon: 10 }, { lat, lon: 10.01 }] });
  const ways = [w("Via Valassina", 46), w("Via Colombo", 46.01)];
  const p = (lat) => ({ lat, lon: 10.005 });
  assert.deepEqual(roadNames([p(46), p(46), p(46.005), p(46.01), p(46)], ways), [{ name: "Via Valassina" }, null, null, { name: "Via Colombo" }, { name: "Via Valassina" }],
    "repeat dropped; an unnamed spot does not reset it; a new road is said");
});

test("radiolocal: our Worker first; if it fails, the mirrors", async () => {
  const calls = [];
  const els = [{ type: "way", tags: { name: "Via Roma" }, geometry: [] }];
  const ok = async (url, o) => { calls.push([url, o.body]); return { ok: true, text: async () => JSON.stringify({ elements: els }) }; };
  assert.deepEqual(await fetchRoads([{ lat: 46.0000049, lon: 10 }], { fetchFn: ok, urls: ["m"] }), els);
  assert.deepEqual(calls.map((c) => c[0]), ["/api/roads"]);
  assert.deepEqual(JSON.parse(calls[0][1]), { points: [[46, 10]] }, "only rounded coordinates leave the phone");
  calls.length = 0;
  const workerDown = async (url) => { calls.push([url]); return url === "/api/roads" ? { ok: false, text: async () => "" } : { ok: true, text: async () => JSON.stringify({ elements: els }) }; };
  assert.deepEqual(await fetchRoads([{ lat: 46, lon: 10 }], { fetchFn: workerDown, urls: ["m"] }), els);
  assert.deepEqual(calls.map((c) => c[0]), ["/api/roads", "m"]);
});

test("radiolocal: a path without its own number takes the CAI number of its hiking route", () => {
  const path = { type: "way", id: 7, tags: { highway: "path" }, geometry: [{ lat: 46.009, lon: 10 }, { lat: 46.009, lon: 10.01 }] };
  const route = { type: "relation", id: 1, tags: { route: "hiking", ref: "101" }, members: [{ type: "way", ref: 7, role: "" }] };
  const p = { lat: 46.00905, lon: 10.005 };
  assert.deepEqual(roadAt(p, [path, route]), { trail: "101" });
  assert.equal(roadAt(p, [path]), null, "no route, no number: silence");
  assert.deepEqual(roadAt(p, [{ ...path, tags: { highway: "path", ref: "7a" } }, route]), { trail: "7a" }, "the path's own number first");
  assert.equal(roadAt(p, [{ ...path, tags: { highway: "residential" } }, route]), null, "only paths and tracks get a trail number");
  assert.deepEqual(roadNames([p, p], [path, route]), [{ trail: "101" }, null]);
  assert.match(streetsQuery([p]), /rel\(bw\)\["route"~"\^\(hiking\|foot\)\$"\]\["ref"\];out body;$/);
});

test("radiolocal: the right Italian article with the place", () => {
  const L = (name, mark) => turnLine("Gira a destra", { k: "right", road: name && { name }, mark: mark && { kind: "bar", name: mark } }, true);
  assert.equal(L("Lungolago Marconi"), "Gira a destra sul Lungolago Marconi");
  assert.equal(L("Via Lungo Adda"), "Gira a destra in Via Lungo Adda");
  assert.equal(L("", "Osteria del Passo"), "All'Osteria del Passo, gira a destra");
  assert.equal(L("", "Bar Gino"), "Al Bar Gino, gira a destra");
});
