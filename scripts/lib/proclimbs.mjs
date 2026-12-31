/*
 * proclimbs.mjs - the climbs of the pro races we still have to find (30/12/2026, Rick: "potenziare la ricerca delle salite
 * famose dei giri professionistici", then added by hand with the real route).
 *
 * scripts/ref/pro_climbs.json: categorised climbs of Giro, Tour and Vuelta 2007-2026 that were not in the app on 21/11/2026
 * { name, cat, races: ["giro2024-8(2)"], lat, lon, near }. near:true = the place itself; false = only the middle of the stage;
 * lat null = no position. Every Monday discover-quality.yml compares it with the index and writes what is left, the most
 * important first. Names are compared, so an answer is one of: found, maybe (part of the name, to be looked at), missing.
 */
const STOP = new Set(("col cols cote coll colle collet passo pass pas monte mont alto altu puerto puertu port porto collado collada collau montee mur muro valico sella "
  + "forcella forca santuario sanctuaire madonna del della dello dei delle des les las los san santa saint sainte sant santo sur station rifugio salita").split(" "));
export function words(s) {
  return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\(.*?\)/g, " ").split(/[^a-z0-9]+/).filter((t) => t.length > 2 && !STOP.has(t));
}
export const HOME = { giro: [36, 6, 47.6, 19], tour: [41.2, -5.5, 51.6, 10], vuelta: [35.8, -9.6, 43.9, 4.5] };   // lat, lon, lat, lon
const WEIGHT = { HC: 30, "1": 15, "2": 6, "3": 2, "4": 1 };
const km = (a, b, c, d) => 111.2 * Math.hypot(a - c, (b - d) * Math.cos(a * Math.PI / 180));
export const yearOf = (r) => +((/\d{4}/.exec(r) || [0])[0]);
/* the higher the category, the more often and the more recently it was raced, the sooner it is done */
export function score(c) { return (c.races || []).reduce((s, r) => s + (WEIGHT[c.cat] || 1) * (yearOf(r) >= 2017 ? 1.5 : 1), 0); }

/* pure: list + index [{ id, name, lat, lon, hasV }] -> { found, maybe: [...], missing: [...] }, both sorted by score */
export function proTodo(list, index) {
  const by = new Map();
  for (const p of index) if (p.hasV) for (const t of new Set(words(p.name))) { if (!by.has(t)) by.set(t, []); by.get(t).push(p); }
  let found = 0;
  const maybe = [], missing = [];
  for (const c of list) {
    const w = [...new Set(words(c.name))], h = HOME[(/^[a-z]+/.exec((c.races || [])[0] || "") || [""])[0]];
    const ok = (p) => (c.lat != null ? km(p.lat, p.lon, c.lat, c.lon) <= (c.near ? 10 : 80) : !h || (p.lat > h[0] && p.lon > h[1] && p.lat < h[2] && p.lon < h[3]));
    const hits = new Map();
    for (const t of w) for (const p of by.get(t) || []) if (ok(p)) hits.set(p, (hits.get(p) || 0) + 1);
    const best = [...hits].sort((a, b) => b[1] - a[1])[0], row = { name: c.name, cat: c.cat, races: c.races, score: score(c) };
    if (best && best[1] === w.length) { found++; continue; }
    if (best) maybe.push({ ...row, like: best[0].name, id: best[0].id }); else missing.push(row);
  }
  const s = (a, b) => b.score - a.score || (a.name < b.name ? -1 : 1);
  return { total: list.length, found, maybe: maybe.sort(s), missing: missing.sort(s) };
}
