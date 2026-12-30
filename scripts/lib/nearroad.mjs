/*
 * nearroad.mjs - the road vertex nearest to a point (29/12/2026), for the forced climbs flagged {"exact": true}.
 *
 * The builder's snap() ranks the road CLASS before the distance (a town or a rough summit lands on the main road).
 * For a summit placed by hand on its own road that is wrong: Superga (basilica square, 665 m) went to the tertiary
 * road 331 m away (585 m) and lost the last kilometre; Poggio went down to the Aurelia, 451 m away.
 * ways: [{ g: Float32Array [lat, lon, lat, lon, ...], tags }]; classOf(tags) breaks ties (a junction belongs to
 * several ways). Returns { w, idx, d } (d in km) or null when nothing is within maxKm.
 */
const P = Math.PI / 180;
const km = (a, b, c, d) => 12742 * Math.asin(Math.sqrt(Math.sin((c - a) * P / 2) ** 2 + Math.cos(a * P) * Math.cos(c * P) * Math.sin((d - b) * P / 2) ** 2));

export function nearestVertex(lat, lon, ways, maxKm, classOf = () => 0) {
  let best = null, bd = maxKm, bc = -1;
  for (const w of ways) {
    for (let i = 0; i < w.g.length >> 1; i++) {
      const d = km(lat, lon, w.g[i * 2], w.g[i * 2 + 1]);
      if (d > maxKm) continue;
      const c = classOf(w.tags);
      if (d < bd - 0.001 || (d <= bd + 0.001 && c > bc)) { best = { w, idx: i, d }; bd = d; bc = c; }
    }
  }
  return best;
}
