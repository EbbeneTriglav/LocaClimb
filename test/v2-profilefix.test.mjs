import test from "node:test";
import assert from "node:assert/strict";
import { cleanHeights, cleanSide } from "../v2/lib/profilefix.mjs";
import { hardKm } from "../v2/lib/climb.mjs";

const even = (n, km) => Array.from({ length: n }, (_, i) => i * km / (n - 1));
/* heights of our data files, 30/12/2026 */
const ROSELEND = [771, 961, 855, 873, 953, 1000, 1047, 1070, 1113, 1174, 1215, 1259, 1304, 1371, 1420, 1458, 1516, 1586, 1614, 1620, 1600, 1610, 1654, 1707, 1769, 1817, 1862, 1896, 1944, 1971];
const BOLDO = [261, 285, 317, 357, 357, 358, 381, 376, 389, 406, 460, 479, 556, 546, 677, 709, 630, 652, 695, 717, 691, 691, 726, 723, 720, 719, 720, 721, 718, 713];
const ZONCOLAN = [560, 632, 685, 683, 761, 808, 882, 919, 959, 985, 1022, 1077, 1100, 1143, 1185, 1246, 1262, 1300, 1336, 1403, 1449, 1492, 1533, 1576, 1612, 1625, 1682, 1706, 1703, 1729];
const ANGLIRU = [334, 362, 393, 456, 453, 476, 531, 546, 567, 612, 652, 683, 693, 713, 771, 826, 855, 889, 967, 1011, 1089, 1154, 1217, 1270, 1381, 1426, 1476, 1511, 1528, 1567];

test("a jump that falls back is the mountain, not the road: Roselend, San Boldo", () => {
  const r = cleanHeights(ROSELEND, even(30, 19.8));
  assert.equal(r.p[1], 813); assert.equal(r.n, 1); assert.deepEqual(r.p.slice(2), ROSELEND.slice(2), "the rest is untouched");
  const v = cleanSide({ distance_km: 5.9, maxGradient: 57.6, elevationProfile: BOLDO.slice() });
  assert.ok(v.maxGradient < 40 && hardKm(v) < 14, "evenly spaced here; with the road's own distances 13% and 11.5%: max " + v.maxGradient + ", hardest km " + hardKm(v));
  assert.equal(v.elevationProfile[0], 261); assert.equal(v.elevationProfile.at(-1), 713, "start and top stay");
});
test("real walls stay: Zoncolan and Angliru climb without falling back", () => {
  assert.equal(cleanHeights(ZONCOLAN, even(30, 9.3)).p, ZONCOLAN);
  assert.equal(cleanHeights(ANGLIRU, even(30, 12)).p, ANGLIRU);
});
test("small noise, short or broken profiles, and a side wrong almost everywhere are left alone", () => {
  const small = [100, 108, 100, 108, 116, 124, 132]; assert.equal(cleanHeights(small, even(7, 0.24)).p, small);
  assert.equal(cleanHeights([1, 2, 3], even(3, 1)).n, 0);
  assert.equal(cleanHeights([1, null, 3, 4, 5, 6], even(6, 1)).n, 0);
  const wild = [100, 300, 100, 300, 100, 300, 100, 300]; assert.equal(cleanHeights(wild, even(8, 2)).p, wild);
});
test("cleanSide: once, in place, harmless on a side without heights", () => {
  const v = { distance_km: 19.8, maxGradient: 42, elevationProfile: ROSELEND.slice() };
  assert.equal(cleanSide(v), v); const p = v.elevationProfile; cleanSide(v); assert.equal(v.elevationProfile, p);
  assert.equal(cleanSide(null), null); assert.deepEqual(cleanSide({ distance_km: 3 }), { distance_km: 3 });
});
