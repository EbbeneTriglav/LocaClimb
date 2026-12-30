// v2 "Strade trafficate": the main-road overlay (v2/lib/maps.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { TRAFFIC_CLASSES, TRAFFIC_SOURCE, trafficLayers, roadSigns, cycleLayers, CYCLE_COLOR } from "../v2/lib/maps.mjs";

test("overlay: OpenMapTiles transportation, only the main classes, no tunnels, one colour per class", () => {
  for (const dark of [true, false]) {
  const [edge, l, ref] = trafficLayers(dark);
  assert.deepEqual([edge.id, l.id, ref.id], ["traffic-case", "traffic", "traffic-ref"]);
  assert.deepEqual(edge.filter[1][2][1], ["trunk", "primary"], "the white edge is for the main roads only");
  assert.equal(l.source, "traffic"); assert.equal(l["source-layer"], "transportation");
  assert.match(TRAFFIC_SOURCE.url, /^https:\/\/tiles\.openfreemap\.org\//);
  assert.deepEqual(l.filter[1][2][1], ["motorway", "trunk", "primary", "secondary"]);
  assert.deepEqual(l.filter[2], ["!=", ["get", "brunnel"], "tunnel"]);
  const m = l.paint["line-color"];
  for (const c of TRAFFIC_CLASSES) assert.equal(m[m.indexOf(c.k) + 1], dark ? c.c : c.light);
  }
  assert.ok(!TRAFFIC_CLASSES.some((c) => c.k === "tertiary" || c.k === "minor"), "minor roads are where we want riders: never highlighted");
  // never a gradient colour: roads must not read as climbs
  const GRADE = ["#5B8DEF", "#F2C14E", "#F28C38", "#E5484D", "#C04BD6"];
  for (const c of TRAFFIC_CLASSES) assert.ok(!GRADE.includes(c.c.toUpperCase()) && !GRADE.includes(c.light.toUpperCase()), c.k + " uses a gradient colour");
  assert.ok(!GRADE.includes(CYCLE_COLOR));
});
test("the numbers have their sign; cycleways: full line for bikes only, dashes when shared or unpaved", () => {
  const signs = roadSigns(true).map((s) => s.id), img = trafficLayers()[2].layout["icon-image"];
  for (const s of img.slice(2).filter((x) => /^sign-/.test(x))) assert.ok(signs.includes(s), s);
  const by = Object.fromEntries(cycleLayers().map((l) => [l.id, l]));
  assert.equal(by["cyc-line"].paint["line-color"], CYCLE_COLOR); assert.ok(!by["cyc-line"].paint["line-dasharray"]);
  assert.ok(by["cyc-shared"].paint["line-dasharray"]);
  assert.deepEqual(by["cyc-line"].filter[2], ["!", by["cyc-shared"].filter[2]], "one or the other, never both");
});
