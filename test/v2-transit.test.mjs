import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { goodIts } from "../v2/lib/trip.mjs?v=134";
import { pickStations, bikeRule, itinView, bikeable, departIso, minuteOfDay, hm, dur, trainFeatures, planUrl, stopsUrl, roadTableUrl, roadKm, guessHours, toStation, dayTrip, trainFrom, stillToday, worthIt, missingLines } from "../v2/lib/transit.mjs";

const RULES = JSON.parse(readFileSync(new URL("../data/rail_bike_rules.json", import.meta.url), "utf8"));
const MILANO = { lat: 45.4642, lon: 9.19 }, STELVIO = { lat: 46.5285, lon: 10.4532 };

test("data/rail_bike_rules.json: every operator has a valid pattern, a regional rule, a https source and the day it was checked", () => {
  assert.ok(RULES.operators.length >= 6);
  for (const o of RULES.operators) {
    assert.doesNotThrow(() => new RegExp(o.match, "i"), o.id);
    assert.ok(o.regional && ["yes", "reserve", "no", "check"].includes(o.regional.bike), o.id);
    if (o.long) assert.ok(["yes", "reserve", "no", "check"].includes(o.long.bike), o.id);
    assert.match(o.source, /^https:\/\//, o.id);
    assert.match(o.ticket, /^https:\/\//, o.id);
    assert.match(o.checked, /^\d{4}-\d{2}-\d{2}$/, o.id);
  }
});

test("bike rules per operator: Trenord yes, a Frecciarossa no, ÖBB long-distance with reservation, unknown -> check", () => {
  assert.equal(bikeRule({ cat: "regional", agency: "Trenord" }, RULES).bike, "yes");
  assert.equal(bikeRule({ cat: "regional", agency: "TRENITALIA" }, RULES).bike, "yes");
  assert.equal(bikeRule({ cat: "long", agency: "TRENITALIA" }, RULES).bike, "no");
  assert.equal(bikeRule({ cat: "long", agency: "ÖBB-Personenverkehr AG" }, RULES).bike, "reserve");
  assert.equal(bikeRule({ cat: "regional", agency: "Rhätische Bahn" }, RULES).op, "Ferrovie svizzere");
  assert.equal(bikeRule({ cat: "regional", agency: "TER Auvergne-Rhône-Alpes" }, RULES).op, "SNCF");
  assert.equal(bikeRule({ cat: "regional", agency: "SAD Trasporto locale" }, RULES).bike, "check");
  assert.equal(bikeRule({ cat: "regional", agency: "Tper" }, RULES).bike, "check", "'ter' must not match inside another word");
});

test("stations: the real one near the climb, not the halt next to it nor one behind home", () => {
  const st = [
    { name: "Villa Di Tirano", lat: 46.1963, lon: 10.1305, imp: 1.5e-5 },
    { name: "Tirano", lat: 46.2158, lon: 10.1657, imp: 1.1e-3 },
    { name: "Tirano, RhB", lat: 46.2157, lon: 10.1667, imp: 1e-3 },
    { name: "Sondrio", lat: 46.1696, lon: 9.8693, imp: 8e-4 },
    { name: "Monza", lat: 45.5779, lon: 9.2723, imp: 1e-3 },
    { name: "Campocologno", lat: 46.2334, lon: 10.1419, imp: 5.2e-4 }
  ];
  const p = pickStations(st, MILANO, { lat: 46.4669, lon: 10.3705 }, 3);
  assert.equal(p[0].name, "Tirano");
  assert.ok(!p.some((s) => s.name === "Tirano, RhB"), "two stations 100 m apart count once");
  assert.ok(!p.some((s) => s.name === "Monza"), "a station near home is no shortcut");
  assert.ok(!p.some((s) => s.name === "Campocologno"), "a halt 3 km from Tirano gives way to Tirano, even if a bit closer to the climb");
  assert.ok(p.findIndex((s) => s.name === "Villa Di Tirano") === -1 || p.findIndex((s) => s.name === "Villa Di Tirano") > p.findIndex((s) => s.name === "Sondrio"), "a small halt ranks after a real station a bit farther");
});

const leg = (o) => ({ cat: "regional", agency: "Trenord", name: "RE8", from: { name: "Milano Centrale" }, to: { name: "Tirano" }, geom: [[45.48, 9.2], [46.2, 10.1]], ...o });
test("an itinerary as the Giro shows it: the worst rule of its trains; a bus in the middle = no bike", () => {
  const ok = { dep: "2026-11-21T07:04:00Z", arr: "2026-11-21T09:55:00Z", legs: [{ cat: "self", mode: "BIKE" }, leg({ dep: "2026-11-21T07:20:00Z", arr: "2026-11-21T09:53:00Z" })] };
  const v = itinView(ok, RULES);
  assert.equal(v.bike, "yes");
  assert.equal(v.names, "RE8 Trenord");
  assert.equal(v.from, "Milano Centrale");
  assert.equal(v.dep, "2026-11-21T07:20:00Z", "the train's own departure, not the ride to the station");
  assert.deepEqual(v.tickets, [{ op: "Trenord", url: "https://www.trenord.it/" }]);
  const fr = { ...ok, legs: [leg({ cat: "long", agency: "TRENITALIA", name: "FR 8703" }), leg({})] };
  assert.equal(itinView(fr, RULES).bike, "no");
  const bus = { ...ok, legs: [leg({}), { cat: "other", agency: "SAD", name: "B250" }] };
  assert.equal(itinView(bus, RULES).bike, "no");
  const its = [{ ...ok, arr: "2026-11-21T10:55:00Z" }, ok, fr];
  assert.deepEqual(bikeable(its, RULES).map((x) => x.arr), ["2026-11-21T09:55:00Z", "2026-11-21T10:55:00Z"]);
  assert.equal(trainFeatures(ok).length, 1);
  assert.deepEqual(trainFeatures(ok)[0].geometry.coordinates[0], [9.2, 45.48]);
});

test("clock helpers and URLs", () => {
  const now = new Date(2026, 10, 18, 21, 0);
  const iso = departIso(1, "07:30", now), d = new Date(iso);
  assert.equal(d.getDate(), 19); assert.equal(d.getHours(), 7); assert.equal(d.getMinutes(), 30);
  assert.equal(minuteOfDay(iso), 450);
  assert.equal(hm(iso), "07:30");
  assert.equal(dur(153), "2h33"); assert.equal(dur(42), "42 min"); assert.equal(dur(1559.7), "26h00", "never 25h60");
  assert.equal(stopsUrl(46.46694, 10.37051, 60), "/api/transit/stops?lat=46.4669&lon=10.3705&km=60");
  assert.match(planUrl(MILANO, STELVIO, "2026-11-21T06:30:00.000Z"), /^\/api\/transit\/plan\?from=45\.46420,9\.19000&to=46\.52850,10\.45320&time=2026-11-21T06%3A30%3A00\.000Z&n=3$/);
  assert.match(planUrl(STELVIO, MILANO, "2026-11-21T16:00:00.000Z", 3, true), /&n=3&post=bike$/, "the trip back ends riding home from the station");
});

test("road distance decides which stations get a timetable query (Milano -> Stelvio: Tirano, not the Engadin)", () => {
  const st = [{ name: "Zernez", lat: 46.6987, lon: 10.0926, toT: 34, toH: 150 }, { name: "Tirano", lat: 46.2158, lon: 10.1657, toT: 45, toH: 120 }];
  assert.equal(roadTableUrl(st, STELVIO), "https://router.project-osrm.org/table/v1/driving/10.09260,46.69870;10.16570,46.21580;10.45320,46.52850?sources=0;1&destinations=2&annotations=distance");
  assert.deepEqual(roadKm({ code: "Ok", distances: [[55000], [60500]] }, 2), [55, 60.5]);
  assert.deepEqual(roadKm(null, 2), [null, null], "OSRM down: straight lines");
  const g = (s, road) => guessHours({ ...s, road });
  assert.ok(g(st[0], null) < g(st[1], null), "in a straight line the Engadin looks better...");
  assert.ok(g(st[1], 60.5) < g(st[0], 55), "...by road and from Milano, Tirano is");
});

test("toStation: nothing when the ride ends at the station, else road ~1.3x at 20 km/h", () => {
  const st = { lat: 46.2163, lon: 10.1660 };
  assert.deepEqual(toStation({ lat: 46.2170, lon: 10.1665 }, st), { km: 0, min: 0 });
  const r = toStation({ lat: 46.5286, lon: 10.4532 }, st);   // Stelvio -> Tirano, ~41 km straight
  assert.ok(r.km > 45 && r.km < 60 && r.min === Math.round(r.km / 20 * 60), JSON.stringify(r));
});

test("dayTrip: first train with the bike after the ride -> home the same day, late, or none", () => {
  const ready = Date.parse("2026-11-21T15:00:00Z");
  const back = (dep, arr) => ({ dep, arr, legs: [leg({ dep, arr })] });
  const ok = dayTrip(ready, [back("2026-11-21T16:08:00Z", "2026-11-21T19:02:00Z"), back("2026-11-21T15:08:00Z", "2026-11-21T18:02:00Z")], RULES);
  assert.equal(ok.state, "ok"); assert.equal(ok.dep, "2026-11-21T15:08:00Z"); assert.equal(ok.wait, 8);
  assert.equal(dayTrip(ready, [back("2026-11-21T14:30:00Z", "2026-11-21T17:00:00Z")], RULES).state, "none", "a train before the ride ends does not count");
  assert.equal(dayTrip(ready, [], RULES).state, "none");
  const late = dayTrip(ready, [back("2026-11-21T22:30:00Z", "2026-11-22T01:10:00Z")], RULES);
  assert.equal(late.state, new Date("2026-11-22T01:10:00Z").toDateString() === new Date(ready).toDateString() ? "ok" : "late");
});

/* the field trips of 30/12/2026 (Bolzano -> Stelvio, Barcelona -> Montseny, Ljubljana -> Vršič) */
const BOLZANO = { lat: 46.4966, lon: 11.3583 };
test("stations: a crowd of halts near the climb does not push out the one near home that gets there first", () => {
  const halts = Array.from({ length: 16 }, (_, i) => ({ name: "Engadin " + i, lat: 46.35 + i * 0.03, lon: 9.95 - (i % 4) * 0.09, imp: 5e-4 }));
  const p = pickStations([...halts, { name: "MERANO", lat: 46.6735, lon: 11.15, imp: 6e-4 }], BOLZANO, STELVIO, 8);
  assert.ok(p.some((s) => s.name === "MERANO"), p.map((s) => s.name).join(", "));
  assert.equal(p.length, 8);
});
test("a train slower than the whole ride from home is not offered; road unknown: it stays", () => {
  const t0 = Date.parse("2027-01-09T07:00:00Z"), h = (x) => t0 + x * 3600000;
  assert.equal(worthIt(h(10.3), t0, 103), false, "Bolzano -> Edolo -> Stelvio, 103 km by bike: 5h43");
  assert.equal(worthIt(h(6.5), t0, 103), true, "within the hour of grace");
  assert.equal(worthIt(h(20), t0, null), true);
});
test("a line missing from the timetables is named only where it helps", () => {
  assert.deepEqual(missingLines(RULES, BOLZANO, STELVIO).map((m) => m.id), ["venosta"]);
  assert.deepEqual(missingLines(RULES, MILANO, STELVIO).map((m) => m.id), ["perego"], "from Milano the way is Tirano: the bus on to Bormio, never the Venosta line");
  assert.deepEqual(missingLines(RULES, { lat: 46.69, lon: 10.55 }, STELVIO), [], "home is already there");
  assert.deepEqual(missingLines({ operators: [] }, BOLZANO, STELVIO), []);
  for (const m of RULES.missing) { assert.match(m.url, /^https:\/\//); assert.match(m.source, /^https:\/\//); assert.match(m.checked, /^\d{4}-\d{2}-\d{2}$/); assert.ok(m.stations.length); }
});
test("trains are never searched from a time already gone", () => {
  const now = new Date("2026-12-30T14:00:00Z");
  assert.deepEqual(trainFrom("2026-12-30T07:00:00.000Z", now), { iso: "2026-12-30T14:00:00.000Z", past: true });
  assert.deepEqual(trainFrom("2026-12-31T07:00:00.000Z", now), { iso: "2026-12-31T07:00:00.000Z", past: false });
});
test("dayTrip: the last train is gone and the first is tomorrow -> not 'after midnight'", () => {
  const ready = new Date(2027, 0, 9, 21, 0).getTime(), at = (d, h) => new Date(2027, 0, d, h, 10).toISOString();
  const r = dayTrip(ready, [{ dep: at(10, 6), arr: at(10, 13), legs: [leg({ dep: at(10, 6), arr: at(10, 13) })] }], RULES);
  assert.equal(r.state, "next");
});
test("bike rules checked 30/12/2026: Renfe, Slovenia, Trentino, Alto Adige", () => {
  const b = (agency, cat = "regional") => bikeRule({ cat, agency }, RULES);
  assert.equal(b("RENFE OPERADORA").bike, "yes"); assert.equal(b("Renfe Cercanias").op, "Renfe"); assert.equal(b("Renfe Operadora", "long").bike, "no");
  assert.equal(b("SŽ - Potniški promet, d.o.o.").op, "Slovenske železnice");
  assert.equal(b("OEBB Personenverkehr AG Kundenservice").op, "ÖBB");
  assert.equal(b("Trentino trasporti S.p.A.").bike, "check", "only a newspaper says 2 €: to be confirmed");
  assert.equal(b("altoadigemobilità").op, "altoadigemobilità");
  const tr = (from, to) => bikeRule({ cat: "regional", agency: "TRENITALIA", from, to }, RULES).price, MERANO = { lat: 46.6735, lon: 11.15 };
  assert.match(tr(BOLZANO, MERANO), /7,50/); assert.match(tr({ lat: 45.43, lon: 10.98 }, BOLZANO), /3,50/);
});

test("Bergamo -> Tirano (Rick 31/12/2026): the ride to the station is said, and home is home, not the last station", () => {
  const it = { dep: "2027-01-02T06:42:00Z", arr: "2027-01-02T09:53:00Z", legs: [{ cat: "self", mode: "BIKE", dep: "2027-01-02T06:42:00Z", arr: "2027-01-02T07:15:00Z" },
    leg({ from: { name: "Ponte S.Pietro" }, dep: "2027-01-02T07:15:00Z", arr: "2027-01-02T07:49:00Z" }), leg({ dep: "2027-01-02T08:02:00Z", arr: "2027-01-02T09:52:00Z" })] };
  const v = itinView(it, RULES);
  assert.deepEqual([v.ride, v.from, v.leave], [33, "Ponte S.Pietro", it.dep]);
  assert.equal(itinView({ ...it, legs: it.legs.slice(1) }, RULES).ride, 0);
  const back = { dep: "2026-11-21T15:08:00Z", arr: "2026-11-21T18:40:00Z", legs: [leg({ dep: "2026-11-21T15:08:00Z", arr: "2026-11-21T18:02:00Z" }), { cat: "self", mode: "BIKE", dep: "2026-11-21T18:02:00Z", arr: "2026-11-21T18:40:00Z" }] };
  assert.equal(dayTrip(Date.parse("2026-11-21T15:00:00Z"), [back], RULES).arr, back.arr);
});
test("in the evening today's trains are no day out: tomorrow is asked", () => {
  const now = new Date(2026, 11, 31, 19, 14), at = (d, h) => +new Date(2026, 11, d, h);
  assert.equal(stillToday([at(31, 23), at(32, 9)], now), false);
  assert.equal(stillToday([], now), false);
  assert.equal(stillToday([at(31, 17)], new Date(2026, 11, 31, 10)), true);
});

test("long-distance trains by their name and place: Intercity and Railjet with a booking, Frecce and Italo no, an unknown one not offered", () => {
  const BO = { name: "Bologna", lat: 44.506, lon: 11.343 }, BZ = { name: "Bolzano", lat: 46.4966, lon: 11.3583 }, VI = { name: "Villach", lat: 46.618, lon: 13.848 }, KL = { name: "Klagenfurt", lat: 46.616, lon: 14.313 };
  const r = (agency, name, from = BO, to = BZ) => bikeRule({ cat: "long", mode: "HIGHSPEED_RAIL", agency, name, from, to }, RULES);
  assert.equal(r("TRENITALIA", "IC 603").bike, "reserve"); assert.match(r("TRENITALIA", "IC 603").price, /3,50/);
  assert.equal(r("TRENITALIA", "EC 14").bike, "reserve"); assert.equal(r("TRENITALIA", "FR 8502").bike, "no"); assert.equal(r("Italo", "NTV").bike, "no");
  assert.equal(r("DB Fernverkehr AG", "EC/RJ 88").op, "Railjet DB-ÖBB"); assert.match(r("DB Fernverkehr AG", "EC/RJ 88").ticket, /obb-italia/); assert.equal(r("DB Fernverkehr AG", "EC/RJ 88").bike, "reserve");
  assert.doesNotMatch(r("ÖBB-Personenverkehr AG", "RJ 130", VI, KL).price, /12 €/, "inside Austria the Austrian rule");
  const T = (h) => `2027-01-04T${h}:00Z`, it = (arr, cat, agency, name) => ({ dep: T("06:45"), arr: T(arr), legs: [{ cat, mode: "RAIL", agency, name, from: BO, to: BZ, dep: T("06:45"), arr: T(arr) }] });
  const rj = it("10:50", "long", "DB Fernverkehr AG", "EC/RJ 88"), rv = it("13:20", "regional", "TRENITALIA", "RV 3466"), near = it("11:00", "regional", "TRENITALIA", "RV 1"), blind = it("09:00", "long", "Some Railway", "X 1");
  for (const f of [bikeable, goodIts]) {
    assert.deepEqual(f([rv, rj, blind], RULES), [rj, rv], "two and a half hours sooner: first, with its booking");
    assert.deepEqual(f([near, rj], RULES), [near, rj], "ten minutes are not worth a place to book");
  }
});
