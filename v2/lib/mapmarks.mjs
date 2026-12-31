/*
 * mapmarks.mjs - what makes the map readable at a glance (Rick 29/12/2026: "nord e scala ben visibili", and the
 * kilometres written along the climb): the scale bar and the km marks. Pure functions, test/v2-mapmarks.test.mjs.
 */
import { pointAt, profileLength } from "./profile.mjs?v=127";

/* metres in one css pixel at the centre of the map (512 px tiles). It holds in 3D too, but only at the centre: nearer
   roads look longer and farther ones shorter, so there the bar says "≈" */
export function metresPerPx(lat, zoom) { return 40075016.686 * Math.cos(lat * Math.PI / 180) / (512 * 2 ** zoom); }

/* the longest round distance that fits in maxPx: { m, px, text } */
const ROUND = [1, 2, 3, 5];
export function scaleBar(mpp, maxPx, tilted = false) {
  if (!(mpp > 0) || !Number.isFinite(mpp) || !(maxPx > 0)) return null;
  const top = mpp * maxPx, p = 10 ** Math.floor(Math.log10(top)), m = p * ROUND.filter((r) => r * p <= top * 1.0001).pop();
  if (m < 1) return null;
  return { m, px: Math.round(m / mpp), text: (tilted ? "≈ " : "") + (m < 1000 ? m + " m" : m / 1000 + " km") };
}

/* one point per whole km of a side, where the profile has it (pointAt: the same place as the dot of the profile);
   none in the last 300 m, where the summit has its own dot and name */
export function kmPoints(v) {
  if (!v || !v.track || v.track.length < 2) return [];
  const L = profileLength(v), out = [];
  for (let k = 1; k <= L - 0.3; k++) { const p = pointAt(v, k); if (p.lat != null) out.push({ k, lat: p.lat, lon: p.lon }); }
  return out;
}

/* every how many km to write a number: the smallest step whose marks never touch on the screen (hairpins put km 14
   and 15 side by side). pts: [{ k, x, y }] in css pixels. 0 = nothing to write */
const STEPS = [1, 2, 5, 10, 20];
export function kmStep(pts, minPx = 23) {
  let last = 0;
  for (const s of STEPS) {
    const a = pts.filter((p) => p.k % s === 0);
    if (!a.length) break;
    last = s;
    if (a.every((p, i) => a.slice(i + 1).every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= minPx))) return s;
  }
  return last;
}
