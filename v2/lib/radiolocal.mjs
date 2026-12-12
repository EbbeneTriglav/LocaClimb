/* radiolocal.mjs - Radio Local turns with street names and landmarks (Rick 12/12/2026: "svolta dopo la fontana o
   il Bar Gino, oltre al nome della via"). Pure helpers, tested in test/v2-radiolocal.test.mjs.
   Street names: one Overpass request per route (named highways around the point just after each turn; BRouter
   gives no names). Landmarks: our static POI tiles (lib/poi.mjs), so they work without network too.
   Rule: say a name only when it is certain (close to the turn); a wrong bar is worse than no bar. */

/* flat metres between two points */
function dM(a, b) {
  const k = Math.cos(a.lat * Math.PI / 180) * 111320;
  return Math.hypot((b.lon - a.lon) * k, (b.lat - a.lat) * 110540);
}
/* distance (m) from p to segment a-b */
function segM(p, a, b) {
  const k = Math.cos(p.lat * Math.PI / 180) * 111320, M = 110540;
  const ax = (a.lon - p.lon) * k, ay = (a.lat - p.lat) * M, bx = (b.lon - p.lon) * k, by = (b.lat - p.lat) * M;
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  const f = L > 0 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0;
  return Math.hypot(ax + f * dx, ay + f * dy);
}

/* the point `aheadKm` after track index i (on the road the rider turns into) */
export function pointAfter(t, c, i, aheadKm = 0.03) {
  const target = c[i] + aheadKm; let j = i;
  while (j < c.length - 1 && c[j + 1] < target) j++;
  if (j >= t.length - 1) return { lat: t[t.length - 1][0], lon: t[t.length - 1][1] };
  const f = (target - c[j]) / ((c[j + 1] - c[j]) || 1), a = t[j], b = t[j + 1], g = Math.max(0, Math.min(1, f));
  return { lat: a[0] + (b[0] - a[0]) * g, lon: a[1] + (b[1] - a[1]) * g };
}

/* one Overpass request: named roads within 15 m of each point (at most `max` points) */
export function streetsQuery(points, max = 80) {
  const ps = points.slice(0, max).map((p) => `way(around:15,${p.lat.toFixed(5)},${p.lon.toFixed(5)})["highway"]["name"];`).join("");
  return `[out:json][timeout:20];(${ps});out tags geom;`;
}

/* the name of the road under p: the nearest named way within maxM, else "" */
export function streetAt(p, ways, maxM = 15) {
  let best = "", bd = maxM;
  for (const w of ways || []) {
    const g = w.geometry, n = w.tags && w.tags.name;
    if (!n || !Array.isArray(g)) continue;
    for (let i = 0; i < g.length - 1; i++) { const d = segM(p, g[i], g[i + 1]); if (d <= bd) { bd = d; best = n; } }
  }
  return best;
}

/* the names to say, one per turn: a road is named only when it changes ("Via Valassina" once, not at every bend) */
export function streetNames(points, ways) {
  let prev = "";
  return points.map((p) => { const n = streetAt(p, ways); const say = n && n !== prev ? n : ""; if (n) prev = n; return say; });
}

/* a landmark at the turn: water first (anyone can see a fountain), then a bar/cafe with a name; within maxM */
export function landmarkAt(p, pois, maxM = 40) {
  let best = null;
  for (const q of pois || []) {
    const isWater = q.kind === "water", isBar = q.kind === "food" && q.label === "Bar" && q.name;
    if (!isWater && !isBar) continue;
    const d = dM(p, q); if (d > maxM) continue;
    const rank = (isWater ? 0 : 1000) + d;
    if (!best || rank < best.rank) best = { rank, kind: isWater ? "water" : "bar", name: isWater ? "" : q.name };
  }
  return best && { kind: best.kind, name: best.name };
}

const BAR = /^(bar|caff[eè]|café|cafe|pub|osteria|enoteca)\b/i;
const W = {
  it: { at: (m) => m.kind === "water" ? "Alla fontana" : BAR.test(m.name) ? `Al ${m.name}` : `Al bar ${m.name}`, into: (s) => `in ${s}` },
  en: { at: (m) => m.kind === "water" ? "At the fountain" : `At ${m.name}`, into: (s) => `onto ${s}` },
  es: { at: (m) => m.kind === "water" ? "En la fuente" : BAR.test(m.name) ? `En el ${m.name}` : `En el bar ${m.name}`, into: (s) => `hacia ${s}` }
};
/* the turn sentence, maneuver text already in the page language: "Alla fontana, gira a destra in Via Roma".
   The landmark only when the rider is there (near), the street always. */
export function turnLine(text, m, near, lang = "it") {
  const w = W[lang] || W.it;
  if (!m || m.k === "roundabout") return text;   // "Alla rotonda prendi la 2ª uscita" stays as it is
  let s = text;
  if (m.street) s += " " + w.into(m.street);
  if (near && m.mark) s = w.at(m.mark) + ", " + s.charAt(0).toLowerCase() + s.slice(1);
  return s;
}
