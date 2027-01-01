/* famous climbs where no region is built (scripts/build_far_climbs.mjs, 29/12/2026) */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { kmTable } from "../v2/lib/climb.mjs";
import { mergeIndex } from "../v2/lib/data.mjs";
import { compare } from "../scripts/lib/official.mjs";
import { chain, cutLine, onCliff, sideOf, catOf, publishedId, readGpx } from "../scripts/build_far_climbs.mjs";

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
  assert.deepEqual(chain([long], p(2), p(1)), [p(2), p(1)], "one way ridden against its drawing, from and to inside it");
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

test("a side from our own track: Piani di Bobbio as Rick drew it, with the unpaved end (01/01/2027)", () => {
  const c = read("osm_passes_zz_far.json").find((x) => x.id === "x-piani-di-bobbio"), v = c.versanti[0], src = read("far_climbs.json").find((x) => x.id === "piani-di-bobbio").sides[0];
  const { line, el } = readGpx(readFileSync(new URL("../data/" + src.gpx, import.meta.url), "utf8"));
  assert.equal(line.length, v.track.length); assert.deepEqual([el[0], el.at(-1)], [v.startElevation, v.endElevation]);
  assert.ok(Math.abs(v.distance_km - 9) < 0.15 && Math.abs(v.avgGradient - 9.5) < 0.2); assert.deepEqual(v.rough, src.rough);
  assert.ok(v.rough.from > 0 && v.rough.from < v.distance_km); assert.match(c.surfaceLabel, /sterrato/, "not among the paved ones");
  assert.throws(() => readGpx("<gpx/>"), /no track/);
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

test("famous race climbs, first group (Rick 31/12/2026): each one agrees with the race's own figures", () => {
  const refs = read("../scripts/ref/official_climbs.json"), out = read("osm_passes_zz_far.json"), index = read("osm_index.json");
  for (const [id, name, km] of [["osm-262903346", "M\u00e9ribel - Col de la Loze", 21.5], ["osm-343488940", "Plateau de Solaison - Brison", 11.3], ["osm-503039093", "Hofmahdjoch", 8.6],
    ["osm-1444385382", "Forcella di Pala Barzana", 9.2], ["x-ca-del-poggio", "Muro di Ca' del Poggio", 1.1], ["x-moncalvillo", "Alto de Moncalvillo", 8.3], ["osm-1685207532", "Col de la Biche - Croix de Famban", 10.5],
    ["x-gt-mur-d-aurec-sur-loire", "Mur d'Aurec-sur-Loire", 3.2], ["x-ezaro", "Mirador de \u00c9zaro", 1.8], ["x-gt-chateau-de-montjuic", "Ch\u00e2teau de Montju\u00efc", 0.9], ["x-montmartre", "C\u00f4te de la Butte Montmartre", 1.1]]) {
    const c = out.find((x) => x.id === id), m = refs.find((x) => x.name === name).m.find((x) => x.km === km), r = compare(m, c.versanti);
    assert.equal(r.state, "ok", `${name}: ours ${r.km} km ${r.pct}%, race ${m.km} km ${m.pct}%`);
    assert.ok(index.some((p) => p.id === id && p.hasV), id);
  }
  for (const id of ["osm-343488940", "osm-1685207532"]) assert.ok(index.filter((p) => p.id === id).length > 1, id + ": the sides it already had stay");
  const loze = out.find((c) => c.id === "osm-262903346");   // both long sides start in Brides: only one record that has them all shows both (sameOrigin joins files)
  assert.deepEqual(loze.versanti.map((v) => v.side), ["Da Brides-les-Bains per M\u00e9ribel", "Da Brides-les-Bains per Courchevel", "Da M\u00e9ribel", "Da Courchevel"]);
  assert.equal(compare({ km: 26.4, pct: 6.5 }, [loze.versanti[1]]).state, "ok", "Tour 2025");
  assert.ok(out.find((c) => c.id === "osm-1444385382").versanti[0].shut, "Pala Barzana: closed for OpenStreetMap");
});
