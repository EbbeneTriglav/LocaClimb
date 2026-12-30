// "Segui il Gruppetto": v2/lib/group.mjs + cf/group.js (Rick 30/12/2026)
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { groupHash, parseGroupHash, packTrack, unpackTrack, meetPoints, groupMeta, readMeta, progress, nextMeet, groupRows, gpxTrack, COLORS, MAX_RIDERS, HOURS, EARLY } from "../v2/lib/group.mjs";
import { secret, seal, unseal, packFix } from "../v2/lib/live.mjs";
import { handleGroup, MAX_RIDERS as MAX_S, HOURS as HOURS_S, EARLY as EARLY_S } from "../cf/group.js";
import { sqliteAsD1 } from "../cf/live.js";

// 20 km up at 5%, 10 km down: the summit is at km 20
const track = Array.from({ length: 301 }, (_, i) => [46 + i * 0.0009, 10, Math.round(i <= 200 ? 500 + i * 5 : 1500 - (i - 200) * 5)]);
const climb = (name, km, difficulty = 7, elevation = 1500) => ({ c: { name, difficulty, elevation }, km });
const T0 = 1.8e12;

test("phones and server agree on the limits, and every rider has a colour", () => {
  assert.deepEqual([MAX_S, HOURS_S, EARLY_S], [MAX_RIDERS, HOURS, EARLY]); assert.equal(new Set(COLORS).size, MAX_RIDERS);
  const a = secret(), b = secret(); assert.deepEqual(parseGroupHash(groupHash(a, b)), { id: a, key: b });
  for (const h of ["#/gruppo/", "#/gruppo/" + a, "#/live/" + a + "." + b, "#/gruppo/" + a + "." + b + "x"]) assert.equal(parseGroupHash(h), null, h);
});
test("the route travels small and comes back the same", () => {
  const back = unpackTrack(packTrack(track));
  assert.equal(back.length, track.length); assert.ok(back.every((q, i) => Math.abs(q[0] - track[i][0]) < 1.1e-5 && q[1] === 10 && q[2] === track[i][2]));
  const long = Array.from({ length: 9000 }, (_, i) => [46 + Math.sin(i / 90) * 0.3, 10 + i * 0.0002, 800 + (i % 700)]), s = packTrack(long);
  assert.equal(unpackTrack(s).length, 2500); assert.ok(s.length < 40000, "a long ride: " + s.length); assert.deepEqual(unpackTrack(s)[2499].slice(0, 2), long[8999].slice(0, 2).map((x) => Math.round(x * 1e5) / 1e5));
  assert.deepEqual(unpackTrack(packTrack([[46, 10, null], [46.1, 10, null]])).map((q) => q[2]), [0, 0], "no heights is not a crash");
});
test("meeting points: the hardest climbs in riding order, then the finish", () => {
  const on = [climb("Uno", 5, 3), climb("Due", 12, 9), climb("Doppio", 12.5, 8), climb("Tre", 18, 6), climb("Quattro", 25, 5), climb("Cinque", 31, 4), climb("Sei", 40, 2)];
  assert.deepEqual(meetPoints(on, 60).map((p) => p.n), ["Uno", "Due", "Tre", "Quattro", "Cinque", ""]);
  assert.deepEqual(meetPoints([climb("Stelvio", 24.9)], 25), [{ n: "Stelvio", km: 25, end: 1 }], "a ride that ends on the pass");
});
test("progress: minutes to each point, passed ones, off the route", () => {
  const meta = readMeta(JSON.parse(JSON.stringify(groupMeta({ name: " Sabato ", track, on: [climb("Passo", 20)] }))));
  assert.equal(meta.name, "Sabato"); assert.deepEqual(meta.meet.map((m) => [m.n, m.end]), [["Passo", false], ["", true]]);
  const at = (i, st = {}) => progress(st, meta, { lat: track[i][0], lon: 10, acc: 5, speed: 4 }, T0);
  const a = at(50), b = at(150), c = at(250);
  assert.ok(a.k > 4.9 && a.k < 5.1 && a.e[0] > b.e[0] && b.e[0] > 5 && a.e[1] > a.e[0], JSON.stringify([a, b]));
  assert.equal(c.e[0], -1); assert.ok(c.e[1] > 0);
  assert.deepEqual(progress({}, meta, { lat: 46.1, lon: 10.02, acc: 5 }, T0), { k: -1 }, "1.5 km away");
  assert.deepEqual(progress({}, readMeta({ v: 1, n: "x" }), { lat: 46, lon: 10 }, T0), {}, "a group without a route");
  for (const bad of [null, {}, { v: 2, n: "x" }, { v: 1 }]) assert.equal(readMeta(bad), null);
});
test("who arrives when: the card", () => {
  const meta = readMeta(groupMeta({ name: "x", track, on: [climb("Passo", 20)] })), f = (m, k, e, t = T0, n = m) => ({ m, no: "abcdef".indexOf(m), la: 46, lo: 10, t, n, k, e });
  const l = [f("a", 5, [60, 80]), f("b", 15, [20, 40]), f("c", 24, [-1, 10]), f("d", -1), f("e", 3, [70, 90], T0 - 600000)];
  assert.equal(nextMeet(l, meta.meet, T0), 0); assert.equal(nextMeet([l[2]], meta.meet, T0), 1, "all over the pass: the finish");
  assert.equal(nextMeet([l[2], l[4]], meta.meet, T0), 1, "ten minutes without news: he does not hold the group back"); assert.equal(nextMeet([], [], T0), -1);
  const r = groupRows(l, meta, 0, T0, "a");
  assert.deepEqual(r.map((x) => x.m + ":" + x.state), ["c:there", "b:on", "a:on", "e:on", "d:off"]);
  const by = Object.fromEntries(r.map((x) => [x.m, x]));
  assert.equal(r[0].m, "c"); assert.equal(r[1].m, "b"); assert.equal(r[r.length - 1].m, "d");
  assert.equal(by.b.gap, -40); assert.equal(by.b.at, T0 + 20 * 60000); assert.equal(by.a.gap, null); assert.equal(Math.round(by.b.km), 5); assert.ok(by.e.old && !by.b.old);
  const free = groupRows([f("a"), f("b")], readMeta({ v: 1, n: "x" }), -1, T0, "a", { lat: 46.1, lon: 10 }); assert.ok(free.find((x) => x.m === "b").km > 10);
});
test("GPX: track, route, no heights, rubbish", () => {
  assert.deepEqual(gpxTrack('<gpx><trk><trkseg><trkpt lat="46.1" lon="10.2"><ele>900.4</ele></trkpt><trkpt lon="10.3" lat="46.2"/></trkseg></trk></gpx>'), [[46.1, 10.2, 900.4], [46.2, 10.3, null]]);
  assert.equal(gpxTrack('<rte><rtept lat="46" lon="10"></rtept><rtept lat="46.1" lon="10"></rtept></rte>').length, 2);
  assert.deepEqual(gpxTrack("<html>no</html>"), []); assert.deepEqual(gpxTrack('<trkpt lat="999" lon="10"/><trkpt lat="x" lon="1"/>'), []);
});
test("the server: opens, ten riders, one request to send and look, nobody writes for another, all gone at the end", async () => {
  const sq = new DatabaseSync(":memory:"), env = { STATS_DB: sqliteAsD1(sq) }, id = secret(), key = secret(), t = secret();
  const req = async (body, now, { o = "https://locaride.app", g = id, q = "" } = {}) => { const r = await handleGroup(new Request("https://locaride.app/api/group/" + g + q, body ? { method: "POST", headers: { Origin: o }, body: JSON.stringify(body) } : {}), env, now); return [r.status, await r.json()]; };
  const meta = await seal(key, groupMeta({ name: "Sabato", track, on: [] })), box = (n) => seal(key, { ...packFix({ lat: 46, lon: 10 }, n), k: 1, e: [30] });
  const S = T0 + 10 * 36e5;
  assert.equal((await req(null, T0))[0], 404); assert.equal((await req({ t, d: meta, s: S, h: 24 }, T0))[0], 400); assert.equal((await req({ t, d: meta, s: T0 + 9 * 864e5, h: 6 }, T0))[0], 400);
  assert.equal((await req({ t, d: meta, s: S, h: 6 }, T0, { o: "https://evil.example" }))[0], 403);
  assert.deepEqual(await req({ t, d: meta, s: S, h: 6 }, T0), [200, { s: S, exp: S + 6 * 36e5 }]);
  const full = (await req(null, T0, { q: "?all=1" }))[1]; assert.equal((await unseal(key, full.d)).n, "Sabato"); assert.deepEqual(full.riders, []); assert.equal((await req(null, T0))[1].d, undefined, "the route only when asked");
  const R = Array.from({ length: 11 }, () => ({ m: secret(), k: secret() }));
  assert.equal((await req({ ...R[0], d: await box("Rick") }, T0))[0], 425, "the evening before nobody shows where he lives"); assert.equal((await req(null, T0))[1].riders.length, 0);
  let last; for (let i = 0; i < 10; i++) last = await req({ ...R[i], d: await box("Corridore numero " + i) }, S + i);
  assert.equal(last[0], 200); assert.deepEqual(last[1].riders.map((r) => r.no), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]); assert.equal((await unseal(key, last[1].riders[3].d)).n, "Corridore numero 3");
  assert.equal((await req({ ...R[10], d: await box("late") }, S + 60))[0], 409, "ten is ten");
  assert.equal((await req({ m: R[1].m, k: secret(), d: await box("x") }, S + 9000))[0], 403); assert.equal((await req({ m: R[1].m, k: secret(), stop: 1 }, S + 9000))[0], 403);
  assert.equal((await req({ ...R[1], d: await box("fast") }, S + 1000))[0], 429);
  assert.equal((await req({ ...R[4], stop: 1 }, S + 9000))[0], 200); const j = await req({ ...R[10], d: await box("late") }, S + 9500); assert.equal(j[1].riders.find((r) => r.m === R[10].m).no, 4, "the free place");
  const dump = JSON.stringify([sq.prepare("SELECT * FROM grp").all(), sq.prepare("SELECT * FROM grpm").all()]); for (const x of [t, key, R[0].k, "Sabato", "Corridore numero"]) assert.ok(!dump.includes(x), "in the clear: " + x);
  assert.equal((await req({ t: secret(), end: 1 }, S + 10000))[0], 403); assert.equal((await req(null, S + 6 * 36e5))[0], 404, "over");
  assert.deepEqual([sq.prepare("SELECT COUNT(*) n FROM grp").get().n, sq.prepare("SELECT COUNT(*) n FROM grpm").get().n], [0, 0]);
  const g = secret(); await req({ t, d: meta, s: T0, h: 6 }, T0, { g }); await req({ ...R[0], d: await box("a") }, T0 + 1, { g }); assert.deepEqual(await req({ t, end: 1 }, T0 + 2, { g }), [200, { ok: 1 }]); assert.equal((await req(null, T0 + 3, { g }))[0], 404); assert.equal(sq.prepare("SELECT COUNT(*) n FROM grpm").get().n, 0);
  for (const bad of [{ t }, { m: R[0].m }, { ...R[0], d: "<b>" }, { t, d: "x", h: 6, s: T0 }]) assert.equal((await req(bad, T0, { g: secret() }))[0], 400); assert.equal((await req(null, T0, { g: "../x" }))[0], 400);
  assert.equal((await handleGroup(new Request("https://locaride.app/api/group/" + id), {}, T0)).status, 503);
});
