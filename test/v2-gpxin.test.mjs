// A GPX file opened as a ride (v2/lib/gpxin.mjs)
import { test } from "node:test";
import assert from "node:assert/strict";
import { gpxRides, hasHeights, withHeights, sportIn, MAX_PTS } from "../v2/lib/gpxin.mjs";
import { SPORTS } from "../v2/lib/sports.mjs";
import { rideDoc, decodeTrack, encodeTrack } from "../v2/lib/route.mjs";

const line = (n, lat, ele = true) => Array.from({ length: n }, (_, i) => `<trkpt lat="${(lat + i * 0.001).toFixed(5)}" lon="10.5">${ele ? `<ele>${200 + i * 5}</ele>` : ""}</trkpt>`).join("");
const trk = (name, pts) => `<trk>${name ? `<name>${name}</name>` : ""}<trkseg>${pts}</trkseg></trk>`;
const gpx = (body, meta = "") => `<?xml version="1.0"?><gpx>${meta ? `<metadata><name>${meta}</name></metadata>` : ""}${body}</gpx>`;

test("one track: its name, its points, its length", () => {
  const [r, more] = gpxRides(gpx(trk("Giro &amp; <![CDATA[salita]]>", line(101, 45))), "x.gpx");
  assert.equal(more, undefined); assert.equal(r.name, "Giro & salita"); assert.equal(r.track.length, 101);
  assert.deepEqual(r.track[0], [45, 10.5, 200]); assert.ok(Math.abs(r.km - 11.1) < 0.1, String(r.km));
});
test("the name: track, else file's own, else file name; the name of a waypoint is not the ride's", () => {
  assert.equal(gpxRides(gpx(trk("", line(9, 45)), "Domenica"))[0].name, "Domenica");
  assert.equal(gpxRides(gpx(`<wpt lat="45" lon="10"><name>Bar</name></wpt>` + trk("", line(9, 45))), "giro_del_lago.gpx")[0].name, "giro del lago");
});
test("pieces that follow one another are one ride, tracks elsewhere are separate rides", () => {
  const one = gpxRides(gpx(trk("a", line(50, 45)) + trk("b", line(50, 45.05)), "Tutto"));
  assert.equal(one.length, 1); assert.equal(one[0].name, "Tutto"); assert.equal(one[0].track.length, 100);
  const two = gpxRides(gpx(trk("Giorno 1", line(50, 45)) + trk("Giorno 2", line(50, 46))));
  assert.deepEqual(two.map((r) => r.name), ["Giorno 1", "Giorno 2"]);
});
test("a route without a track opens too; not a GPX, nothing", () => {
  assert.equal(gpxRides(gpx(`<rte><name>R</name>${line(9, 45).replace(/trkpt/g, "rtept")}</rte>`))[0].track.length, 9);
  for (const bad of ["", "ciao", "<gpx></gpx>", gpx(trk("x", line(1, 45))), gpx(trk("x", `<trkpt lat="45" lon="10"/>`.repeat(5)))]) assert.deepEqual(gpxRides(bad), []);
});
test("a very long recording is thinned, ends and length kept", () => {
  const src = Array.from({ length: 30000 }, (_, i) => `<trkpt lat="${(40 + i * 0.0001).toFixed(5)}" lon="10.5"/>`).join("");
  const [r] = gpxRides(gpx(trk("x", src))); assert.equal(r.track.length, MAX_PTS); assert.ok(Math.abs(r.track[MAX_PTS - 1][0] - 42.9999) < 1e-6); assert.ok(Math.abs(r.km - 333.6) < 1, String(r.km));
});
test("heights: the file's when it has them, otherwise the terrain's along the same line", () => {
  assert.equal(hasHeights(gpxRides(gpx(trk("x", line(9, 45))))[0].track), true);
  const t = gpxRides(gpx(trk("x", line(11, 45, false))))[0].track; assert.equal(hasHeights(t), false);
  assert.equal(hasHeights(t.map((q) => [q[0], q[1], 0])), false, "all zeros is a file without heights");
  const h = withHeights(t, [[45, 10.5, 100], [45.01, 10.5, 200]]);
  assert.deepEqual([h[0][2], h[5][2], h[10][2]], [100, 150, 200]); assert.equal(h[5][0], t[5][0]);
});
test("a saved ride remembers that it came from a file", () => {
  const t = decodeTrack(encodeTrack(gpxRides(gpx(trk("x", line(9, 45))))[0].track));
  const doc = (g) => rideDoc("x", [{ lat: 45, lon: 10.5 }, { lat: 45.008, lon: 10.5 }], t, 1, 40, 1, [], g);
  assert.equal(doc("gravel").gpx, true); assert.equal(doc("gravel").sport, "gravel"); assert.equal("gpx" in doc(""), false); assert.equal("sport" in doc(""), false);
});
test("the activity written in the file: Garmin's words, Strava's numbers, nothing when it is not said", () => {
  const of = (t) => sportIn(gpx(`<trk><name>x</name>${t == null ? "" : `<type>${t}</type>`}<trkseg>${line(3, 45)}</trkseg></trk>`));
  for (const [t, k] of [["cycling", "bici"], ["road_biking", "bici"], ["Ride", "bici"], ["1", "bici"], ["gravel_cycling", "gravel"], ["Mountain Biking", "gravel"], ["hiking", "escursione"], ["walking", "cammino"], ["trail_running", "corsa"], ["9", "corsa"], ["kayaking", ""], [null, ""]]) assert.equal(of(t), k, String(t));
  assert.ok(SPORTS.some((s) => s.k === of("hiking")));
});
