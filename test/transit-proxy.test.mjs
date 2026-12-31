import { test } from "node:test";
import assert from "node:assert/strict";
import { decodePolyline, decodeFlexPolyline, legCat, normMotis, normHere, railStations, planKey, validPlan, handleTransit, longOnes } from "../cf/transit.js";

test("polylines: Google (MOTIS) and HERE flexible, the reference examples", () => {
  assert.deepEqual(decodePolyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@", 5), [[38.5, -120.2], [40.7, -120.95], [43.252, -126.453]]);
  assert.deepEqual(decodeFlexPolyline("BFoz5xJ67i1B1B7PzIhaxL7Y"), [[50.10228, 8.69821], [50.10201, 8.69567], [50.10063, 8.6915], [50.09878, 8.68752]]);
  assert.throws(() => decodeFlexPolyline("B!"));
});

test("leg kinds: regional trains carry bikes, high-speed and buses are told apart", () => {
  assert.equal(legCat("REGIONAL_RAIL"), "regional");
  assert.equal(legCat("regionalTrain"), "regional");
  assert.equal(legCat("HIGHSPEED_RAIL"), "long");
  assert.equal(legCat("BUS"), "other");
  assert.equal(legCat("BIKE"), "self");
  assert.equal(legCat("pedestrian"), "self");
});

test("MOTIS itinerary -> our shape (Milano -> Tirano, 18/11/2026)", () => {
  const it = { startTime: "2026-11-21T07:04:00Z", endTime: "2026-11-21T09:55:00Z", duration: 10260, legs: [
    { mode: "BIKE", distance: 3800, from: { name: "START", lat: 45.4642, lon: 9.19 }, to: { name: "Milano Centrale", lat: 45.4855, lon: 9.2042 }, startTime: "2026-11-21T07:04:00Z", endTime: "2026-11-21T07:18:00Z", legGeometry: { points: "_p~iF~ps|U", precision: 5 } },
    { mode: "WALK", distance: 40, from: { name: "a", lat: 1, lon: 1 }, to: { name: "b", lat: 1, lon: 1 }, startTime: "x", endTime: "y" },
    { mode: "REGIONAL_RAIL", routeShortName: "RE8", agencyName: "Trenord", from: { name: "Milano Centrale", lat: 45.4855, lon: 9.2042 }, to: { name: "Tirano", lat: 46.2158, lon: 10.1657 },
      startTime: "2026-11-21T07:20:00Z", endTime: "2026-11-21T09:53:00Z", legGeometry: { points: "_p~iF~ps|U_ulLnnqC", precision: 5 } }
  ] };
  const n = normMotis(it);
  assert.equal(n.min, 171);
  assert.equal(n.legs.length, 2, "a 40 m walk between platforms is dropped");
  assert.deepEqual({ ...n.legs[1], geom: n.legs[1].geom.length }, { mode: "REGIONAL_RAIL", cat: "regional", name: "RE8", agency: "Trenord",
    from: { name: "Milano Centrale", lat: 45.4855, lon: 9.2042 }, to: { name: "Tirano", lat: 46.2158, lon: 10.1657 }, dep: "2026-11-21T07:20:00Z", arr: "2026-11-21T09:53:00Z", geom: 2 });
  assert.equal(n.transfers, 0);
});

test("HERE route -> the same shape", () => {
  const rt = { sections: [
    { type: "pedestrian", departure: { time: "2026-11-21T08:05:00+01:00", place: { name: "", location: { lat: 45.48, lng: 9.2 } } }, arrival: { time: "2026-11-21T08:15:00+01:00", place: { name: "Milano Centrale", location: { lat: 45.4855, lng: 9.2042 } } } },
    { type: "transit", transport: { mode: "regionalTrain", name: "RE8", shortName: "RE8" }, agency: { name: "Trenord" }, polyline: "BFoz5xJ67i1B1B7PzIhaxL7Y",
      departure: { time: "2026-11-21T08:20:00+01:00", place: { name: "Milano Centrale", location: { lat: 45.4855, lng: 9.2042 } } },
      arrival: { time: "2026-11-21T10:53:00+01:00", place: { name: "Tirano", location: { lat: 46.2158, lng: 10.1657 } } } }
  ] };
  const n = normHere(rt);
  assert.equal(n.min, 168);
  assert.equal(n.transfers, 0);
  assert.equal(n.legs[1].cat, "regional");
  assert.equal(n.legs[1].agency, "Trenord");
  assert.equal(n.legs[1].geom.length, 4);
  assert.equal(n.legs[0].cat, "self");
});

test("rail stations: buses out, one per name (the most important), within the radius", () => {
  const st = railStations([
    { name: "Tirano", lat: 46.2158, lon: 10.1657, importance: 1e-3, modes: ["REGIONAL_RAIL"] },
    { name: "Tirano", lat: 46.2157, lon: 10.1667, importance: 2e-3, modes: ["REGIONAL_RAIL"] },
    { name: "Bormio, Terme", lat: 46.4696, lon: 10.3688, importance: 3e-7, modes: ["BUS"] },
    { name: "Edolo", lat: 46.177, lon: 10.3295, importance: 1e-4, modes: ["REGIONAL_RAIL"] },
    { name: "Milano Centrale", lat: 45.4855, lon: 9.2042, importance: 1e-2, modes: ["REGIONAL_RAIL", "HIGHSPEED_RAIL"] }
  ], 46.4669, 10.3705, 45);
  assert.deepEqual(st.map((s) => s.name), ["Tirano", "Edolo"], "nearest first");
  assert.equal(st[0].imp, 2e-3);
});

test("cache keys: ~500 m and a quarter of an hour share one upstream call; bad requests are refused", async () => {
  const q = (s) => new URLSearchParams(s);
  assert.equal(planKey("https://x", q("from=45.4642,9.19&to=46.2158,10.1657&time=2026-11-21T07:04:00Z")), planKey("https://x", q("from=45.4651,9.1911&to=46.2161,10.1659&time=2026-11-21T07:12:00Z")));
  assert.notEqual(planKey("https://x", q("from=45.4642,9.19&to=46.2158,10.1657&time=2026-11-21T07:04:00Z")), planKey("https://x", q("from=45.4642,9.19&to=46.2158,10.1657&time=2026-11-21T07:20:00Z")));
  assert.notEqual(planKey("https://x", q("from=45.4642,9.19&to=46.2158,10.1657&time=2026-11-21T07:04:00Z")), planKey("https://x", q("from=45.4642,9.19&to=46.2158,10.1657&time=2026-11-21T07:04:00Z&post=bike")));
  assert.equal(validPlan(q("from=45.46,9.19&to=46.21,10.16&time=2026-11-21T07:00:00Z")), true);
  assert.equal(validPlan(q("from=x&to=46.21,10.16&time=2026-11-21")), false);
  const r = await handleTransit(new Request("https://locaride.app/api/transit/plan?from=1&to=2"), {}, null);
  assert.equal(r.status, 400);
});

test("Transitous down -> HERE (only with the key); nothing found -> an empty answer, never an error page", async () => {
  const real = globalThis.fetch, calls = [];
  globalThis.fetch = async (u) => {
    calls.push(String(u));
    if (String(u).includes("transitous")) return new Response("busy", { status: 503 });
    return new Response(JSON.stringify({ routes: [{ sections: [{ type: "transit", transport: { mode: "regionalTrain", shortName: "RE8" }, agency: { name: "Trenord" },
      departure: { time: "2026-11-21T08:20:00+01:00", place: { name: "Milano Centrale", location: { lat: 45.4855, lng: 9.2042 } } },
      arrival: { time: "2026-11-21T10:53:00+01:00", place: { name: "Tirano", location: { lat: 46.2158, lng: 10.1657 } } } }] }] }), { status: 200 });
  };
  try {
    const url = "https://locaride.app/api/transit/plan?from=45.4642,9.19&to=46.2158,10.1657&time=2026-11-21T07:00:00Z&n=3";
    const a = await (await handleTransit(new Request(url), { HERE_API_KEY: "k" }, null)).json();
    assert.equal(a.source, "here");
    assert.equal(a.itineraries[0].legs[0].name, "RE8");
    assert.ok(calls.some((c) => c.startsWith("https://transit.router.hereapi.com/v8/routes?") && c.includes("modes=regionalTrain")));
    const b = await (await handleTransit(new Request(url), {}, null)).json();
    assert.deepEqual(b, { source: null, itineraries: [] }, "no HERE key: Transitous only");
  } finally { globalThis.fetch = real; }
});

test("too many stops in the box (422, Klausen): asked again in quarters, one list out", async () => {
  const real = globalThis.fetch, boxes = [];
  globalThis.fetch = async (u) => {
    const q = new URL(String(u)).searchParams, [s, w] = q.get("min").split(",").map(Number), [n, e] = q.get("max").split(",").map(Number); boxes.push([s, w, n, e]);
    if (n - s > 0.8) return new Response('{"error":"too many stops"}', { status: 422 });
    const st = [{ name: "Linthal", lat: 46.92, lon: 8.99, modes: ["REGIONAL_RAIL"], importance: 1e-3 }, { name: "Schwyz", lat: 47.03, lon: 8.63, modes: ["REGIONAL_RAIL"], importance: 1e-3 }];
    return new Response(JSON.stringify(st.filter((x) => x.lat >= s && x.lat < n && x.lon >= w && x.lon < e)), { status: 200 });
  };
  try {
    const j = await (await handleTransit(new Request("https://locaride.app/api/transit/stops?lat=46.8684&lon=8.8553&km=60"), {}, null)).json();
    assert.deepEqual(j.stations.map((s) => s.name).sort(), ["Linthal", "Schwyz"]);
    assert.equal(boxes.length, 5);
    globalThis.fetch = async () => { boxes.push(0); return new Response("{}", { status: 422 }); }; boxes.length = 0;
    const none = await (await handleTransit(new Request("https://locaride.app/api/transit/stops?lat=46&lon=8&km=60"), {}, null)).json();
    assert.deepEqual(none, { source: null, stations: [] }); assert.ok(boxes.length <= 21, "it stops after two rounds");
  } finally { globalThis.fetch = real; }
});

test("an hour by bike to the station, and home from it (Bergamo -> Ponte San Pietro, 33 min)", async () => {
  const was = globalThis.fetch, asked = [];
  globalThis.fetch = async (u) => { asked.push(new URL(u).searchParams); return new Response(JSON.stringify({ itineraries: [] })); };
  try {
    const u = "https://locaride.app/api/transit/plan?from=45.69,9.67&to=46.2158,10.1657&time=2027-01-02T07:00:00Z&n=3";
    await handleTransit(new Request(u), {}, null); await handleTransit(new Request(u + "&post=bike"), {}, null);
  } finally { globalThis.fetch = was; }
  assert.deepEqual(asked.map((p) => [p.get("maxPreTransitTime"), p.get("maxPostTransitTime")]), [["3600", "900"], ["3600", "3600"]]);
});

test("the page \"Bici + treno\": buses on request, the stops on the way, and the day the timetables end", async () => {
  const real = globalThis.fetch, seen = [];
  const leg = { mode: "REGIONAL_RAIL", routeShortName: "RE8", agencyName: "Trenord", startTime: "2027-01-02T08:15:00Z", endTime: "2027-01-02T10:52:00Z", from: { name: "A", lat: 45.7, lon: 9.6 }, to: { name: "Tirano", lat: 46.2, lon: 10.17 },
    intermediateStops: [{ name: "Morbegno", lat: 46.137, lon: 9.57, arrival: "2027-01-02T09:55:00Z" }, { name: "no time", lat: 46, lon: 9 }] };
  try {
    globalThis.fetch = async (u) => { seen.push(String(u)); return new Response(JSON.stringify({ itineraries: [{ startTime: leg.startTime, endTime: leg.endTime, duration: 9420, legs: [leg] }] })); };
    const ask = async (x) => (await handleTransit(new Request("https://locaride.app/api/transit/plan?from=45.7,9.6&to=46.2,10.17&time=2027-01-02T08:00:00Z" + x), {}, null)).json();
    const j = await ask("&bus=1");
    assert.match(decodeURIComponent(seen[0]), /transitModes=[^&]*,BUS,FERRY/);
    assert.deepEqual(j.itineraries[0].legs[0].stops, [{ name: "Morbegno", lat: 46.137, lon: 9.57, arr: "2027-01-02T09:55:00Z" }]);
    await ask(""); assert.doesNotMatch(decodeURIComponent(seen[1]), /BUS/);
    globalThis.fetch = async () => new Response(JSON.stringify({ error: "query time 2027-06-12 is outside of loaded timetable window [2026-11-30 00:00, 2027-03-21 00:00[" }), { status: 400 });
    assert.deepEqual(await ask(""), { source: null, itineraries: [], until: "2027-03-21" });
    globalThis.fetch = async () => new Response("busy", { status: 503 });
    const r = await handleTransit(new Request("https://locaride.app/api/transit/plan?from=45.7,9.6&to=46.2,10.17&time=2027-01-02T08:00:00Z"), {}, null);
    assert.equal(r.headers.get("X-Down"), "1", "no answer is not \"no trains\""); assert.equal(r.headers.get("Cache-Control"), "no-store");
  } finally { globalThis.fetch = real; }
  assert.notEqual(planKey("x", new URLSearchParams("from=1,2&to=3,4&time=2027-01-02T08:00:00Z&bus=1")), planKey("x", new URLSearchParams("from=1,2&to=3,4&time=2027-01-02T08:00:00Z")));
});

/* Rick 31/12/2026: Trenitalia had Reggio Emilia -> Merano at 11:45 with the Railjet, we said 14:15: only regional trains were asked for */
test("Intercity and Railjet come in, Frecce and Italo do not; asked only when wanted", async () => {
  const T = (h) => `2027-01-04T${h}:00Z`, BO = { name: "Bologna Centrale", lat: 44.506, lon: 11.343 }, BZ = { name: "Bolzano", lat: 46.4966, lon: 11.3583 }, MU = { name: "München Hbf", lat: 48.14, lon: 11.558 };
  const it = (mode, agencyName, routeShortName, d, a, from = BO, to = BZ) => ({ startTime: T(d), endTime: T(a), duration: 60, legs: [{ mode, agencyName, routeShortName, startTime: T(d), endTime: T(a), from, to }] });
  const rv = it("REGIONAL_RAIL", "TRENITALIA", "RV 3466", "07:09", "13:20"), rj = it("HIGHSPEED_RAIL", "DB Fernverkehr AG", "ICE 88", "06:45", "10:50"), ic = it("LONG_DISTANCE", "TRENITALIA", "IC 603", "07:00", "12:00");
  const fr = it("HIGHSPEED_RAIL", "TRENITALIA", "FR 8502", "08:16", "11:50"), ntv = it("HIGHSPEED_RAIL", "Italo", "NTV", "08:46", "12:50");
  const real = globalThis.fetch, asked = []; let broken = false;
  globalThis.fetch = async (u) => {
    asked.push(u); const m = new URL(u).searchParams.get("transitModes"), high = /HIGHSPEED/.test(m), long = /LONG/.test(m);
    if (long && broken) return new Response("busy", { status: 503 });
    return new Response(JSON.stringify({ itineraries: high ? [rj, fr, ntv] : long ? [rv, ic] : [rv] }));
  };
  const ask = async (to, x = "&wide=1", from = "44.5058,11.343") => (await handleTransit(new Request(`https://locaride.app/api/transit/plan?from=${from}&to=${to}&time=2027-01-04T06:00:00Z&n=3${x}`), {}, null)).json();
  const names = (j) => j.itineraries.map((x) => x.legs[0].name);
  try {
    assert.deepEqual(names(await ask("46.6733,11.1503", "")), ["RV 3466"]); assert.equal(asked.length, 1, "without wide=1 one question, as before");
    assert.deepEqual(names(await ask("46.6733,11.1503")), ["EC/RJ 88", "IC 603"], "on the boards in Italy the 88 is an EC or a RJ, not an ICE");
    asked.length = 0; assert.deepEqual(names(await ask("43.6076,13.4977")), ["IC 603"]); assert.equal(asked.length, 1, "Bologna -> Ancona: high-speed trains there are Frecce and Italo, not asked");
    asked.length = 0; assert.deepEqual(names(await ask("44.6,11.4")), []); assert.equal(asked.length, 0, "under 50 km nothing is asked");
    broken = true; const j = await ask("46.6733,11.1503"); assert.deepEqual(j, { source: null, itineraries: [] });
  } finally { globalThis.fetch = real; }
  assert.equal(normMotis(it("HIGHSPEED_RAIL", "DB Fernverkehr AG", "ICE 88", "06:45", "10:50", MU, MU)).legs[0].name, "ICE 88", "in Germany it stays");
  const many = Array.from({ length: 9 }, (_, i) => normMotis(it("LONG_DISTANCE", "TRENITALIA", "IC " + i, "07:0" + i, "12:0" + i)));
  assert.equal(longOnes([many, many]).length, 5);
  assert.notEqual(planKey("x", new URLSearchParams("from=1,2&to=3,4&time=2027-01-02T08:00:00Z&wide=1")), planKey("x", new URLSearchParams("from=1,2&to=3,4&time=2027-01-02T08:00:00Z")));
});
