/*
 * giri.mjs - pure helpers for the "Giri consigliati" pipeline (scripts/build_giri.mjs).
 * Tested in test/giri.test.mjs. No network, no file system.
 *
 * A giro in data/giri/catalogo.json is a DEFINITION: a start, ordered via-points and the source's own
 * numbers. The pipeline turns it into our own track (BRouter), checks it against the source, and tells
 * in which months and seasons it is worth riding from the real temperatures at its highest point.
 */

export const STAGIONI = { inverno: [11, 0, 1], primavera: [2, 3, 4], estate: [5, 6, 7], autunno: [8, 9, 10] };   // month index 0 = January
export const MESI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];

/* Rules for a good riding month (Rick 28/11/2026: "in base alla stagione, alle temperature").
   tTopMin: mean daily max at the highest point; below it the descent is cold and snow is possible.
   tStartMax: mean daily max at the start; above it the valley is an oven.
   Rain is NOT a criterion: ERA5 counts 20-25 "wet days" a month in the Alps in summer (drizzle and afternoon
   storms), which failed every summer ride in the first run (28/11/2026). The app's forecast handles the day's rain.
   High passes close for snow whatever the temperature says: CLOSED gives the months they are usually shut. */
export const RULES = { tTopMin: 8, tTopMax: 27, tStartMax: 31 };
export const CLOSED = [
  { from: 2000, months: [10, 11, 0, 1, 2, 3, 4] },   // >= 2000 m: November-May (Stelvio, Gavia, Iseran open late May/June)
  { from: 1700, months: [11, 0, 1, 2, 3] },            // 1700-2000 m: December-April
];

/* months[i] = { tTop, tStart } (means over the climate years; rain is ignored, see RULES); returns 12 booleans + why each month fails */
export function goodMonths(months, quotaMax = 0, rules = RULES) {
  const closed = new Set((CLOSED.find((c) => quotaMax >= c.from) || { months: [] }).months);
  return months.map((m, i) => {
    if (!m || m.tTop == null) return { ok: false, why: "dati" };
    if (closed.has(i)) return { ok: false, why: "chiuso" };
    if (m.tTop < rules.tTopMin) return { ok: false, why: "freddo" };
    if (m.tTop > rules.tTopMax || (m.tStart != null && m.tStart > rules.tStartMax)) return { ok: false, why: "caldo" };
    return { ok: true, why: null };
  });
}

/* "ideale" = all three months good, "buona" = two of three, null otherwise */
export function seasons(good) {
  const out = {};
  for (const [s, ms] of Object.entries(STAGIONI)) {
    const n = ms.filter((i) => good[i] && good[i].ok).length;
    out[s] = n === 3 ? "ideale" : n === 2 ? "buona" : null;
  }
  return out;
}

/* How hard a giro is, from km and gain (Rick 28/11/2026: "molte volte le persone cercano anche giri facili").
   facile: an easy morning, little climbing; medio: a proper ride; impegnativo: a long day with real climbs;
   epico: a granfondo day. Gain per km weighs as much as length: 40 km with 1000 m is not easy. */
export const LIVELLI = ["facile", "medio", "impegnativo", "epico"];
export function livello(km, disl) {
  if (!(km > 0)) return null;
  const d = disl > 0 ? disl : 0;
  if (d >= 3000 || km >= 170 || (d >= 2500 && km >= 120)) return "epico";
  if (d >= 1500 || km >= 110) return "impegnativo";
  if (d <= 650 && km <= 80 && d / km <= 12) return "facile";
  return "medio";
}

/* our km vs the source's: within 12% (or 3 km on short rides) is the same ride */
export function kmCheck(km, kmFonte) {
  if (!(km > 0) || !(kmFonte > 0)) return null;
  const diff = Math.abs(km - kmFonte);
  return diff <= Math.max(3, kmFonte * 0.12) ? "ok" : "da_verificare";
}

/* the stops to send to the router: anello closes on the start, andata-ritorno goes back the same way */
export function routeStops(start, via, forma) {
  const s = [start, ...via];
  if (forma === "anello") s.push(start);
  else if (forma === "andata-ritorno") s.push(...via.slice(0, -1).reverse(), start);
  return s;
}

export function norm(s) {
  return String(s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/['’`]/g, " ").replace(/\b(passo|colle|col|coll|port|puerto|pass|joch|sella|forcella|valico|alto|pujada|montee|monte)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ").trim();
}

export function havKm(a, b) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad, dLon = (b[1] - a[1]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/* A via-point name against our own climbs (passes have better coordinates than a geocoder's "village" guess).
   Only a full normalized match, and only near the start: "San Pellegrino" must not jump across Italy. */
export function matchClimb(name, climbs, near, maxKm = 90) {
  const k = norm(name);
  if (!k || k.length < 4) return null;
  let best = null;
  for (const c of climbs) {
    if (norm(c.name) !== k) continue;
    const d = near ? havKm(near, [c.lat, c.lon]) : 0;
    if (d > maxKm) continue;
    if (!best || d < best.d) best = { lat: c.lat, lon: c.lon, ele: c.ele ?? null, d, src: "salite" };
  }
  return best;
}

/* keep a point every `stepM` metres along the track (the app redraws it, the file stays small) */
export function thin(track, stepM = 80) {
  if (!track.length) return [];
  const out = [track[0]];
  let acc = 0;
  for (let i = 1; i < track.length; i++) {
    acc += havKm(track[i - 1], track[i]) * 1000;
    if (acc >= stepM || i === track.length - 1) { out.push(track[i]); acc = 0; }
  }
  return out.map((p) => [Math.round(p[0] * 1e5) / 1e5, Math.round(p[1] * 1e5) / 1e5, p[2] == null ? null : Math.round(p[2])]);
}

/* monthly means from Open-Meteo daily arrays (time[], temperature_2m_max[], precipitation_sum[]) */
export function monthlyClimate(daily) {
  const acc = Array.from({ length: 12 }, () => ({ t: 0, n: 0, wet: 0, years: new Set() }));
  const time = daily?.time || [];
  for (let i = 0; i < time.length; i++) {
    const t = daily.temperature_2m_max?.[i], p = daily.precipitation_sum?.[i];
    if (t == null) continue;
    const m = +time[i].slice(5, 7) - 1, y = time[i].slice(0, 4);
    acc[m].t += t; acc[m].n++; acc[m].years.add(y);
    if (p != null && p >= 1) acc[m].wet++;
  }
  return acc.map((a) => a.n ? { tmax: Math.round((a.t / a.n) * 10) / 10, rain: Math.round((a.wet / a.years.size) * 10) / 10 } : null);
}

export function validateCatalog(doc) {
  const errs = [], ids = new Set();
  for (const g of doc.giri || []) {
    if (!g.id || ids.has(g.id)) errs.push(`id mancante o doppio: ${g.id}`);
    ids.add(g.id);
    if (!g.nome) errs.push(`${g.id}: nome mancante`);
    if (!g.fonte || !g.fonte.tipo || !g.fonte.nome) errs.push(`${g.id}: fonte mancante`);
    // punti: the route as ordered [lat, lon] points read from the source's own map (Visit Trentino, 29/11/2026);
    // our router traces between them, no geocoding of names. Without punti: partenza + passaggi, geocoded.
    if (g.punti !== undefined) {
      const ok = Array.isArray(g.punti) && g.punti.length >= 2 && g.punti.length <= 30
        && g.punti.every((p) => Array.isArray(p) && p.length === 2 && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180 && p.every(Number.isFinite));
      if (!ok) errs.push(`${g.id}: punti non validi (2-30 coppie [lat, lon])`);
    } else if (g.stato === "da_tracciare" && (!g.partenza || !(g.passaggi || []).length)) errs.push(`${g.id}: da tracciare senza partenza o passaggi`);
    if (!["anello", "lineare", "andata-ritorno", "da_definire"].includes(g.forma)) errs.push(`${g.id}: forma ${g.forma}`);
    if (!["strada", "gravel"].includes(g.tipo)) errs.push(`${g.id}: tipo ${g.tipo}`);
    if (g.fonte?.tipo === "giro_di_rick" && (g.fonte.url || /strava\.com/i.test(JSON.stringify(g)))) errs.push(`${g.id}: un giro di Rick non deve puntare al suo Strava`);
  }
  return errs;
}

/* climbs a giro rides over (Rick 13/12/2026: in a climb's card, the giri that take it). A climb counts when our
   track passes within `r` m of its top at about its height (dz m): the road over the top, not a valley below it.
   climbs: [{ id, lat, lon, ele }]; track: [[lat, lon, ele], ...]. Grid of 0.01 deg cells: no scan of all climbs. */
export function climbGrid(climbs) {
  const g = new Map(), key = (la, lo) => `${Math.floor(la * 100)}|${Math.floor(lo * 100)}`;
  for (const c of climbs) { if (!Number.isFinite(c.lat) || !Number.isFinite(c.lon)) continue; const k = key(c.lat, c.lon); if (!g.has(k)) g.set(k, []); g.get(k).push(c); }
  return { g, key };
}
export function climbsOnTrack(track, grid, r = 150, dz = 80) {
  const hit = new Set();
  for (const [la, lo, e] of track || []) {
    const cy = Math.floor(la * 100), cx = Math.floor(lo * 100);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      for (const c of grid.g.get(`${cy + dy}|${cx + dx}`) || []) {
        if (hit.has(c.id) || havKm([la, lo], [c.lat, c.lon]) * 1000 > r) continue;
        if (Number.isFinite(e) && Number.isFinite(c.ele) && Math.abs(e - c.ele) > dz) continue;
        hit.add(c.id);
      }
    }
  }
  return [...hit];
}
