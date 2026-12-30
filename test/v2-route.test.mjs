import { test } from "node:test";
import assert from "node:assert/strict";
import { brouterUrl, parseBrouter, surfCat, ascent, asSide, etaMinutes, climbsOnRoute, routeFeatures, surfaceFeatures, surfaceShares, encodeStops, decodeStops, routeGpx, highestIdx, trackKm, rideColor, rideProfile, rideColors, rideFeatures, riskyDescents, riskyFeatures, cumKm, islandStop, osrmSnaps, nextSnap, rideIsOld } from "../v2/lib/route.mjs";

// a 10 km northward line: 5 km flat at 500 m, then 5 km climbing to 1000 m (10%)
const D = 10 / 111.195; // degrees of latitude for 10 km
const track = Array.from({ length: 101 }, (_, i) => [45 + D * i / 100, 10, i <= 50 ? 500 : 500 + (i - 50) * 10]);

test("brouterUrl: lon,lat pairs joined by | with the profile", () => {
  const u = brouterUrl([{ lat: 46.5, lon: 10.45 }, { lat: 46.53, lon: 10.4512345 }], "fastbike");
  assert.match(u, /lonlats=10\.45000,46\.50000\|10\.45123,46\.53000&profile=fastbike/);
});

test("parseBrouter: track lat/lon swapped, BRouter totals, surfaces from messages", () => {
  const j = { features: [{ geometry: { coordinates: [[10, 45, 500.4], [10, 45.01, 520], [10, 45.02, 560]] },
    properties: { "track-length": "2224", "filtered ascend": "58", messages: [["Longitude", "Distance", "WayTags"], ["", "1500", "highway=secondary surface=asphalt"], ["", "724", "highway=track"]] } }] };
  const r = parseBrouter(j);
  assert.deepEqual(r.track[0], [45, 10, 500]);
  assert.equal(r.km, 2.224);
  assert.equal(r.gain, 58);
  assert.deepEqual(r.surf, { asfalto: 1500, sterrato: 724 });
  assert.deepEqual(r.segs[1], { from: 1500, to: 2224, cat: "sterrato" });
  assert.equal(parseBrouter({ features: [] }), null);
});

test("surfCat: tags to the classic app's classes", () => {
  assert.equal(surfCat("highway=tertiary"), "asfalto");
  assert.equal(surfCat("highway=unclassified surface=gravel"), "sterrato");
  assert.equal(surfCat("highway=path"), "naturale");
  assert.equal(surfCat("highway=residential surface=sett"), "altro");
});

test("ascent ignores DEM noise under 3 m", () => {
  assert.equal(ascent([[0, 0, 100], [0, 0, 102], [0, 0, 100], [0, 0, 102], [0, 0, 150]]), 50);
  assert.equal(ascent(track), 500);
});

test("asSide: even samples over the true length, heights interpolated", () => {
  const s = asSide(track, 11);
  assert.equal(s.elevSource, "route");
  assert.equal(s.elevationProfile.length, 11);
  assert.ok(Math.abs(s.distance_km - 10) < 0.01);
  assert.equal(s.elevationProfile[0], 500);
  assert.equal(s.elevationProfile[5], 500);
  assert.equal(s.elevationProfile[10], 1000);
  assert.ok(Math.abs(s.elevationProfile[8] - 800) <= 1);
  assert.equal(asSide([[45, 10, 1]], 10), null);
});

test("etaMinutes: the climb is slower than the flat, total grows with distance", () => {
  const s = asSide(track, 101), e = etaMinutes(s, 3);
  const flat = e[50] - e[0], up = e[100] - e[50];
  assert.ok(flat > 10 && flat < 16, "5 km flat at ~24 km/h: " + flat);
  assert.ok(up > 2 * flat, "5 km at 10% much slower: " + up);
  assert.ok(etaMinutes(s, 4)[100] < e[100]);
});

test("climbsOnRoute: summits near the track, in riding order, others ignored", () => {
  const cl = [{ id: "b", lat: 45 + D * 0.9, lon: 10.001 }, { id: "a", lat: 45 + D * 0.2, lon: 10 }, { id: "far", lat: 45 + D * 0.5, lon: 10.05 }];
  const r = climbsOnRoute(track, cl, 0.25);
  assert.deepEqual(r.map((x) => x.c.id), ["a", "b"]);
  assert.ok(Math.abs(r[0].km - 2) < 0.01);
  assert.equal(r[1].m, 79);
});

test("routeFeatures: gradient colors in runs, surfaceFeatures only off tarmac", () => {
  const f = routeFeatures(asSide(track, 21));
  assert.equal(f.length, 2);
  assert.notEqual(f[0].properties.c, f[1].properties.c);
  const sf = surfaceFeatures(track, [{ from: 0, to: 5000, cat: "asfalto" }, { from: 5000, to: 10000, cat: "sterrato" }]);
  assert.equal(sf.length, 1);
  assert.equal(sf[0].properties.cat, "sterrato");
  assert.deepEqual(surfaceShares({ asfalto: 750, sterrato: 250 }), [{ k: "asfalto", pct: 75 }, { k: "sterrato", pct: 25 }]);
});

test("stops round-trip through the share link; junk is dropped", () => {
  const st = [{ lat: 46.52842, lon: 10.45321, id: "stelvio" }, { lat: 46.5, lon: 10.4 }];
  assert.deepEqual(decodeStops(encodeStops(st)), [{ lat: 46.52842, lon: 10.45321, id: "stelvio" }, { lat: 46.5, lon: 10.4, id: null }]);
  assert.deepEqual(decodeStops("abc;91,10;45,10"), [{ lat: 45, lon: 10, id: null }]);
});

test("routeGpx: waypoints before the track, names escaped", () => {
  const g = routeGpx("Giro <test>", [[45, 10, 500.4], [45.1, 10, null]], [{ lat: 45.05, lon: 10, name: "Acqua & bar", sym: "Drinking Water" }]);
  assert.ok(g.indexOf("<wpt") < g.indexOf("<trk>"));
  assert.match(g, /Giro &lt;test&gt;/);
  assert.match(g, /Acqua &amp; bar/);
  assert.match(g, /<ele>500<\/ele>/);
  assert.equal((g.match(/<trkpt/g) || []).length, 2);
});

test("highestIdx and trackKm", () => {
  assert.equal(highestIdx([1, 5, 3, 5]), 1);
  assert.ok(Math.abs(trackKm(track) - 10) < 0.01);
});

import { encodeTrack, decodeTrack, fitTrack, rideDoc } from "../v2/lib/route.mjs";
test("saved rides: same track encoding as the classic app (js/myrides.js)", () => {
  const t = [[46.123456, 10.987654, 1234.4], [46.2, 10.9, null]];
  assert.equal(encodeTrack(t), "46.12346,10.98765,1234;46.20000,10.90000,");
  assert.deepEqual(decodeTrack(encodeTrack(t)), [[46.12346, 10.98765, 1234], [46.2, 10.9, null]]);
  assert.deepEqual(decodeTrack(""), []);
});
test("saved rides: resampled keeping both ends; the document has the classic fields", () => {
  const long = Array.from({ length: 7001 }, (_, i) => [45 + i * 1e-4, 10, 500]);
  const f = fitTrack(long, 6000);
  assert.equal(f.length, 6000); assert.deepEqual(f[0], long[0]); assert.deepEqual(f[5999], long[7000]);
  const d = rideDoc("  ", [{ lat: 46.5, lon: 10.4, id: "stelvio", name: "Passo dello Stelvio" }, { lat: 46.4, lon: 10.3 }], long, 70.04, 1939.6, 123);
  assert.equal(d.name, "Il mio giro"); assert.equal(d.pts, 6000); assert.equal(d.distKm, 70.04); assert.equal(d.ascent, 1940); assert.equal(d.savedAt, 123);
  assert.deepEqual(d.stops.map((s) => s.type), ["pass", "point"]);
});

// a descent at `grade` %: hairpin legs of 150 m (switchbacks) or one straight line, `km` long
function descent(grade, km, twisty) {
  const pts = [], leg = 0.15, dLon = leg / (111.32 * Math.cos(46 * Math.PI / 180)), dLat = 0.02 / 111.195;
  if (twisty) { for (let l = 0; l * leg < km; l++) for (let k = 0; k <= 6; k++) pts.push([46 + l * dLat, 10 + (l % 2 ? (6 - k) : k) / 6 * dLon]); }
  else for (let i = 0; i * 0.025 <= km; i++) pts.push([46 + i * 0.025 / 111.195, 10]);
  const c = cumKm(pts);
  return pts.map((q, i) => [q[0], q[1], Math.round(2000 + c[i] * 10 * grade)]);
}

test("rideColor: climb scale from 4%, white flat, three blues down", () => {
  assert.equal(rideColor(2), "#FFFFFF"); assert.equal(rideColor(-3.9), "#FFFFFF");
  assert.equal(rideColor(5), "#F2C14E"); assert.equal(rideColor(14), "#C04BD6");
  assert.equal(rideColor(-5), "#8FD3FF"); assert.equal(rideColor(-8), "#2F7CF6"); assert.equal(rideColor(-12), "#1B2A8A");
});

test("rideProfile: 25 m samples, so a 300 m wall keeps its colour on a long ride", () => {
  // 150 km flat with a 300 m wall at 12% in the middle (300 samples = one every 500 m)
  const D1 = 1 / 111.195, pts = [];
  for (let i = 0; i <= 6000; i++) { const km = i * 0.025, e = km < 75 ? 100 : km < 75.3 ? 100 + (km - 75) * 120 : 136; pts.push([45 + km * D1, 10, e]); }
  const rp = rideProfile(pts);
  assert.ok(Math.abs(rp.step - 0.025) < 0.001);
  const c = rideColors(rp);
  assert.ok(c.includes("#E5484D"), "the wall is still red");
  assert.equal(routeFeatures(asSide(pts)).some((f) => f.properties.c === "#E5484D"), false, "300 samples lose it (why the map line changed)");
  assert.ok(rideFeatures(rp).every((f) => f.geometry.coordinates.length >= 2));
});

test("rideColors: a short gentle blip takes the colour before it, steep runs stay", () => {
  const rp = { step: 0.025, g: [1, 1, 1, 5, 1, 1, 1, 12, 1, 1] };
  assert.deepEqual(rideColors(rp), ["#FFFFFF", "#FFFFFF", "#FFFFFF", "#FFFFFF", "#FFFFFF", "#FFFFFF", "#FFFFFF", "#E5484D", "#FFFFFF", "#FFFFFF"]);
  assert.deepEqual(rideColors({ step: 0.025, g: [12, 12, 12, 1, 12, 12] }).slice(2, 5), ["#E5484D", "#FFFFFF", "#E5484D"], "between two walls a flat bit stays flat");
});

test("riskyDescents: only steep AND twisty descents, one warning per descent, after the right stop", () => {
  const twisty = rideProfile(descent(-11, 3, true));
  const r = riskyDescents(twisty, [{ lat: 46, lon: 10 }]);
  assert.equal(r.length, 1);
  assert.ok(r[0].avg <= -9 && r[0].km >= 2, JSON.stringify(r[0]));
  assert.equal(r[0].after, 0);
  assert.equal(riskyFeatures(twisty, r).length, 1);
  assert.deepEqual(riskyDescents(rideProfile(descent(-11, 3, false))), [], "straight: steep but not twisty");
  assert.deepEqual(riskyDescents(rideProfile(descent(-6, 3, true))), [], "twisty but not steep");
  assert.deepEqual(riskyDescents(null), []);
});

import { patchProfile, profileSrcUrl, tunnelSummary, tunnelFeatures, PROFILES } from "../v2/lib/route.mjs";
test("tunnels and cycle lanes from the way tags (Giro, 11/11/2026)", () => {
  const H = ["Longitude", "Latitude", "Elevation", "Distance", "WayTags"];
  const j = { features: [{ geometry: { coordinates: [[10, 46, 1000], [10.01, 46, 1010], [10.02, 46, 1020], [10.03, 46, 1030]] }, properties: { "track-length": "2300", "filtered ascend": "30", messages: [H,
    ["", "", "", "500", "highway=secondary surface=asphalt"],
    ["", "", "", "120", "highway=secondary surface=asphalt tunnel=yes"],
    ["", "", "", "20", "highway=secondary surface=asphalt"],
    ["", "", "", "60", "highway=secondary surface=asphalt tunnel=yes"],
    ["", "", "", "800", "highway=cycleway surface=asphalt"],
    ["", "", "", "300", "highway=tertiary cycleway:right=lane"],
    ["", "", "", "500", "highway=tertiary cycleway:both=shared_lane tunnelish=no"]] } }] };
  const r = parseBrouter(j);
  assert.deepEqual(r.tunnels, [{ from: 500, to: 700 }], "two tunnel ways 20 m apart are one tunnel");
  assert.equal(r.cycM, 1100, "cycleway + painted lane; a shared lane is not a cycle lane");
  const t = tunnelSummary(r.tunnels);
  assert.deepEqual(t, { n: 1, m: 200, long: { km: 0.5, m: 200 }, list: [{ km: 0.5, m: 200 }] });
  assert.equal(tunnelSummary([]), null);
  assert.equal(tunnelSummary([{ from: 0, to: 8 }]), null, "a few metres under a bridge are not a tunnel");
  assert.equal(tunnelFeatures([[46, 10], [46, 10.01]], []).length, 0);
  assert.deepEqual(parseBrouter({ features: [{ geometry: { coordinates: [[10, 46, 1], [10.01, 46, 2]] }, properties: {} }] }).tunnels, []);
});
test("BRouter profile with the tunnel rule: one line after the way context, once", () => {
  const brf = "---context:global\nassign x 1\n---context:way   # comment\nassign costfactor 1\n---context:node\n";
  const p = patchProfile(brf);
  assert.match(p, /---context:way {3}# comment\nassign lr_tunnel = if tunnel=yes then 1 else 0\nassign costfactor 1/);
  assert.equal(patchProfile(p), p, "idempotent");
  assert.equal(patchProfile("404: Not Found"), "404: Not Found", "not a profile: left alone, never uploaded");
  assert.match(profileSrcUrl("fastbike"), /\/v2\/brf\/fastbike\.brf$/, "our own copy: GitHub's changed under us and brouter.de refused it (30/12/2026)");
  assert.ok(PROFILES.some(([k]) => k === "safety"), "«Più ciclabili»");
});

import { roadSafetyProfile, ROAD_SAFETY_BASE, serverProfile } from "../v2/lib/route.mjs";
import { readFileSync as readBrf } from "node:fs";
test("«Più ciclabili» for a road bike: fastbike tuned, never the server trekking profile (Rick 18/11/2026, Valcava on a trail)", () => {
  // test/fixtures/brouter-fastbike.brf: BRouter misc/profiles2/fastbike.brf (MIT) as of 18/11/2026
  const base = readBrf(new URL("./fixtures/brouter-fastbike.brf", import.meta.url), "utf8");
  const p = roadSafetyProfile(base);
  assert.ok(p, "every rule found its line in the upstream profile");
  assert.match(p, /assign consider_traffic\s*=\s*1\s/);
  assert.match(p, /assign uphillcost\s*=\s*80\s/);
  assert.match(p, /assign uphillcutoff\s*=\s*10\s/);
  assert.match(p, /highway=cycleway\s+switch isunpaved 12 switch ispaved 1\.0 1\.15/);
  assert.match(p, /switch ispaved 2\.0 switch isunpaved 30\.0 12\.0/, "an untagged path costs 12x: a detour of many km before a trail");
  assert.ok(!/switch ispaved 2\.0 switch isunpaved 15\.0 5\.0/.test(p));
  for (const m of p.matchAll(/switch isunpaved \d+ switch ispaved ([0-9.]+) ([0-9.]+)/g)) assert.ok(+m[1] >= 1 && +m[2] >= 1, "BRouter costfactors stay >= 1");
  assert.equal(roadSafetyProfile(p), p, "idempotent");
  assert.match(patchProfile(p), /assign lr_tunnel/, "the tunnel rule goes on top");
  assert.equal(roadSafetyProfile(base.replace("1.3\n", "1.4\n").replace(/highway=cycleway\s+1\.3/, "highway=cycleway 9")), null, "upstream changed: no guessing, the Giro falls back to asphalt");
  assert.equal(ROAD_SAFETY_BASE, "fastbike");
  assert.equal(serverProfile("safety"), "fastbike", "fallback: never the server 'safety'");
  assert.equal(serverProfile("trekking"), "trekking");
});

// Garda, 28/11/2026: start and finish on the lakefront ("islands" of the bike graph), the whole Giro fell back to OSRM
test("islandStop: BRouter names the stop after the failing section, start islands stay unnamed", () => {
  assert.equal(islandStop("target island detected for section 10\n"), 11);
  assert.equal(islandStop("target island detected for section 0"), 1);
  assert.equal(islandStop("no track found at pass=0"), -1);
  assert.equal(islandStop(null), -1);
});

test("osrmSnaps: the road position OSRM found for every stop", () => {
  const s = osrmSnaps({ code: "Ok", waypoints: [{ location: [10.724312, 45.580001], distance: 50.4 }, { location: [10.72411, 45.54684], distance: 3 }, {}] });
  assert.deepEqual(s, [{ lat: 45.58, lon: 10.72431, d: 50 }, { lat: 45.54684, lon: 10.72411, d: 3 }, null]);
  assert.deepEqual(osrmSnaps(null), []);
});

test("nextSnap: the named stop first, then the farthest from a road, never a long jump", () => {
  const snaps = [{ d: 50 }, { d: 3 }, { d: 120 }, { d: 54 }].map((x) => ({ lat: 45, lon: 10, ...x }));
  assert.equal(nextSnap("target island detected for section 2", snaps), 3);
  assert.equal(nextSnap("no track found at pass=0", snaps), 2);
  assert.equal(nextSnap("no track found at pass=0", snaps, [2]), 3);
  assert.equal(nextSnap("no track found at pass=0", snaps, [2, 3]), 0);
  assert.equal(nextSnap("no track found at pass=0", snaps, [2, 0, 3]), -1);   // 3 m: already on a road
  assert.equal(nextSnap("target island detected for section 2", snaps, [3]), -1);
  const far = [{ lat: 45, lon: 10, d: 900 }, { lat: 45, lon: 10, d: 2 }];
  assert.equal(nextSnap("no track found at pass=0", far), -1);
  assert.equal(nextSnap("target island detected for section 0", [{ d: 1 }, { lat: 45, lon: 10, d: 8 }]), 1);
});

test("the ride on this device: as it was on the same day, a question from the day after", () => {
  const at = (...a) => new Date(...a).getTime();
  assert.equal(rideIsOld(at(2026, 11, 29, 8), at(2026, 11, 29, 23, 59)), false);
  assert.equal(rideIsOld(at(2026, 11, 29, 23, 59), at(2026, 11, 30, 0, 1)), true, "midnight, not 24 hours");
  assert.equal(rideIsOld(at(2026, 11, 29, 8), at(2027, 11, 29, 8)), true);
  assert.equal(rideIsOld(0), true, "saved before v105: no date");
});

import { legKey, joinLegs, parseBrouter as parseLeg } from "../v2/lib/route.mjs";
import { existsSync } from "node:fs";
test("our copies of the BRouter profiles: every bike profile is there, takes both rules, has no tag brouter.de refuses", () => {
  for (const f of ["fastbike", "trekking", "shortest"]) {
    const u = new URL("../v2/brf/" + f + ".brf", import.meta.url); assert.ok(existsSync(u), f);
    const t = readBrf(u, "utf8"); assert.ok(!/cycleway:both:oneway=/.test(t), f); assert.match(patchProfile(t), /assign lr_tunnel/); assert.match(t, /MIT License/);
  }
  assert.ok(roadSafetyProfile(readBrf(new URL("../v2/brf/fastbike.brf", import.meta.url), "utf8")), "«Più ciclabili» finds all its lines");
});
test("the ride in stretches: joined it is the same ride (30/12/2026)", () => {
  const H = ["Longitude", "Latitude", "Elevation", "Distance", "WayTags"], leg = (co, d, tags, gain, hints) => parseLeg({ features: [{ geometry: { coordinates: co }, properties: { "track-length": String(d), "filtered ascend": String(gain), voicehints: hints, messages: [H, ["", "", "", String(d), tags]] } }] });
  const a = leg([[10, 46, 100], [10.01, 46, 110], [10.02, 46, 120]], 1500, "highway=secondary surface=asphalt tunnel=yes", 20, [[1, 2, 0, 5, -90]]);
  const b = leg([[10.02, 46, 120], [10.03, 46, 115]], 800, "highway=track surface=gravel", 0, [[1, 5, 0, 5, 90]]);
  const c = leg([[10.03, 46, 115], [10.04, 46, 150]], 700, "highway=secondary surface=asphalt", 35, []);
  const r = joinLegs([a, b, c]);
  assert.equal(r.track.length, 5); assert.deepEqual(r.track[2], [46, 10.02, 120]);
  assert.equal(r.km, 3); assert.equal(r.gain, 55);
  assert.deepEqual(r.hints.map((h) => h[0]), [1, 3], "the turns keep their place on the whole line");
  assert.deepEqual(r.segs.map((x) => [x.from, x.to, x.cat]), [[0, 1500, "asfalto"], [1500, 2300, "sterrato"], [2300, 3000, "asfalto"]]);
  assert.deepEqual(r.surf, { asfalto: 2200, sterrato: 800 }); assert.deepEqual(r.tunnels, [{ from: 0, to: 1500 }]);
  assert.equal(joinLegs([a]), a); assert.equal(a.hints[0][0], 1, "the stretches are not changed");
  assert.notEqual(legKey({ lat: 46, lon: 10 }, { lat: 46, lon: 11 }, "x"), legKey({ lat: 46, lon: 11 }, { lat: 46, lon: 10 }, "x"));
});

test("a long stretch is cut along the line, about every 40 km; a short one is not", async () => {
  const { isLong, cutPoints } = await import("../v2/lib/route.mjs");
  assert.equal(isLong({ lat: 45.4864, lon: 9.2045 }, { lat: 46.5285, lon: 10.4534 }), true);
  assert.equal(isLong({ lat: 46.2158, lon: 10.1657 }, { lat: 46.5285, lon: 10.4534 }), false);
  const line = Array.from({ length: 201 }, (_, i) => [45 + i * 0.01, 9]);   // 222 km due north
  const c = cutPoints(line);
  assert.equal(c.length, 5);
  assert.ok(Math.abs(c[0].lat - 45.34) < 0.02 && c.every((p, i) => !i || p.lat > c[i - 1].lat), JSON.stringify(c));
  assert.deepEqual(cutPoints(line.slice(0, 40)), []); assert.deepEqual(cutPoints([]), []);
});
