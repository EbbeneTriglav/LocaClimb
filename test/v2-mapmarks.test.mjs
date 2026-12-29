import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { metresPerPx, scaleBar, kmPoints, kmStep } from "../v2/lib/mapmarks.mjs";

test("scale bar: metres per pixel of the web map, round distances that fit, ≈ when the map is tilted", () => {
  assert.ok(Math.abs(metresPerPx(0, 0) - 78271.5) < 1);
  assert.ok(Math.abs(metresPerPx(60, 10) - 78271.5 / 1024 / 2) < 0.1);
  for (let z = 3; z < 18; z += 0.37) {
    const mpp = metresPerPx(45.9, z), b = scaleBar(mpp, 100);
    assert.ok(b.px <= 100 && b.px >= 48, `z ${z}: ${b.px} px`);                        // never a stub, never too long
    assert.ok(Math.abs(b.m / mpp - b.px) <= 0.5);
    assert.match(b.text, /^[1235]0* (m|km)$/);
  }
  assert.deepEqual(scaleBar(30, 100), { m: 3000, px: 100, text: "3 km" });
  assert.equal(scaleBar(30, 100, true).text, "≈ 3 km");
  assert.equal(scaleBar(8, 100).text, "500 m");
  assert.equal(scaleBar(0, 100), null); assert.equal(scaleBar(NaN, 100), null);
});

/* a straight road north, 10.2 km: 1 km = 0.008993 degrees */
const road = { distance_km: 10.2, startElevation: 100, endElevation: 700, track: Array.from({ length: 205 }, (_, i) => [45 + i * 0.05 * 0.0089932, 9]), elevationProfile: Array.from({ length: 205 }, (_, i) => 100 + i * 3) };
test("km points: one per whole km, at its place on the road, none on top of the summit", () => {
  const p = kmPoints(road);
  assert.deepEqual(p.map((x) => x.k), [1, 2, 3, 4, 5, 6, 7, 8, 9]);                    // 10 is 200 m from the summit
  for (const x of p) assert.ok(Math.abs((x.lat - 45) / 0.0089932 - x.k) < 0.05, `km ${x.k} at ${x.lat}`);
  assert.deepEqual(kmPoints(null), []); assert.deepEqual(kmPoints({ distance_km: 5, track: [] }), []);
});

test("km step: as many numbers as fit without touching", () => {
  const line = (n, d) => Array.from({ length: n }, (_, i) => ({ k: i + 1, x: (i + 1) * d, y: 0 }));
  assert.equal(kmStep(line(9, 40)), 1);
  assert.equal(kmStep(line(9, 14)), 2);
  assert.equal(kmStep(line(24, 6)), 5);
  assert.equal(kmStep(line(9, 1)), 5);                                                  // one number at least
  assert.equal(kmStep([]), 0);
  const bends = line(6, 60); bends[3] = { k: 4, x: bends[2].x + 5, y: 5 };              // two bends one above the other
  assert.equal(kmStep(bends), 2);
});

test("the compass has its N and the page keeps it out of the translations", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /id="bnorth"[^>]*><svg[^]*?<text[^>]*data-noi18n>N<\/text>/);
});
