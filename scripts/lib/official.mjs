/*
 * official.mjs - our climbs against the races' own numbers (Rick, 31/12/2026: "un'automazione che controlla i dati delle
 * salite nostre con quelli ufficiali"). No network: discover_quality.mjs runs it every Monday and lists what does not agree.
 *
 * scripts/ref/official_climbs.json (human-owned): { name, lat, lon, race, m: [{ km, pct, src }], visto }. "visto": checked by hand and
 * ours is right, with the reason: it leaves the list. Length and average gradient as
 * given by Giro, Tour and Vuelta 2016-2026 (stage articles of fr.wikipedia) and by the classics. A figure is a fact with its
 * source, never a text or a profile taken from another climbing site.
 *
 * A race starts counting where it likes, so whole climbs are not compared: we take the last <km> of our side, up to the top,
 * and compare THAT average. It changes nothing by itself: a difference is a reason to look, the race can be wrong too.
 */
import { eleAt } from "../../v2/lib/climb.mjs";
import { words, HOME } from "./proclimbs.mjs";

const dist = (a, b, c, d) => 111.2 * Math.hypot(a - c, (b - d) * Math.cos(a * Math.PI / 180));
export const NEAR_KM = 6;                                       // the reference point can be the village, not the top
export const TOL = (pct) => Math.max(0.8, pct * 0.12);          // rounded figures, 30 m terrain model
export const SHORT = 0.85;                                      // our side misses more than 15% of the official length

/* average gradient of the last `km` before the top; null when the side is shorter than that */
export function lastKm(v, km) {
  const L = +v.distance_km, p = v.elevationProfile;
  if (!(L > 0) || !Array.isArray(p) || p.length < 5 || L < km * SHORT) return null;
  const n = Math.min(km, L);
  return (eleAt(v, L) - eleAt(v, L - n)) / (n * 10);
}
/* one official figure against all our sides -> { state: "ok" | "diversa" | "corta", side, km, pct } (the side that comes closest) */
export function compare(m, versanti) {
  let best = null, longest = null;
  for (const v of versanti || []) {
    if (!longest || +v.distance_km > +longest.distance_km) longest = v;
    const pct = lastKm(v, m.km); if (pct == null) continue;
    if (!best || Math.abs(pct - m.pct) < Math.abs(best.pct - m.pct)) best = { side: v.side, km: +v.distance_km, pct: +pct.toFixed(1) };
  }
  if (best) return { state: Math.abs(best.pct - m.pct) <= TOL(m.pct) ? "ok" : "diversa", ...best };
  return longest ? { state: "corta", side: longest.side, km: +longest.distance_km, pct: +(+longest.avgGradient).toFixed(1) } : null;
}
/* the climb of ours with every word of the name: within NEAR_KM of the point or, without a point, the only one in the race's country */
export function finder(index) {
  const by = new Map();
  for (const p of index) if (p.hasV || p.curated) for (const t of new Set(words(p.name))) { if (!by.has(t)) by.set(t, []); by.get(t).push(p); }
  return (r) => {
    const w = [...new Set(words(r.name))]; if (!w.length) return null;
    const h = HOME[r.race], all = (by.get(w[0]) || []).filter((p) => { const q = new Set(words(p.name)); return w.every((t) => q.has(t)); });
    if (r.lat != null) return all.map((p) => [p, dist(r.lat, r.lon, p.lat, p.lon)]).filter((x) => x[1] <= NEAR_KM).sort((a, b) => a[1] - b[1]).map((x) => x[0])[0] || null;
    const here = all.filter((p) => !h || (p.lat > h[0] && p.lon > h[1] && p.lat < h[2] && p.lon < h[3]));
    return here.length && here.every((p) => dist(p.lat, p.lon, here[0].lat, here[0].lon) < 2) ? here[0] : null;
  };
}
/* the race climbs more metres than our top is high: another place with the same name (Alto de Vio, 635 m up; ours tops at 281 m) */
const other = (m, p) => p.elevation > 0 && m.km * m.pct * 10 > p.elevation + 50;
/* refs + the app's climbs + sidesFor(the climbs found) -> (climb) => sides: the comparison, the biggest differences first */
export function officialCheck(refs, climbs, sidesFor) {
  const find = finder(climbs), open = refs.filter((r) => !r.visto), pairs = open.map((r) => [r, find(r)]), got = pairs.filter((x) => x[1]), rows = [];
  const sidesOf = sidesFor([...new Set(got.map((x) => x[1]))]);
  for (const [r, p] of got) {
    const vs = sidesOf(p);
    for (const m of r.m) { const c = other(m, p) ? null : compare(m, vs); if (c) rows.push({ id: p.id, name: p.name, ref: r.name, km0: m.km, pct0: m.pct, src: m.src, ...c }); }
  }
  const n = (s) => rows.filter((x) => x.state === s).length, all = open.reduce((t, r) => t + r.m.length, 0);
  const off = (x) => (x.state === "corta" ? 100 * (1 - x.km / x.km0) : 10 * Math.abs(x.pct - x.pct0)) * Math.sqrt(x.km0 * x.pct0);   // the harder the climb, the sooner we look
  return { compared: rows.length, ok: n("ok"), diverse: n("diversa"), corte: n("corta"), notFound: all - rows.length, rows: rows.filter((x) => x.state !== "ok").sort((a, b) => off(b) - off(a)) };
}
