/*
 * dem.mjs - the heights along a line from the terrain tiles of the map (Terrarium), for the ridden stretches brouter.de does not
 * answer for (Rick 31/12/2026: a long stretch was left with no metres at all). An estimate, always said as such: a road in a
 * tunnel or cut in a slope is smoother than its mountain, so the line is smoothed and small bumps do not count.
 * Pure apart from `load`, which gives the pixels of a tile; tested in test/v2-dem.test.mjs.
 */
import { havKm } from "./climb.mjs?v=130";
import { heightPixel, heightOf } from "./place.mjs?v=130";

/* a point every `step` km, ends included */
export function every(line, step) {
  const out = [line[0]]; let left = step;
  for (let i = 1; i < line.length; i++) {
    let a = line[i - 1]; const b = line[i]; let d = havKm(...a, ...b);
    while (d >= left && d > 0) { const u = left / d; a = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; out.push(a); d -= left; left = step; }
    left -= d;
  }
  const z = line[line.length - 1], l = out[out.length - 1]; if (l[0] !== z[0] || l[1] !== z[1]) out.push(z);
  return out;
}
/* how fine: the longer the line, the wider the tiles, so that nobody downloads hundreds of them */
export const zoomFor = (km) => (km < 150 ? 12 : km < 600 ? 11 : 10);
export const BUMP = 10;                                                    // metres: less than this is noise of the terrain model
/* line [[lat, lon], ...] -> { track: [[lat, lon, m], ...], gain }, or null when too many tiles are missing. load(z, x, y) -> RGBA of 256 x 256, or null */
export async function alongDem(line, km, load) {
  if (!line || line.length < 2) return null;
  const z = zoomFor(km), pts = every(line, km < 150 ? 0.1 : km < 600 ? 0.2 : 0.4), px = pts.map((p) => heightPixel(p[0], p[1], z)), tiles = new Map();
  for (const h of px) tiles.set(h.x + "/" + h.y, h);
  const list = [...tiles]; let n = 0;
  await Promise.all(Array.from({ length: 6 }, async () => { while (n < list.length) { const [k, h] = list[n++]; tiles.set(k, await load(z, h.x, h.y).catch(() => null)); } }));
  let miss = 0, last = null;
  const raw = px.map((h) => { const d = tiles.get(h.x + "/" + h.y); if (!d) { miss++; return last; } const i = (h.py * 256 + h.px) * 4; return (last = Math.max(0, heightOf(d[i], d[i + 1], d[i + 2]))); });
  if (miss > pts.length * 0.1) return null;
  const first = raw.find((x) => x != null), e = raw.map((x) => (x == null ? first : x)), R = 3;
  const s = e.map((_, i) => { let a = 0, c = 0; for (let k = Math.max(0, i - R); k <= Math.min(e.length - 1, i + R); k++) { a += e[k]; c++; } return a / c; });
  let gain = 0, ref = s[0];
  for (const x of s) { if (x > ref + BUMP) { gain += x - ref; ref = x; } else if (x < ref - BUMP) ref = x; }
  return { track: pts.map((p, i) => [+p[0].toFixed(5), +p[1].toFixed(5), Math.round(s[i])]), gain: Math.round(gain) };
}
