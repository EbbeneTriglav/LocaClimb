/* "Bici + treno" (#/viaggio): the chain of places, the clock along it, the link (v2/lib/trip.mjs) */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { newTrip, insertPt, addPt, removePt, movePt, wayBack, viaStations, viaLine, encodeTrip, decodeTrip, goodIts, clock, dayTotals, tripFeatures, getOff, likeDay, shiftIts, lineBetween, gapOn, gapVia, viaGap, noBooking, dayNo, tripDays, namePt, legNear, tripTitle, tripDoc, reopenTrip, firstDate, at, dayStr } from "../v2/lib/trip.mjs";
import { itinView, bikeRule, planUrl, nice, spreadOut } from "../v2/lib/transit.mjs";

const RULES = JSON.parse(readFileSync(new URL("../data/rail_bike_rules.json", import.meta.url), "utf8"));
const BG = { lat: 45.6983, lon: 9.6773, name: "Bergamo" }, TIR = { lat: 46.2155, lon: 10.1665, name: "Tirano" }, STE = { lat: 46.5286, lon: 10.453, name: "Passo dello Stelvio" }, BOR = { lat: 46.468, lon: 10.372, name: "Bormio" };
const D = "2027-06-12", T = (h, n = 0) => new Date(at(D, h, n)).toISOString();
const train = (dep, arr, x = {}) => ({ dep: T(dep), arr: T(arr), legs: [
  { cat: "self", mode: "BIKE", from: BG, to: { name: "Ponte S.Pietro" }, dep: T(dep), arr: T("09:15"), geom: [[45.7, 9.67], [45.7, 9.59]] },
  { cat: "regional", mode: "REGIONAL_RAIL", agency: "Trenord", name: "RE8", from: { name: "Ponte S.Pietro", lat: 45.7, lon: 9.59 }, to: TIR, dep: T("09:15"), arr: T(arr), geom: [[45.7, 9.59], [46.2, 10.16]],
    stops: [{ name: "Morbegno", lat: 46.137, lon: 9.57, arr: T("10:55") }, { name: "Sondrio", lat: 46.168, lon: 9.87, arr: T("11:20") }], ...x }] });

test("the chain: places in, out and moved, a night, the way back", () => {
  let t = newTrip([BG, STE], D);
  assert.deepEqual(t.legs, [{ m: "bike" }]);
  t = viaStations(t, 0, BG, TIR);
  assert.deepEqual(t.pts.map((p) => p.name), ["Bergamo", "Tirano", "Passo dello Stelvio"], "Bergamo is the station already");
  assert.deepEqual(t.legs.map((l) => l.m), ["train", "bike"]);
  assert.equal(t.pts[1].st, true);
  assert.deepEqual(viaStations(newTrip([STE, BG], D), 0, TIR, { lat: 45.7, lon: 9.59, name: "Ponte S.Pietro" }).legs.map((l) => l.m), ["bike", "train", "bike"]);
  const home = wayBack(t);
  assert.deepEqual(home.pts.map((p) => p.name), ["Bergamo", "Tirano", "Passo dello Stelvio", "Tirano", "Bergamo"]);
  assert.deepEqual(home.legs.map((l) => l.m), ["train", "bike", "bike", "train"]);
  assert.deepEqual(wayBack(newTrip([BG, STE], D)).pts.length, 3, "all by bike: straight home");
  assert.deepEqual(insertPt(t, 1, BOR).legs.map((l) => l.m), ["train", "bike", "bike"]);
  assert.deepEqual(insertPt(t, 0, BOR).legs.map((l) => l.m), ["train", "bike", "bike"], "off the train earlier: the rest is ridden");
  assert.deepEqual(removePt(home, 2).legs.map((l) => l.m), ["train", "bike", "train"]);
  assert.deepEqual(removePt(t, 1).legs, [{ m: "bike" }]);
  assert.equal(removePt(newTrip([BG, STE], D), 0).pts.length, 2, "never less than two places");
  t.legs[0].pick = T("08:42"); t.pts[1].night = true;
  const mv = movePt(t, 1, BOR);
  assert.equal(mv.legs[0].pick, undefined); assert.equal(mv.pts[1].night, true); assert.equal(mv.pts[1].name, "Bormio");
  assert.equal(addPt(t, BOR).legs.length, 3);
});

test("the link gives the same trip back, and a broken one gives nothing", () => {
  const t = { date: D, start: "07:30", pts: [BG, { ...TIR, st: true }, { ...BOR, name: "Bormio, centro; 1", night: true }, STE], legs: [{ m: "train", pick: T("08:42") }, { m: "own", dep: "12:30", arr: "13:40", what: "Bus Perego" }, { m: "bike" }] };
  assert.deepEqual(decodeTrip(encodeTrip(t)), t);
  assert.equal(decodeTrip("#/viaggio"), null);
  assert.equal(decodeTrip("#/viaggio?p=45,9"), null);
  assert.equal(decodeTrip("#/viaggio?p=45,9;999,9"), null);
  assert.equal(decodeTrip("#/viaggio?p=45,9,a;46,9,b&m=zz&d=x&h=9999").start, "08:00");
  assert.equal(decodeTrip("#/viaggio?p=45,9,%E0%A4;46,9").pts[0].name, "");
});

test("the clock: train, ride, a night; the train missed; an hour written too early", () => {
  const t = addPt(viaStations(newTrip([BG, STE], D), 0, BG, TIR), BOR), its = [train("08:42", "11:52"), train("10:42", "13:52")];
  const got = (i, ready) => (i === 0 ? { its } : i === 1 ? { min: 240, km: 60, gain: 2300 } : { min: 45, km: 20, gain: 10 });
  let ck = clock(t, got);
  assert.deepEqual(ck.legs.map((e) => e.state), ["ok", "ok", "ok"]);
  assert.equal(ck.legs[1].arr, at(D, "15:52")); assert.equal(ck.end, at(D, "16:37"));
  const d = dayTotals(t, ck);
  assert.equal(d.length, 1); assert.equal(d[0].km, 80); assert.equal(d[0].ride, 285 + 33, "the 33 minutes to the first station count");
  t.pts[2].night = true; ck = clock(t, got);
  assert.equal(ck.legs[2].dep, at(D, "08:00", 1)); assert.equal(ck.legs[2].day, 1);
  assert.equal(dayTotals(t, ck).length, 2);
  t.legs[0].pick = its[1].dep;
  assert.equal(clock(t, got).legs[0].arr, at(D, "13:52"));
  t.start = "09:00"; t.legs[0].pick = its[0].dep;
  assert.equal(clock(t, got).legs[0].arr, at(D, "13:52"), "the chosen one is gone: the next");
  t.start = "11:00";
  ck = clock(t, got); assert.deepEqual(ck.legs.map((e) => e.state), ["none", "wait", "wait"]); assert.equal(ck.end, null);
  assert.equal(clock(t, () => null).legs[0].state, "wait");
  const o = newTrip([BG, TIR, BOR], D); o.legs[1] = { m: "own", dep: "09:00", arr: "10:00" };
  assert.equal(clock(o, () => ({ min: 120 })).legs[1].state, "late");
  o.legs[1] = { m: "own" }; assert.equal(clock(o, () => ({ min: 120 })).legs[1].state, "edit");
});

test("after a ride the rider is on the platform ten minutes early, from home not", () => {
  const seen = [], t = newTrip([TIR, BOR, TIR, BG], D); t.legs[0].m = "bus"; t.legs[2].m = "train";
  clock(t, (i, r) => { seen.push([i, r]); return i === 1 ? { min: 60 } : { its: [train("08:42", "11:52")] }; });
  assert.deepEqual(seen, [[0, at(D, "08:00")], [1, at(D, "11:52")], [2, at(D, "13:02")]]);
});

test("journeys: with the bike first, a bus without a rule only when nothing else goes", () => {
  const ok = train("08:42", "11:52"), bus = (agency, name) => ({ ...ok, arr: T("11:00"), legs: [{ cat: "other", mode: "BUS", agency, name, from: TIR, to: BOR, dep: T("10:00"), arr: T("11:00") }] });
  assert.deepEqual(goodIts([bus("Autolinee Rossi", "12"), ok], RULES), [ok]);
  assert.equal(goodIts([bus("Autolinee Rossi", "12")], RULES).length, 1);
  assert.equal(itinView(bus("Autolinee Rossi", "12"), RULES).bike, "no");
  assert.equal(itinView(bus("PostAuto AG", "811"), RULES).bike, "reserve");
  assert.equal(bikeRule({ cat: "other", mode: "BUS", agency: "PostAuto AG", name: "811", dep: "2027-01-09T08:10:00Z" }, RULES).bike, "check", "in winter the rack may be off");
  assert.equal(bikeRule({ cat: "other", mode: "BUS", agency: "Südtirolmobil - Altoadigemobilità", name: "273" }, RULES).bike, "check");
  assert.equal(bikeRule({ cat: "other", mode: "BUS", agency: "Südtirolmobil - Altoadigemobilità", name: "B250" }, RULES).bike, "no");
  assert.equal(goodIts([bus("Südtirolmobil - Altoadigemobilità", "250")], RULES).length, 0, "the operator says no: never offered");
  assert.match(planUrl(BG, TIR, T("08:00"), 4, false, true), /&n=4&bus=1$/);
});

test("getting off earlier, the lines on the map, a line out of the timetables", () => {
  const it = train("08:42", "11:52");
  assert.deepEqual(getOff(it).map((s) => s.name), ["Morbegno", "Sondrio"]);
  assert.equal(getOff({ legs: [] }).length, 0);
  const t = viaStations(newTrip([BG, STE], D), 0, BG, TIR), ck = clock(t, (i) => (i ? { min: 9 } : { its: [it] }));
  assert.deepEqual(tripFeatures(t, ck, () => [[46.2, 10.1], [46.5, 10.4]]).map((f) => f.properties.k), ["b", "t", "b"]);
  assert.deepEqual(lineBetween(RULES, TIR, BOR).map((x) => [x.line.id, x.a.name, x.b.name]), [["perego", "Tirano", "Bormio"]]);
  assert.equal(lineBetween(RULES, BG, BOR).length, 0);
  const [x] = lineBetween(RULES, TIR, STE), v = viaLine(newTrip([TIR, STE], D), 0, x);
  assert.deepEqual(v.pts.map((p) => p.name), ["Tirano", "Bormio", "Passo dello Stelvio"], "up to Bormio by bus, the climb is ridden");
  assert.deepEqual(v.legs, [{ m: "own", what: "Bus Perego" }, { m: "bike" }]);
  const [y] = lineBetween(RULES, STE, TIR); assert.deepEqual(viaLine(newTrip([STE, TIR], D), 0, y).legs.map((l) => l.m), ["bike", "own"]);
});

test("beyond the timetables: the same weekday inside them, carried to the day asked", () => {
  const x = likeDay(T("08:00"), "2027-03-21"), d = new Date(x.iso);
  assert.equal(d.getDay(), new Date(T("08:00")).getDay()); assert.ok(+d < at("2027-03-21", "00:00")); assert.equal(d.getHours(), 8);
  assert.equal(x.days % 7, 0);
  const [it] = shiftIts([{ dep: x.iso, arr: x.iso, legs: [{ dep: x.iso, arr: x.iso, stops: [{ name: "a", arr: x.iso }] }] }], x.days);
  assert.equal(it.dep, T("08:00")); assert.equal(it.legs[0].stops[0].arr, T("08:00"));
  assert.equal(firstDate(new Date(at(D, "07:00"))), D);
  assert.equal(firstDate(new Date(at(D, "21:00"))), dayStr(new Date(at(D, "12:00", 1))));
});

test("Emilia-Romagna: the Tper trains are in no timetable, the page says so and guesses them (Rick, Reggio Emilia - Resia)", () => {
  const RE = { lat: 44.6983, lon: 10.6312, name: "Reggio Emilia" }, BO = { lat: 44.4939, lon: 11.3427, name: "Bologna" }, ME = { lat: 46.6727, lon: 11.1498, name: "Merano" }, SP = { lat: 44.111, lon: 9.813, name: "La Spezia" };
  const x = gapOn(RULES, RE, ME); assert.equal(x.side, "from"); assert.equal(x.hub.name, "Bologna Centrale"); assert.ok(x.est >= 50 && x.est <= 80);
  assert.equal(gapOn(RULES, ME, RE).side, "to"); assert.equal(gapOn(RULES, RE, BO).side, "in");
  assert.equal(gapOn(RULES, BO, ME), null, "from Bologna the trains are Trenitalia's"); assert.equal(gapOn(RULES, SP, ME), null); assert.equal(gapOn(RULES, BG, TIR), null);
  const t = viaGap({ ...newTrip([RE, ME], D), legs: [{ m: "train" }] }, 0, x);
  assert.deepEqual(t.pts.map((p) => p.name), ["Reggio Emilia", "Bologna Centrale", "Merano"]); assert.deepEqual(t.legs, [{ m: "own", what: "Regionale Tper", est: x.est }, { m: "train" }]);
  assert.deepEqual(viaGap({ ...newTrip([ME, RE], D), legs: [{ m: "train" }] }, 0, gapOn(RULES, ME, RE)).legs.map((l) => l.m), ["train", "own"]);
  assert.deepEqual(decodeTrip(encodeTrip(t)), t);
  const ck = clock(t, () => null); assert.equal(ck.legs[0].state, "est"); assert.equal(ck.legs[0].arr, at(D, "08:00") + (30 + x.est) * 60000); assert.equal(ck.legs[1].ready, ck.legs[0].arr + 600000);
  t.legs[0] = { ...t.legs[0], dep: "08:10", arr: "09:05" }; assert.equal(clock(t, () => null).legs[0].state, "ok");
  assert.equal(viaGap({ ...newTrip([RE, BO], D), legs: [{ m: "train" }] }, 0, gapOn(RULES, RE, BO)).pts.length, 2);
});

test("station names in capitals are written as on the signs", () => {
  assert.equal(nice("REGGIO EMILIA"), "Reggio Emilia"); assert.equal(nice("BOLOGNA C.LE"), "Bologna C.le"); assert.equal(nice("S.BENEDETTO DEL TRONTO"), "S.Benedetto del Tronto");
  assert.equal(nice("Ponte S.Pietro"), "Ponte S.Pietro"); assert.equal(nice("OEBB"), "OEBB"); assert.equal(nice("ORA", true), "Ora"); assert.equal(nice("SAD"), "SAD"); assert.equal(nice(""), "");
});

test("the stations asked are not all on the same line", () => {
  const s = (name, lat, lon) => ({ name, lat, lon }), l = [s("Scuol", 46.796, 10.281), s("Ardez", 46.774, 10.202), s("Sagliains", 46.763, 10.09), s("Landeck", 47.148, 10.565), s("Merano", 46.6727, 11.1498)];
  assert.deepEqual(spreadOut(l, 4).map((x) => x.name), ["Scuol", "Ardez", "Landeck", "Merano"]);
  assert.deepEqual(spreadOut(l.slice(0, 2), 3).map((x) => x.name), ["Scuol", "Ardez"], "nothing else: the neighbours are better than nothing");
});

test("Trenitalia Tper, the way by Modena and Mantova: only from the west of the region to the north", () => {
  const RE = { lat: 44.6977, lon: 10.6386 }, MO = { lat: 44.6545, lon: 10.9303 }, BO = { lat: 44.5058, lon: 11.343 }, ME = { lat: 46.6733, lon: 11.1503 }, RN = { lat: 44.0642, lon: 12.5743 };
  const x = gapVia(RULES, RE, ME);
  assert.equal(x.hub.name, "Verona Porta Nuova"); assert.ok(Math.abs(x.est - 153) <= 15, "Trenitalia: 07:44 -> 10:17, 153 minutes; here " + x.est);
  assert.equal(gapVia(RULES, MO, ME).est, 131, "Modena 08:06 -> Verona 10:17");
  assert.equal(gapVia(RULES, BO, ME), null); assert.equal(gapVia(RULES, RE, RN), null); assert.equal(gapVia({}, RE, ME), null);
  const t = viaGap(newTrip([{ ...RE, name: "Reggio Emilia" }, { ...ME, name: "Merano" }], "2027-01-04", "07:30"), 0, x);
  assert.equal(t.pts.length, 3); assert.equal(decodeTrip(encodeTrip(t)).legs[0].what, "Regionali Tper via Modena e Mantova");
});

test("a trip in the profile: what is saved, and what comes back", () => {
  let t = newTrip([{ ...BG }, { ...TIR }, { ...STE }, { ...TIR }, { ...BG }], "2027-06-12", "07:00");
  t = { ...t, legs: [{ m: "train", pick: "2027-06-12T06:10:00.000Z" }, { m: "bike" }, { m: "bike" }, { m: "own", what: "Treno", dep: "17:00", arr: "19:00" }] };
  assert.equal(tripTitle(t), "Bergamo → Passo dello Stelvio", "to the farthest place, not back home");
  const ck = clock(t, (i) => (t.legs[i].m === "bike" ? { min: 120, km: 45.25, gain: 1200.4 } : { its: [train("08:10", "10:00")] })), d = tripDoc(t, ck, "  ", 5);
  assert.deepEqual({ ...d, hash: 0 }, { name: "Bergamo → Passo dello Stelvio", hash: 0, date: "2027-06-12", days: 1, km: 90.5, up: 2401, moves: 2, savedAt: 5 });
  assert.equal(tripDoc(t, null, "x".repeat(200)).name.length, 80); assert.equal(tripDoc(t, null, "Mio").km, 0, "saved before the hours are known");
  const r = reopenTrip(d, new Date(2027, 5, 1)); assert.equal(r.moved, false); assert.equal(encodeTrip(r.t), d.hash, "opened again it is the same link: nothing to save yet"); assert.ok(r.t.legs[0].pick);
  const late = reopenTrip(d, new Date(2027, 6, 1, 12)); assert.equal(late.moved, true); assert.equal(late.t.date, "2027-07-02"); assert.equal(late.t.legs[0].pick, undefined, "the trains of another day are not kept");
  assert.equal(late.t.pts.length, 5); assert.equal(reopenTrip({ hash: "#/giro" }), null); assert.equal(reopenTrip(null), null);
});

test("a stretch that ends days later: the day of the arrival is known, the last one too (Rick 31/12/2026)", () => {
  const t = newTrip([BG, STE, TIR], D), ck = clock(t, (i) => ({ min: i ? 60 * 50 : 90, km: 10, gain: 0 })), day = (n) => at(D, "12:00", n);
  assert.deepEqual([dayNo(t, at(D, "23:59")), dayNo(t, at(D, "00:01", 1)), dayNo(t, day(3))], [0, 1, 3]);
  assert.equal(dayNo(t, ck.end), 2); assert.equal(tripDays(t, ck), 3); assert.equal(tripDoc(t, ck).days, 3); assert.equal(dayTotals(t, ck).length, 1, "both start on the first day");
  assert.equal(tripDays(t, clock(t, () => null)), 1); assert.equal(tripDays(t, null), 1);
  const w = newTrip([BG, STE], "2027-03-27"); assert.equal(dayNo(w, at("2027-03-27", "12:00", 2)), 2, "the night the clocks change");
});
test("a point tapped on the map goes in the stretch it is near, by its road when we know it", () => {
  const A = { lat: 45, lon: 9 }, B = { lat: 45, lon: 10 }, C = { lat: 46, lon: 10 }, t = newTrip([A, B, C], D), p = { lat: 45.05, lon: 9.4, name: "" };
  assert.equal(legNear(t, p), 0); assert.equal(legNear(t, { lat: 45.6, lon: 10.1 }), 1);
  assert.equal(legNear(t, p, (i) => (i ? [[45, 10], [45.05, 9.4], [46, 10]] : [[45, 9], [44.5, 9.5], [45, 10]])), 1, "the road of the second one passes there");
  const n = insertPt(t, 0, p); assert.deepEqual(namePt(n, 1, "Lodi").pts.map((q) => q.name), [undefined, "Lodi", undefined, undefined]); assert.equal(n.pts[1].name, "", "the first one is not touched");
});
test("Reggio Emilia - Bolzano: the regional to Bologna comes before the Intercity whose bike place must be booked", () => {
  const BO = { name: "Bologna C.le", lat: 44.5057, lon: 11.3432 }, BZ = { name: "Bolzano", lat: 46.4966, lon: 11.3583 }, RE = { name: "Reggio Emilia", lat: 44.698, lon: 10.631 };
  const leg = (cat, name, from, to, dep, arr) => ({ cat, mode: cat === "long" ? "HIGHSPEED_RAIL" : "REGIONAL_RAIL", agency: "Trenitalia", name, from, to, dep: T(dep), arr: T(arr) }), it = (...legs) => ({ dep: legs[0].dep, arr: legs[legs.length - 1].arr, legs });
  const rv = leg("regional", "RV 3840", BO, BZ, "10:10", "13:30"), ic = it(leg("long", "IC 605", RE, BO, "09:11", "09:56"), rv), opt = (x, eta) => ({ st: BZ, its: [x], eta: at(D, eta) });
  assert.equal(itinView(ic, RULES).bike, "reserve"); const top = opt(ic, "13:31");
  assert.equal(noBooking(top, [opt(it(rv), "13:31")], RULES).i, 0, "the same train from Bologna, nothing to book");
  assert.equal(noBooking(top, [opt(it(rv), "14:50")], RULES).i, 0); assert.equal(noBooking(top, [opt(it(rv), "16:00")], RULES).i, 1, "much later: under the Intercity"); assert.equal(noBooking(top, [opt(it(rv), "18:00")], RULES), null);
  assert.equal(noBooking(opt(it(rv), "13:31"), [opt(it(rv), "13:31")], RULES), null, "the best needs no booking either"); assert.equal(noBooking(null, [opt(it(rv), "13:31")], RULES).i, 0); assert.equal(noBooking(top, [], RULES), null);
  const two = { st: BZ, its: [ic, it(rv)], eta: at(D, "13:00") }; assert.deepEqual(noBooking(top, [two], RULES).opt.its.map((x) => x.legs.length), [1, 2], "of its trains the first without a booking");
});
