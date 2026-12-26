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

/* one Overpass request: roads and trails within 15 m of each point that have a name or a ref (trails: "sentiero 101",
   Rick 12/12/2026: Radio Local on foot too); at most `max` points */
export function streetsQuery(points, max = 80) {
  const ps = points.slice(0, max).map((p) => {
    const at = `around:15,${(+p.lat).toFixed(5)},${(+p.lon).toFixed(5)}`;
    return `way(${at})["highway"][~"^(name|ref)$"~"."];way(${at})["highway"~"^(path|footway|track|bridleway|steps)$"];`;
  }).join("");
  // hiking routes the paths belong to: in OSM the CAI number often sits on the route, not on each path
  // (Tre Cime, 13/12/2026: no ref on the ways) -> "sentiero 101" from the relation
  return `[out:json][timeout:25];(${ps});out tags geom;rel(bw)["route"~"^(hiking|foot)$"]["ref"];out body;`;
}

/* the road under p: the nearest way within maxM that can be named -> { name } (a street, a named trail) or
   { trail: ref } (an unnamed path/track with a number, e.g. CAI 101) or null. A road known only by its ref
   ("SP41") is not said: it reads badly aloud. */
const TRAILS = new Set(["path", "footway", "track", "bridleway", "steps", "cycleway"]);
function label(tags, routeRef) {
  if (!tags) return null;
  if (tags.name) return { name: tags.name };
  const ref = tags.ref || routeRef;
  if (ref && TRAILS.has(tags.highway)) return { trail: String(ref).split(/[;,]/)[0].trim() };
  return null;
}
/* way id -> ref of the first hiking route it belongs to */
function routeRefs(elements) {
  const m = new Map();
  for (const r of elements || []) if (r.type === "relation" && r.tags && r.tags.ref) for (const x of r.members || []) if (x.type === "way" && !m.has(x.ref)) m.set(x.ref, r.tags.ref);
  return m;
}
/* elements: Overpass answer (ways with geometry, optionally hiking-route relations) */
export function roadAt(p, elements, maxM = 15, refs = routeRefs(elements)) {
  let best = null, bd = maxM;
  for (const w of elements || []) {
    if (w.type && w.type !== "way") continue;
    const g = w.geometry, l = label(w.tags, refs.get(w.id));
    if (!l || !Array.isArray(g)) continue;
    for (let i = 0; i < g.length - 1; i++) { const d = segM(p, g[i], g[i + 1]); if (d <= bd) { bd = d; best = l; } }
  }
  return best;
}
const TRAIL_WORD = { it: "sentiero", en: "trail", es: "sendero" };
/* what is read or shown: "Via Roma", "sentiero 101" ("Sentiero 101" in the banner) */
export function roadLabel(r, lang = "it", cap = false) {
  if (!r) return "";
  if (r.name) return r.name;
  const w = TRAIL_WORD[lang] || TRAIL_WORD.it;
  return (cap ? w.charAt(0).toUpperCase() + w.slice(1) : w) + " " + r.trail;
}

/* the roads to say, one per turn: a road is named only when it changes ("Via Valassina" once, not at every bend) */
export function roadNames(points, elements) {
  let prev = "";
  const refs = routeRefs(elements);
  return points.map((p) => {
    const r = roadAt(p, elements, 15, refs); if (!r) return null;
    const k = r.name || "#" + r.trail, say = k !== prev ? r : null; prev = k; return say;
  });
}

/* Overpass mirrors. The public ones are often busy (12/12/2026 evening: overpass-api.de 502/429 "at capacity",
   kumi and private.coffee 200 with an HTML error page, lz4/z no answer in 25 s, maps.mail.ru JSON in 12 s), so a
   mirror counts only if it returns real Overpass JSON, and the app retries quietly while the rider goes. */
export const OVERPASS = ["https://overpass.private.coffee/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter", "https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
/* First our Worker (/api/roads, cf/roads.js: same mirrors with more patience, answers cached 30 days and shared
   by every rider on the same route), then the mirrors straight from the phone. */
export async function fetchRoads(points, { fetchFn = fetch, urls = OVERPASS, timeoutMs = 20000, proxy = "/api/roads" } = {}) {
  if (proxy) {
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 45000);
    try {
      const r = await fetchFn(proxy, { method: "POST", body: JSON.stringify({ points: points.slice(0, 80).map((p) => [+(+p.lat).toFixed(5), +(+p.lon).toFixed(5)]) }), headers: { "Content-Type": "application/json" }, signal: ac.signal });
      if (r.ok) { const j = JSON.parse(await r.text()); if (j && Array.isArray(j.elements)) return j.elements; }
    } catch { /* worker unreachable (e.g. local dev): the mirrors */ } finally { clearTimeout(tm); }
  }
  const body = "data=" + encodeURIComponent(streetsQuery(points));
  for (const url of urls) {
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), timeoutMs);   // AbortSignal.timeout is missing on older phones
    try {
      const r = await fetchFn(url, { method: "POST", body, headers: { "Content-Type": "application/x-www-form-urlencoded" }, signal: ac.signal });
      if (r.ok) { const j = JSON.parse(await r.text()); if (j && Array.isArray(j.elements)) return j.elements; }
    } catch { /* busy, HTML instead of JSON, timeout: next mirror */ } finally { clearTimeout(tm); }
  }
  return null;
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
  it: { at: (m) => m.kind === "water" ? "Alla fontana" : /^(osteria|enoteca)\b/i.test(m.name) ? `All'${m.name}` : BAR.test(m.name) ? `Al ${m.name}` : `Al bar ${m.name}`,
    into: (s) => (/^(sentiero|lungo\S*|ponte|viadotto|raccordo|passo|colle)\b/i.test(s) ? "sul " : "in ") + s },
  en: { at: (m) => m.kind === "water" ? "At the fountain" : `At ${m.name}`, into: (s) => `onto ${s}` },
  es: { at: (m) => m.kind === "water" ? "En la fuente" : /^(osteria|enoteca)\b/i.test(m.name) ? `En la ${m.name}` : BAR.test(m.name) ? `En el ${m.name}` : `En el bar ${m.name}`, into: (s) => `hacia ${s}` }
};
/* the turn sentence, maneuver text already in the page language: "Alla fontana, gira a destra in Via Roma".
   The landmark only when the rider is there (near), the street always. */
export function turnLine(text, m, near, lang = "it") {
  const w = W[lang] || W.it;
  if (!m || m.k === "roundabout") return text;   // "Alla rotonda prendi la 2ª uscita" stays as it is
  let s = text;
  if (m.road) s += " " + w.into(roadLabel(m.road, lang));
  if (near && m.mark) s = w.at(m.mark) + ", " + s.charAt(0).toLowerCase() + s.slice(1);
  return s;
}
