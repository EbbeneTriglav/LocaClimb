// scripts/lib/nearroad.mjs + "exact": true in data/climbs_extra.json (29/12/2026): Poggio, Capo Berta and San Fermo were
// "no climb" and Superga stopped at 579 m, because the summit went to the biggest road within 500 m.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { nearestVertex } from "../scripts/lib/nearroad.mjs";
import { validateClimbsExtra } from "../scripts/validate_data.mjs";

const way = (highway, ...pts) => ({ tags: { highway }, g: Float32Array.from(pts.flat()) });
const CLS = { tertiary: 4, unclassified: 3, service: 0 }, cls = (t) => CLS[t.highway];

test("the nearest vertex wins over a bigger road farther away (Superga)", () => {
  const big = way("tertiary", [45.0775, 7.765], [45.07714, 7.76904]), own = way("unclassified", [45.0802, 7.76707], [45.0801, 7.76722]);
  const r = nearestVertex(45.0801, 7.76722, [big, own], 0.1, cls);
  assert.equal(r.w, own); assert.equal(r.idx, 1); assert.ok(r.d < 0.005);
});

test("at a junction the bigger road gives surface and traffic, in any order; nothing in range = null", () => {
  const a = way("service", [45.0801, 7.76722], [45.0799, 7.7673]), b = way("unclassified", [45.0802, 7.76707], [45.0801, 7.76722]);
  assert.equal(nearestVertex(45.0801, 7.76722, [a, b], 0.1, cls).w, b);
  assert.equal(nearestVertex(45.0801, 7.76722, [b, a], 0.1, cls).w, b);
  assert.equal(nearestVertex(45.09, 7.8, [a, b], 0.1, cls), null);
});

test("exact is a boolean, and an exact climb has a start on the map", () => {
  assert.equal(validateClimbsExtra([{ id: "x", name: "X", lat: 45, lon: 7, exact: "yes" }]).length, 1);
  assert.deepEqual(validateClimbsExtra([{ id: "x", name: "X", lat: 45, lon: 7, exact: true }]), []);
  const ex = JSON.parse(readFileSync(new URL("../data/climbs_extra.json", import.meta.url), "utf8")).filter((x) => x.exact);
  assert.ok(ex.length >= 5);
  for (const x of ex) assert.ok(x.from.every((f) => Array.isArray(f[0])), x.id + ": every side is a chain of points, not a town name");
});

test("the builder: exact snaps to its own road, does not look for a higher top, and the chain ends on the summit", () => {
  const src = readFileSync(new URL("../scripts/build_osm_passes.mjs", import.meta.url), "utf8");
  assert.match(src, /x\.exact \? snapExact\(x\.lat, x\.lon, 0\.1\) : snap\(x\.lat, x\.lon, 0\.5\)/);
  assert.match(src, /if \(x\.short && !x\.exact\)/);
  assert.match(src, /at, exact \? 0\.005 : 0\.12\)/);
});
