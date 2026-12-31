/* famous climbs where no region is built (scripts/build_far_climbs.mjs, 29/12/2026) */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { kmTable } from "../v2/lib/climb.mjs";
import { mergeIndex } from "../v2/lib/data.mjs";
import { chain, cutLine, onCliff, sideOf, catOf, publishedId } from "../scripts/build_far_climbs.mjs";

const read = (f) => JSON.parse(readFileSync(new URL("../data/" + f, import.meta.url), "utf8"));

test("ways become one line whatever way they are drawn; a gap is an error, never a jump", () => {
  const a = [[0, 0], [0, 0.01]], b = [[0, 0.02], [0, 0.01]], c = [[0, 0.02], [0, 0.03]], want = [[0, 0], [0, 0.01], [0, 0.02], [0, 0.03]];
  assert.deepEqual(chain([a, b, c]), want);
  assert.deepEqual(chain([a.slice().reverse(), b, c]), want, "the first one drawn downhill");
  assert.throws(() => chain([a, c]), /does not touch/);
});

test("a side: length, gradients, exposure and category from the line and its heights", () => {
  const line = Array.from({ length: 31 }, (_, i) => [0, i * 0.0008993]), v = sideOf("Da Prova", line, line.map((_, i) => 100 + i * 8));   // 3 km east, 8%
  assert.deepEqual([v.distance_km, v.avgGradient, v.maxGradient, v.startElevation, v.endElevation, v.exposure], [3, 8, 8, 100, 340, "Ovest"]);
  assert.equal(v.elevationProfile.length, 30);
  assert.equal(catOf(v), "4");
});

test("every climb of far_climbs.json is in its region file; Willunga matches the race's own numbers", () => {
  const out = read("osm_passes_zz_far.json");
  assert.deepEqual(out.map((c) => c.id), read("far_climbs.json").map(publishedId));
  const v = out.find((c) => c.id === "x-willunga-hill").versanti[0];       // Tour Down Under 2027, stage 5: 3.0 km, 7.4%, 224 m, max 11%
  assert.ok(Math.abs(v.distance_km - 3) <= 0.1 && Math.abs(v.avgGradient - 7.4) <= 0.2 && Math.abs(v.endElevation - v.startElevation - 224) <= 5);
});

test("the famous walls: our numbers next to the races' own, one record each in the index (Rick 31/12/2026)", () => {
  const out = read("osm_passes_zz_far.json"), index = read("osm_index.json"), far = read("osm_regions.json").indexOf("osm_passes_zz_far.json");
  for (const [id, km, pct] of [["osm-5494813423", 1.1, 7.2], ["osm-280343288", 0.6, 11.6], ["x-paterberg", 0.36, 12.9], ["x-oude-kwaremont", 2.2, 4], ["x-mur-de-huy", 1.3, 9.6], ["x-bola-del-mundo", 11.4, 8.6],
    ["x-gt-cote-de-domancy", 2.5, 9.4], ["x-laguna-negra", 8.6, 5.8], ["x-gt-bardonecchia-jafferau", 7.2, 9], ["x-orcieres-merlette", 7.1, 6.7], ["x-molenberg", 0.46, 7], ["x-kanarieberg", 1, 7.7]]) {
    const v = out.find((c) => c.id === id).versanti[0];
    assert.ok(Math.abs(v.distance_km - km) <= 0.15 && Math.abs(v.avgGradient - pct) <= 1.5, `${id}: ${v.distance_km} km ${v.avgGradient}%, official ${km} km ${pct}%`);
    assert.deepEqual(index.filter((p) => p.id === id).map((p) => p.f), [far], id + ": only the hand-traced record");
  }
});

test("a way can be left in its middle, a roundabout is ridden from entrance to exit, a side can start inside a way", () => {
  const p = (i, j = 0) => [45 + i * 0.001, 9 + j * 0.001], long = [p(0), p(1), p(2), p(3)];
  assert.deepEqual(chain([long, [p(2), p(2, 1)]]), [p(0), p(1), p(2), p(2, 1)], "left at the junction");
  const ring = [p(1), p(2, 1), p(3), p(2, -1), p(1)];
  assert.deepEqual(chain([[p(0), p(1)], ring, [p(3), p(4)]]), [p(0), p(1), p(2, 1), p(3), p(4)]);
  assert.deepEqual(cutLine(long, p(1), p(2)), [p(1), p(2)]);
  assert.deepEqual(cutLine(long), long);
  assert.throws(() => cutLine(long, p(2), p(1)), /riding order/);
});

test("plus: the hand-traced side joins the climb of the region file, whose other sides stay", () => {
  const index = read("osm_index.json"), files = read("osm_regions.json"), far = files.indexOf("osm_passes_zz_far.json");
  for (const id of ["osm-392484", "osm-30839972", "osm-4230019180", "osm-4644273077"]) {
    const fs = index.filter((p) => p.id === id).map((p) => p.f);
    assert.ok(fs.includes(far) && fs.length > 1, id);
  }
});

test("Finland (Rick's list, 31/12/2026): the climbs of the list, with its numbers where it gives the same road", () => {
  const out = read("osm_passes_zz_far.json"), index = read("osm_index.json"), by = (id) => out.find((c) => c.id === "x-" + id);
  for (const [id, km, pct] of [["levi", 4.4, 6.5], ["koli", 4.6, 4.5], ["iso-syote", 2.5, 7.6], ["aavasaksa", 2.7, 6.9], ["ounasvaara", 2.4, 5.1], ["puijo", 1.3, 9.2], ["sammaltunturi", 4.5, 4.4]]) {
    const v = by(id).versanti[0]; assert.ok(Math.abs(v.distance_km - km) <= 0.3 && Math.abs(v.avgGradient - pct) <= 1.6, `${id}: ${v.distance_km} km ${v.avgGradient}%, list ${km} km ${pct}%`);
  }
  // the heights are above sea level: the road ends at or just below the summit the map gives
  for (const [id, top] of [["levi", 531], ["kaunispaa", 438], ["aavasaksa", 244], ["yllastunturi", 719], ["puijo", 232]]) assert.ok(by(id).elevation <= top + 8 && by(id).elevation >= top - 45, `${id}: ${by(id).elevation} m, summit ${top} m`);
  assert.equal(index.filter((p) => p.lat > 61 && p.lon > 23 && p.lon < 30 && String(p.id).startsWith("x-")).length, 19);
});

test("a cliff road: heights go straight between the two ends, the rest is not touched", () => {
  const line = Array.from({ length: 6 }, (_, i) => [0, i * 0.008993]);     // a point every km
  assert.deepEqual(onCliff(line, [0, 100, 190, 60, 400, 500], [0.9, 4.1]).map(Math.round), [0, 100, 200, 300, 400, 500]);
  assert.deepEqual(onCliff(line, [0, 1, 2, 3, 4, 5]), [0, 1, 2, 3, 4, 5]);
});

test("a closed road is published with its notice: Col de Romme from Cluses (Rick 31/12/2026)", () => {
  const c = read("osm_passes_zz_far.json").find((x) => x.id === "osm-4644273077"), v = c.versanti[0], src = read("far_climbs.json").find((x) => x.id === "romme").sides[0];
  assert.ok(Math.abs(v.distance_km - 8.8) <= 0.1 && Math.abs(v.avgGradient - 8.9) <= 0.5, `${v.distance_km} km ${v.avgGradient}%, Tour 2018: 8.8 km 8.9%`);
  assert.ok(v.maxGradient < 20, `the cliff is back in the profile: ${v.maxGradient}%`);   // 33.7 before: the app hid the side as wrong
  assert.deepEqual(v.shut, src.shut);
  for (const x of read("far_climbs.json").flatMap((q) => q.sides).filter((q) => q.shut)) assert.match(x.shut.checked, /^\d{4}-\d\d-\d\d$/);
});

test("the bars km by km follow the real distance, not the points of the track", () => {
  for (const c of read("osm_passes_zz_far.json")) for (const v of c.versanti) {
    const p = v.elevationProfile, n = p.length - 1, at = (d) => { const x = Math.min(n, d / v.distance_km * n), i = Math.min(n - 1, Math.floor(x)); return p[i] + (p[i + 1] - p[i]) * (x - i); };
    kmTable(v).forEach((r, i) => assert.ok(Math.abs(r.g - (at(Math.min(v.distance_km, i + 1)) - at(i)) / (r.len * 10)) < 0.2, `${c.name} ${v.side} km ${i + 1}: ${r.g}%`));
  }
});

test("a harder side added by hand gives the climb its difficulty and category", () => {
  const [c] = mergeIndex(read("osm_index.json").filter((p) => p.id === "osm-4644273077"), []);
  assert.deepEqual([c.difficulty, c.cat], [7, "1"]);
});
