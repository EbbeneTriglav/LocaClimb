/* a point of the map to share (v2/lib/place.mjs, 29/12/2026) */
import { test } from "node:test";
import assert from "node:assert/strict";
import { coordText, placeHash, parsePlaceHash, roadName, heightPixel, heightOf, reverseUrl, townOf } from "../v2/lib/place.mjs";

test("the link of a point: there and back, whatever the app that carried it did to the comma", () => {
  assert.equal(coordText(46.3754, 10.50345), "46.37540, 10.50345");
  assert.equal(placeHash(46.3754, 10.503451), "#/p/46.37540,10.50345");
  assert.deepEqual(parsePlaceHash(placeHash(-35.29183, 138.57994)), { lat: -35.29183, lon: 138.57994 });
  assert.deepEqual(parsePlaceHash("#/p/46.3754%2C10.5"), { lat: 46.3754, lon: 10.5 });
  assert.deepEqual(parsePlaceHash("#/p/46.3754,10.5?fbclid=x"), { lat: 46.3754, lon: 10.5 });
});

test("a link that is not a point is refused", () => {
  for (const h of ["", "#/p/", "#/p/46", "#/p/99,10", "#/p/46,200", "#/p/a,b", "#/p/46.1,10.1<img>", "#/s/stelvio", "#/p/46.1,10.1/x"]) assert.equal(parsePlaceHash(h), null, h);
});

test("the road under the point: the nearest with a name, else its number, else nothing", () => {
  const line = (properties, lat) => ({ properties, geometry: { type: "LineString", coordinates: [[10, lat], [10.01, lat]] } }), p = { lat: 46, lon: 10.005 };
  assert.equal(roadName(p, [line({ name: "Via Lontana" }, 46.0002), line({ name: "Strada del Gavia", ref: "SS300" }, 46.00005)]), "Strada del Gavia");
  assert.equal(roadName(p, [line({ ref: "SS300" }, 46), line({}, 46)]), "SS300");
  assert.equal(roadName(p, [line({ name: "Via Lontana" }, 46.01)]), "");
  assert.equal(roadName(p, [{ properties: { name: "Doppia" }, geometry: { type: "MultiLineString", coordinates: [[[10, 47], [10.1, 47]], [[10, 46], [10.01, 46]]] } }]), "Doppia");
});

test("height: the pixel of the tile and the metres in its colour", () => {
  assert.deepEqual(heightPixel(0, 0, 1), { z: 1, x: 1, y: 1, px: 0, py: 0 });
  const h = heightPixel(46.5285, 10.4534); assert.deepEqual([h.z, h.x, h.y], [13, 4333, 2897]);
  assert.equal(heightOf(138, 197, 0), 2757);
});

test("the town of a point: the name a rider would say", () => {
  assert.equal(townOf({ address: { road: "Via Roma", village: "Colle Isarco", municipality: "Brennero", county: "Bolzano" } }), "Colle Isarco"); assert.equal(townOf({ address: { city: "Lipsia" } }), "Lipsia"); assert.equal(townOf({ error: "Unable to geocode" }), ""); assert.equal(townOf(null), "");
  const u = new URL(reverseUrl({ lat: 46.1, lon: 11.2 }, "en")); assert.deepEqual(["lat", "lon", "accept-language"].map((k) => u.searchParams.get(k)), ["46.10000", "11.20000", "en"]);
});
