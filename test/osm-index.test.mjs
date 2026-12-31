/* data/osm_index.json (scripts/build_osm_index.mjs): one file for every climb of the world, so each field is paid 100,000 times */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const file = new URL("../data/osm_index.json", import.meta.url), text = readFileSync(file, "utf8"), index = JSON.parse(text);

test("the index carries only what a marker needs (31/12/2026: date and version were a third of 22 MB)", () => {
  const known = new Set(["id", "name", "lat", "lon", "elevation", "difficulty", "cat", "surfaceLabel", "tk", "q", "snapped", "hasV", "algo", "f"]);
  for (const p of index) for (const k of Object.keys(p)) assert.ok(known.has(k), `${p.id}: "${k}" is not read by the app from the index`);
  for (const p of index) { assert.ok(!p.algo || p.algo === "far-v1", p.id); assert.ok(!(p.snapped && p.hasV), p.id); }
});

test("room to grow: a climb weighs less than 180 bytes", () => {
  assert.ok(text.length / index.length < 180, `${Math.round(text.length / index.length)} bytes each, ${index.length} climbs`);
});
