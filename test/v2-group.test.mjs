// "Segui il Gruppetto": v2/lib/group.mjs + cf/group.js (Rick 30/12/2026)
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mateSpot, spread, groupHash, parseGroupHash, packTrack, unpackTrack, meetPoints, groupMeta, readMeta, progress, nextMeet, groupRows, groupCue, groupWords, viaStops, gpxTrack, COLORS, MAX_RIDERS, HOURS, EARLY } from "../v2/lib/group.mjs";
import { secret, seal, unseal, packFix } from "../v2/lib/live.mjs";
import { maneuvers } from "../v2/lib/nav.mjs";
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
  assert.deepEqual(progress({}, meta, { lat: 46.1, lon: 10.02, acc: 5 }, T0), { k: -1, w: 1 }, "1.5 km away, never been on it");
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

test("Radio Gruppetto: who has stopped, who is off the route, who is at the top, never a stream of words", () => {
  const meta = readMeta(groupMeta({ name: "x", track, on: [climb("Passo", 12)] })), M = 60000, top = meta.meet[0].km, end = meta.meet[1].km;
  const f = (m, n, k, e, t) => { const q = track[Math.max(0, Math.min(track.length - 1, Math.round(Math.max(0, k) / end * (track.length - 1))))]; return { m, n, no: 0, la: q[0], lo: q[1], k, e, t }; };
  const run = (x0 = { every: Infinity }, lang = "it") => { const st = {}; return (now, list, x = {}) => { const c = groupCue(st, { list, meta, mine: "a", now, ...x0, ...x }); return c && groupWords(c, lang); }; };
  const me = (k, e, t) => f("a", "Rick", k, e, t), S = (k, e, t) => f("b", "Sara", k, e, t), L = (k, e, t) => f("c", "Luca", k, e, t);
  let say = run(), t = T0;
  assert.equal(say(t, [me(5, [30, 50], t), S(8, [15, 35], t), L(3, [40, 60], t)]), null, "nothing at the start");
  t += M; const up = () => [me(6, [28, 48], t), S(top, [-1, 20], t), L(3.4, [38, 58], t)];
  assert.equal(say(t, up(), { quiet: true }), null, "a turn is near");
  t += 5000; assert.equal(say(t, up()), "Sara è in cima", "kept, not lost"); t += 5000; assert.equal(say(t, up()), null, "once");
  t += 10000; assert.equal(say(t, [me(top, [-1, 20], t), S(top, [-1, 20], t), L(9, [8, 28], t)]), "Sei in cima. Manca Luca, tra 8 minuti.", "my arrival does not wait");
  t += 3 * M; assert.equal(say(t, [me(top, [-1, 20], t), S(top, [-1, 20], t), L(top, [-1, 20], t)]), "Tutti in cima");
  t += M; assert.equal(say(t, [me(top + 2, [-1, 15], t), S(top + 2, [-1, 15], t), L(top + 1, [-1, 18], t)]), null);
  // a long stop, told once, and when he goes again; a stop together (bar) or at the meeting point is not news
  say = run(); t = T0; const sit = (l = 3) => [me(8, [15, 35], t), S(8, [15, 35], t), L(l, [40, 60], t)];
  say(t, sit()); t += 2 * M; assert.equal(say(t, sit()), null, "a traffic light"); t += 2 * M; assert.equal(say(t, sit()), "Luca non si muove da 4 minuti, 5 chilometri dietro");
  t += 5 * M; assert.equal(say(t, sit()), null, "told once"); t += M; assert.equal(say(t, sit(3.2)), "Luca si muove di nuovo"); t += M; assert.equal(say(t, sit(3.5)), null);
  // off the route and back
  const lost = () => [me(8, [15, 35], t), { ...S(8, null, t), lo: 10.02, k: -1 }, L(4, [40, 60], t)]; t += M; assert.equal(say(t, lost()), null, "a GPS jump"); t += M; assert.equal(say(t, lost()), "Sara è fuori traccia, a 1,5 chilometri da te"); t += M; assert.equal(say(t, lost()), null);
  t += M; assert.equal(say(t, sit(4.4)), "Sara è di nuovo sulla traccia");
  // no news from one of them; or it is my phone that has no signal
  say = run(); t = T0; say(t, sit()); const quietL = (m) => [me(8, [15, 35], t), S(8, [15, 35], t), L(3, [40, 60], t - m * M)];
  t += 11 * M; assert.equal(say(t, quietL(5)), null); t += 6 * M; assert.equal(say(t, quietL(11)), "Nessuna notizia da Luca da 11 minuti"); t += M; assert.equal(say(t, quietL(12)), null);
  t += M; assert.equal(say(t, [me(top, [-1, 20], t), { ...S(8, null, t), la: 46.5, k: -1 }, L(3, [40, 60], t - 13 * M)]), "Sei in cima. Nessuna notizia da Sara e Luca.");
  say = run(); t = T0; say(t, sit()); t += 20 * M; assert.equal(say(t, sit(), { heard: t - 4 * M }), "Qui non c'è segnale: non vedo il gruppetto"); t += M; assert.equal(say(t, sit(), { heard: t - 5 * M }), null);
  // where everybody is: a minute after the start, then every five; together it is said once
  const ride = (now, spread) => { const d = (now - T0) / M * 0.25, r = (g, m, n) => ({ ...f(m, n, 5 + d + g, [Math.round(30 - d * 4 - g * 4), 50], now) }); return [r(0, "a", "Rick"), r(spread, "b", "Sara"), r(-spread / 2, "c", "Luca")]; };
  for (const [lang, spread, want] of [["it", 1.6, "Sara 7 minuti davanti. Luca 3 minuti dietro"], ["en", 1.6, "Sara 7 minutes ahead. Luca 3 minutes behind"], ["es", 1.6, "Sara 7 minutos por delante. Luca 3 minutos por detrás"], ["it", 0.1, "Siete tutti insieme"]]) {
    say = run({ every: 5 * M }, lang); const heard = []; for (let m = 0; m <= 7; m++) heard.push(say(T0 + m * M, ride(T0 + m * M, spread)));
    assert.deepEqual(heard.map((x) => (x ? 1 : 0)).join(""), spread > 1 ? "01000010" : "01000000", lang + JSON.stringify(heard)); assert.equal(heard[1], want);
  }
  // alone: silence; many: the two ends
  say = run(); say(T0, [me(5, [30, 50], T0)]); assert.equal(say(T0 + M, [me(top, [-1, 20], T0 + M)]), null);
  assert.equal(groupWords({ k: "where", l: [3, 1, -1, -7.2].map((d, i) => ({ n: "ABCD"[i], see: { d, min: null } })) }), "A 3 chilometri davanti. D 7 chilometri dietro. Gli altri in mezzo");
  assert.equal(groupWords({ k: "where", l: [{ n: "Ugo", see: { far: 0.8, off: true } }, { n: "Sara", see: { d: 0.1, min: 1 } }, { n: "Ada", see: { d: 0, min: 0 } }] }), "Ugo fuori traccia, a 800 metri da te. Sara e Ada con te");
  assert.equal(groupWords({ k: "top", n: ["a", "b", "c", "d"], end: false }), "In 4 sono in cima"); assert.equal(groupWords({ k: "top", n: ["Ana", "Leo"], end: true }, "es"), "Ana y Leo están en la llegada");
  assert.equal(groupWords({ k: "top", n: ["Sara"], end: true, name: "Passo dello Stelvio" }), "Sara è in cima", "the ride ends on the pass");
  assert.equal(groupWords({ k: "me", end: true, now: 0, mute: [], wait: [{ n: "A", at: M }, { n: "B", at: 12 * M }] }, "en"), "You're at the finish. 2 still to come, the last one in 12 minutes.");
  const v = viaStops(meta.track, meta.cum); assert.equal(v.length, 7); assert.ok(Math.abs(v[6].lat - track[300][0]) < 1e-4); assert.equal(v[0].lat, 46);
});
test("the turns of a Giro travel with the group, on the shorter track too", () => {
  const long = Array.from({ length: 5001 }, (_, i) => [46 + i * 0.0001, 10, 500]), h = [[1000, 2, 0, 50, -90.4], [4000, 13, 3, 20, 12], [9999, 2, 0, 0, 0]];
  const m = readMeta(JSON.parse(JSON.stringify(groupMeta({ name: "x", track: long, on: [], hints: h })))), t = maneuvers(m.hints, m.track.length);
  assert.equal(t.length, 2); assert.ok(Math.abs(m.track[t[0].i][0] - long[1000][0]) < 2e-4); assert.equal(t[0].k, maneuvers(h, 5001)[0].k); assert.equal(t[1].exit, 3);
  assert.deepEqual(readMeta(groupMeta({ name: "x", track, on: [] })).hints, []); assert.deepEqual(readMeta({ ...groupMeta({ name: "x", track, on: [] }), h: [["a"], [1, 2, 0, 0, null], [999, 2, 0, 0, 0]] }).hints, []);
});

test("on the way to the start is not off the route", () => {
  const meta = readMeta(groupMeta({ name: "x", track, on: [climb("Passo", 12)] })), st = {}, M = 60000, far = { lat: 46.0, lon: 10.02, speed: 3 };
  assert.deepEqual(progress(st, meta, far, T0), { k: -1, w: 1 }); assert.ok(progress(st, meta, { lat: 46.01, lon: 10, speed: 3 }, T0 + M).k > 0.8); assert.deepEqual(progress(st, meta, far, T0 + 2 * M), { k: -1 });
  const cue = {}, l = (t) => [{ m: "a", n: "Rick", la: 46.0, lo: 10, k: 0.1, e: [30, 50], t }, { m: "b", n: "Sara", la: 46, lo: 10.02, k: -1, w: 1, t }]; let heard = [];
  for (let i = 0; i < 8; i++) { const c = groupCue(cue, { list: l(T0 + i * M), meta, mine: "a", now: T0 + i * M, every: 5 * M }); if (c) heard.push(groupWords(c)); }
  assert.ok(heard.length && heard.every((x) => /^Sara a 1,5 chilometri da te$/.test(x)), JSON.stringify(heard)); assert.equal(groupRows(l(T0), meta, 0, T0, "a").find((r) => r.m === "b").state, "start");
});

test("the strip over the map: one state for each friend, a distance only when it helps", () => {
  const now = 1e12, my = { la: 46, lo: 10, k: 10 }, f = (o) => mateSpot({ la: 46.05, lo: 10, t: now, k: 15, ...o }, my, now);
  assert.deepEqual(f({}), { k: "ahead", km: 5 }); assert.deepEqual(f({ k: 8 }), { k: "behind", km: 2 });
  assert.deepEqual(f({ la: 46.0005, k: 10.05 }), { k: "with", km: null }); assert.equal(f({ k: 10.05 }).k, "with", "a hairpin above: same place on the route");
  assert.equal(f({ k: -1 }).k, "off"); assert.equal(f({ k: -1, w: 1 }).k, "start"); assert.equal(f({ t: now - 200000 }).k, "old", "silent: the last place says nothing");
  assert.equal(mateSpot({ la: 46.05, lo: 10, t: now, k: 15 }, { ...my, k: -1 }, now).k, "far", "I am off the route: as the crow flies"); assert.equal(mateSpot({ la: 46, lo: 10, t: now, k: 1 }, null, now).k, "free");
});
test("names on the map never sit on each other nor on my arrow; who is free does not move", () => {
  const b = (x, y) => ({ x, y, w: 70, h: 28 }), me = { x: 100, y: 100, w: 26, h: 30 };
  assert.deepEqual(spread([b(100, 100), b(300, 100)]), [0, 0]);
  const at = [b(120, 100), b(120, 101), b(120, 99), b(121, 100), b(400, 100)], dy = spread(at, [me]), put = at.map((q, i) => ({ ...q, y: q.y + dy[i] })).concat(me);
  for (let i = 0; i < put.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.abs(put[i].x - put[j].x) * 2 >= put[i].w + put[j].w || Math.abs(put[i].y - put[j].y) * 2 >= put[i].h + put[j].h, `${i} on ${j}`);
  assert.equal(dy[4], 0); assert.ok(Math.max(...dy.map(Math.abs)) < 130, "close to their place: " + dy);
});
