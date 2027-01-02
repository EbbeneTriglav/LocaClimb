/*
 * route.mjs - the v2 route builder ("Il tuo giro"): pure helpers, tested in test/v2-route.test.mjs.
 * Routing is BRouter (same server and profiles as the classic app, js/routebuilder.js), with
 * OSRM as a geometry-only fallback. Nothing here touches the DOM or the map.
 */
import { havKm, speedKmh, vamFor, gradeColor, GRADE_STOPS } from "./climb.mjs?v=136";

export const BROUTER = "https://brouter.de/brouter";
export const PROFILES = [["fastbike", "Solo asfalto"], ["safety", "Più ciclabili"], ["trekking", "Anche sterrato"], ["shortest", "Più corto"]];
export const MAX_STOPS = 30;

export function brouterUrl(stops, profile = "fastbike") {
  const ll = stops.map((s) => (+s.lon).toFixed(5) + "," + (+s.lat).toFixed(5)).join("|");
  return `${BROUTER}?lonlats=${ll}&profile=${encodeURIComponent(profile)}&alternativeidx=0&format=geojson&timode=2`;   // timode: turn hints (lib/nav.mjs)
}
/* OSRM with OpenStreetMap's own bike and foot networks (FOSSGIS): a third of a second, geometry only. It draws the first
   line while BRouter works, and tells where the nearest road of every stop is */
export function osrmUrl(stops, foot = false) {
  return "https://routing.openstreetmap.de/routed-" + (foot ? "foot" : "bike") + "/route/v1/driving/" + stops.map((s) => (+s.lon).toFixed(5) + "," + (+s.lat).toFixed(5)).join(";") + "?overview=full&geometries=geojson";
}

/* A stop on a pedestrian square or a private yard sits on an "island" of BRouter's bike graph: the whole route
   fails (Rick 28/11/2026, Garda: start and finish on the lakefront, the Giro fell back to OSRM, no heights).
   BRouter names the stop only for a target ("target island detected for section 10" = the stop after section 10);
   a start island comes back as "no track found at pass=0". OSRM's route already snaps every stop to the nearest
   road (waypoints[i].location, distance in m): those are the positions to try. */
export function islandStop(msg) {
  const m = /target island detected for section (\d+)/.exec(String(msg || ""));
  return m ? +m[1] + 1 : -1;
}
export function osrmSnaps(j) {
  const w = j && Array.isArray(j.waypoints) ? j.waypoints : [];
  return w.map((p) => (p && Array.isArray(p.location) ? { lat: +p.location[1].toFixed(5), lon: +p.location[0].toFixed(5), d: Math.round(+p.distance || 0) } : null));
}
export const SNAP_MIN_M = 15, SNAP_MAX_M = 400;
/* the next stop to move onto its road: the one BRouter named, else the unmoved stop farthest from a road.
   Never more than SNAP_MAX_M (a stop on a mountain hut path must not jump to another valley). -1 = nothing left */
export function nextSnap(msg, snaps, moved = []) {
  const ok = (i) => i >= 0 && snaps[i] && !moved.includes(i) && snaps[i].d <= SNAP_MAX_M;
  const named = islandStop(msg);
  if (named >= 0) return ok(named) ? named : -1;
  let best = -1;
  snaps.forEach((s, i) => { if (ok(i) && s.d >= SNAP_MIN_M && (best < 0 || s.d > snaps[best].d)) best = i; });
  return best;
}

/* The standard BRouter profiles do not report tunnel=yes in the WayTags (only the tags a profile uses are kept).
   A copy of the profile with one dummy rule that reads the tag does: it is uploaded once (POST /profile ->
   "custom_<n>") and used instead of the base profile; if the upload or the custom route fails the base one is used. */
/* our own copies in v2/brf/ (30/12/2026). They came from BRouter's GitHub at every session until a new tag there, unknown to
   brouter.de, made it refuse every copy: no tunnels, and "Più ciclabili" was silently the same as "Solo asfalto" */
export function profileSrcUrl(base) { return new URL("../brf/" + encodeURIComponent(base) + ".brf", import.meta.url).href; }
export function patchProfile(brf) {
  if (!/---context:way/.test(brf) || /lr_tunnel/.test(brf)) return brf;
  return brf.replace(/(---context:way[^\n]*\n)/, "$1assign lr_tunnel = if tunnel=yes then 1 else 0\n");
}
/* "Più ciclabili" for a ROAD bike (Rick 18/11/2026: Milano -> Valcava went up a 20% hiking path). The server
   profile "safety" is a trekking profile: quiet ways first, gravel and paths allowed. There is no safety.brf in
   PROFILE_SRC, so the tunnel copy never existed and the server profile was used as is. Now "safety" = fastbike
   (asphalt) tuned for quiet roads: traffic counts fully, paved cycleways and designated bike paths are cheaper than
   the road (BRouter wants costfactor >= 1), untagged ones cost a little more, gravel/dirt cost like a long detour,
   and gradients above 10% cost extra. Checked on brouter.de 18/11 (max gradient over 200 m, off-road metres):
   Milano -> Valcava: server safety 33.7% max with 4.4 km of track and 1.7 km of path/ground -> 17.6%, no path/track;
   Lecco -> Ghisallo 43.8% (2.9 km of path) -> 11.6%; Bergamo -> Selvino 9.9%, no off-road. */
export const ROAD_SAFETY_BASE = "fastbike";
export function roadSafetyProfile(brf) {
  if (!/---context:way/.test(brf) || /LocaRide road-safety/.test(brf)) return brf;
  const rules = [
    [/(assign consider_traffic\s*=\s*)[0-9.]+/, "$1" + "1"],
    // climbing above 10% costs extra: the road with hairpins beats the 20-40% shortcut (Selvino: 27% -> 10%)
    [/(assign uphillcost\s*=\s*)0\b/, "$1" + "80"],
    [/(assign uphillcutoff\s*=\s*)1\.5/, "$1" + "10"],
    [/(switch\s+or highway=primary highway=primary_link\s+)1\.2/, "$1" + "1.5"],
    [/(switch\s+highway=cycleway\s+)1\.3/, "$1" + "switch isunpaved 12 switch ispaved 1.0 1.15"],
    [/(switch tracktype=grade2 )switch isunpaved 10 3/, "$1" + "switch isunpaved 20 6"],
    [/(switch tracktype=grade3 )10\.0/, "$1" + "25.0"],
    [/(switch tracktype=grade4 )20\.0/, "$1" + "40.0"],
    [/(switch tracktype=grade5 )30\.0/, "$1" + "60.0"],
    [/(switch or bicycle=designated bicycle_road=yes )switch isunpaved 3 1\.2/, "$1" + "switch isunpaved 15 switch ispaved 1.0 1.6"],
    [/switch ispaved 2\.0 switch isunpaved 15\.0 5\.0/, "switch ispaved 2.0 switch isunpaved 30.0 12.0"]
  ];
  let out = brf;
  for (const [re, to] of rules) { if (!re.test(out)) return null; out = out.replace(re, to); }   // upstream changed: do not guess
  return out.replace(/(---context:global[^\n]*\n)/, "$1# LocaRide road-safety (v2/lib/route.mjs roadSafetyProfile)\n");
}
/* the server profile when the custom upload fails */
export function serverProfile(p) { return p === "safety" ? ROAD_SAFETY_BASE : p; }
const CYCLE = /(^| )highway=cycleway( |$)|(^| )cycleway(:both|:right|:left)?=(lane|track|opposite_lane|opposite_track)( |$)/;
const TUNNEL = /(^| )tunnel=(yes|building_passage|avalanche_protector)( |$)/;

/* OSM way tags -> surface class (as the classic app's surfCat) */
export function surfCat(wt) {
  const s = (/surface=([a-z_]+)/.exec(wt) || [])[1] || "", hw = (/highway=([a-z_]+)/.exec(wt) || [])[1] || "";
  if (["asphalt", "paved", "concrete", "paving_stones"].includes(s)) return "asfalto";
  if (["compacted", "fine_gravel", "gravel", "unpaved"].includes(s) || hw === "track") return "sterrato";
  if (["ground", "dirt", "grass", "sand", "mud"].includes(s)) return "naturale";
  if (s) return "altro";
  if (hw === "path" || hw === "footway") return "naturale";
  return "asfalto";
}

/* BRouter geojson -> { track: [[lat, lon, ele]], km, gain, surf: { asfalto: m, ... } | null, segs: [{ from, to, cat }] (m) } */
export function parseBrouter(j) {
  const f = j && j.features && j.features[0];
  if (!f || !f.geometry || !(f.geometry.coordinates || []).length) return null;
  const track = f.geometry.coordinates.map((c) => [c[1], c[0], c[2] != null ? Math.round(c[2]) : null]);
  const pr = f.properties || {};
  const km = pr["track-length"] ? +pr["track-length"] / 1000 : trackKm(track);
  const gain = pr["filtered ascend"] != null ? Math.round(+pr["filtered ascend"]) : ascent(track);
  const segs = [], surf = {}, tunnels = [];
  let cyc = 0;
  const msgs = pr.messages;
  if (Array.isArray(msgs) && msgs.length > 1) {
    const di = msgs[0].indexOf("Distance"), wi = msgs[0].indexOf("WayTags");
    let cum = 0;
    if (di >= 0 && wi >= 0) for (const row of msgs.slice(1)) {
      const wt = row[wi] || "", d = parseFloat(row[di]) || 0, cat = surfCat(wt);
      surf[cat] = (surf[cat] || 0) + d; segs.push({ from: cum, to: cum + d, cat });
      if (TUNNEL.test(wt)) { const l = tunnels[tunnels.length - 1]; if (l && cum - l.to < 30) l.to = cum + d; else tunnels.push({ from: cum, to: cum + d }); }
      if (CYCLE.test(wt)) cyc += d;
      cum += d;
    }
  }
  return { track, km, gain, surf: segs.length ? surf : null, segs, tunnels, cycM: Math.round(cyc), hints: Array.isArray(pr.voicehints) ? pr.voicehints : [] };
}

/* a stretch between two stops too long for brouter.de (it kills the search when the server is busy): from LONG_KM in a
   straight line it is asked in pieces of about CUT_KM, cut along the OSRM line. Measured 30/12/2026: Milano -> Stelvio 222 km
   in 5 s instead of no heights, pieces that meet within 60 m of double road */
export const LONG_KM = 55, CUT_KM = 40;
export function isLong(a, b) { return havKm(+a.lat, +a.lon, +b.lat, +b.lon) >= LONG_KM; }
export function cutPoints(line, piece = CUT_KM) {
  const cum = [0]; for (let i = 1; i < (line || []).length; i++) cum.push(cum[i - 1] + havKm(...line[i - 1], ...line[i]));
  const km = cum[cum.length - 1], n = Math.round(km / piece), out = [];
  for (let k = 1, i = 0; k < n; k++) { while (cum[i] < km * k / n) i++; out.push({ lat: line[i][0], lon: line[i][1] }); }
  return out;
}
/* One request per stretch between two stops instead of one for the whole ride (30/12/2026): moving a stop asks again only for
   its own stretches, and a long ride is no longer dropped by the server. Same line, same turns, same metres as the whole
   (Stelvio loop: 99.54 km both ways, +3227 / +3230 m) */
export function legKey(a, b, profile) { return [a.lat, a.lon, b.lat, b.lon].map((x) => (+x).toFixed(5)).join(",") + "|" + profile; }
export function joinLegs(legs) {
  if (legs.length === 1) return legs[0];
  const out = { track: [], km: 0, gain: 0, surf: null, segs: [], tunnels: [], cycM: 0, hints: [] };
  let m = 0;                                                              // metres so far, as the stretches count them
  for (const l of legs) {
    const at = out.track.length ? out.track.length - 1 : 0;              // the last point of one is the first of the next
    out.track.push(...(at ? l.track.slice(1) : l.track));
    for (const h of l.hints || []) out.hints.push([h[0] + at, ...h.slice(1)]);
    for (const s of l.segs || []) out.segs.push({ ...s, from: s.from + m, to: s.to + m });
    for (const t of l.tunnels || []) { const p = out.tunnels[out.tunnels.length - 1], a = t.from + m, b = t.to + m; if (p && a - p.to < 30) p.to = b; else out.tunnels.push({ from: a, to: b }); }
    if (l.surf) { out.surf = out.surf || {}; for (const [k, v] of Object.entries(l.surf)) out.surf[k] = (out.surf[k] || 0) + v; }
    out.km += l.km; out.gain += l.gain || 0; out.cycM += l.cycM || 0;
    m += l.segs && l.segs.length ? l.segs[l.segs.length - 1].to : l.km * 1000;
  }
  return out;
}

/* tunnels (m, along the route) -> what the Giro says: count, total, the longest, the list in km */
export function tunnelSummary(tunnels) {
  const list = (tunnels || []).map((t) => ({ km: t.from / 1000, m: Math.round(t.to - t.from) })).filter((t) => t.m >= 15);
  if (!list.length) return null;
  const long = list.reduce((a, b) => (b.m > a.m ? b : a));
  return { n: list.length, m: list.reduce((a, b) => a + b.m, 0), long, list };
}
/* tunnel stretches as map lines */
export function tunnelFeatures(track, tunnels) {
  if (!tunnels || !tunnels.length) return [];
  const c = cumKm(track).map((x) => x * 1000), out = [];
  for (const t of tunnels) {
    const coords = [];
    for (let i = 0; i < track.length; i++) if (c[i] >= t.from - 1 && c[i] <= t.to + 1) coords.push([track[i][1], track[i][0]]);
    if (coords.length > 1) out.push({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: coords } });
  }
  return out;
}

export function trackKm(t) { let d = 0; for (let i = 1; i < t.length; i++) d += havKm(t[i - 1][0], t[i - 1][1], t[i][0], t[i][1]); return d; }
/* ascent with a 3 m hysteresis, so DEM noise on the flat does not add up */
export function ascent(t) {
  let a = 0, ref = null;
  for (const q of t) {
    if (q[2] == null) continue;
    if (ref == null) { ref = q[2]; continue; }
    if (q[2] > ref + 3) { a += q[2] - ref; ref = q[2]; } else if (q[2] < ref - 3) ref = q[2];
  }
  return Math.round(a);
}
export function cumKm(t) { const c = [0]; for (let i = 1; i < t.length; i++) c.push(c[i - 1] + havKm(t[i - 1][0], t[i - 1][1], t[i][0], t[i][1])); return c; }

/* the route as a "side" with an even-distance profile (n samples), so the climb helpers
   (profileShapes, kmTable...) draw it: elevSource marks it as evenly spaced */
export function asSide(track, n = 300) {
  const c = cumKm(track), L = c[c.length - 1] || 0;
  if (track.length < 2 || !(L > 0)) return null;
  const prof = [], pts = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1) * L;
    while (j < c.length - 2 && c[j + 1] < x) j++;
    const span = c[j + 1] - c[j], k = span > 0 ? (x - c[j]) / span : 0;
    const a = track[j], b = track[j + 1];
    const e = a[2] != null && b[2] != null ? a[2] + (b[2] - a[2]) * k : (a[2] ?? b[2]);
    prof.push(e != null ? Math.round(e) : null);
    pts.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
  }
  fillNulls(prof);
  return { track: pts, elevationProfile: prof, distance_km: L, elevSource: "route" };
}
function fillNulls(a) {
  let last = null;
  for (let i = 0; i < a.length; i++) if (a[i] == null) a[i] = last; else last = a[i];
  let next = null;
  for (let i = a.length - 1; i >= 0; i--) if (a[i] == null) a[i] = next; else next = a[i];
  for (let i = 0; i < a.length; i++) if (a[i] == null) a[i] = 0;
}

/* minutes from the start to each sample of an asSide() route, at this W/kg (same speed model as
   the climb times: VAM on the way up, capped descents, flat speed from the rider's VAM) */
export function etaMinutes(side, wkg = 3) {
  const p = side.elevationProfile, n = p.length, step = side.distance_km / (n - 1);
  // gradient over ~500 m around each step: point heights from the router come in 1 m steps and
  // in small stairs, and a sample-to-sample gradient would turn them into fake walls and flats
  const flat = vamFor(wkg, 7) / 34, k = Math.max(1, Math.round(0.25 / step)), out = [0];
  for (let i = 1; i < n; i++) {
    const a = Math.max(0, i - 1 - k + 1), b = Math.min(n - 1, i + k - 1), g = (p[b] - p[a]) / ((b - a) * step * 1000);
    out.push(out[i - 1] + step / speedKmh(g, flat) * 60);
  }
  return out;
}

/* climbs whose summit is within maxKm of the route -> [{ c, km, m }] in riding order */
export function climbsOnRoute(track, climbs, maxKm = 0.25) {
  if (track.length < 2) return [];
  const c = cumKm(track);
  let la0 = 90, la1 = -90, lo0 = 180, lo1 = -180;
  for (const q of track) { la0 = Math.min(la0, q[0]); la1 = Math.max(la1, q[0]); lo0 = Math.min(lo0, q[1]); lo1 = Math.max(lo1, q[1]); }
  const pad = 0.01, out = [];
  for (const p of climbs) {
    if (!(p.lat >= la0 - pad && p.lat <= la1 + pad && p.lon >= lo0 - pad && p.lon <= lo1 + pad)) continue;
    let bd = Infinity, bi = 0;
    for (let i = 0; i < track.length; i++) { const d = havKm(p.lat, p.lon, track[i][0], track[i][1]); if (d < bd) { bd = d; bi = i; } }
    if (bd <= maxKm) out.push({ c: p, km: c[bi], m: Math.round(bd * 1000) });
  }
  return out.sort((a, b) => a.km - b.km);
}

/* colored line: one feature per run of samples in the same gradient color */
export function routeFeatures(side) {
  const t = side.track, p = side.elevationProfile, step = side.distance_km / (p.length - 1), out = [];
  let cur = null;
  for (let i = 1; i < t.length; i++) {
    const g = (p[i] - p[i - 1]) / (step * 10), col = gradeColor(g);
    if (!cur || cur.properties.c !== col) {
      cur = { type: "Feature", properties: { c: col }, geometry: { type: "LineString", coordinates: [[t[i - 1][1], t[i - 1][0]]] } };
      out.push(cur);
    }
    cur.geometry.coordinates.push([t[i][1], t[i][0]]);
  }
  return out;
}
/* --- the ride line on the map: two colour scales (up / down) and steep, twisty descents ---
   The map line is sampled every 25 m (asSide with 300 samples is one point every 400 m on a long ride,
   and a 300 m wall vanished in the average). Up: the climb scale from 4%; flat (-4..4%): white;
   down: three blues. Grade over 200 m for the colour, over 500 m for the warnings. */
export const UP_STOPS = GRADE_STOPS.slice(1);
export const FLAT_COLOR = "#FFFFFF";
export const DOWN_STOPS = [{ min: -7, color: "#8FD3FF", label: "4–7" }, { min: -10, color: "#2F7CF6", label: "7–10" }, { min: -Infinity, color: "#1B2A8A", label: "10+" }];
export function rideColor(g) {
  if (g >= 4) { for (const s of UP_STOPS) if (g < s.max) return s.color; return UP_STOPS[UP_STOPS.length - 1].color; }
  if (g > -4) return FLAT_COLOR;
  for (const s of DOWN_STOPS) if (g > s.min) return s.color;
  return DOWN_STOPS[DOWN_STOPS.length - 1].color;
}
const bearingDeg = (a, b) => {
  const r = Math.PI / 180, y = Math.sin((b[1] - a[1]) * r) * Math.cos(b[0] * r);
  const x = Math.cos(a[0] * r) * Math.sin(b[0] * r) - Math.sin(a[0] * r) * Math.cos(b[0] * r) * Math.cos((b[1] - a[1]) * r);
  return Math.atan2(y, x) / r;
};
const wrap180 = (d) => ((d + 540) % 360) - 180;
/* track -> { side (25 m samples), step, g (grade % over 200 m), g5 (over 500 m), turn (degrees of heading change in 500 m) } */
export function rideProfile(track) {
  const L = trackKm(track || []);
  if (!(L > 0)) return null;
  const n = Math.min(8000, Math.max(50, Math.round(L / 0.025))), side = asSide(track, n);
  if (!side) return null;
  const p = side.elevationProfile, t = side.track, step = side.distance_km / (n - 1);
  const grade = (half) => { const k = Math.max(1, Math.round(half / step)); return p.map((_, i) => { const a = Math.max(0, i - k), b = Math.min(n - 1, i + k); return (p[b] - p[a]) / ((b - a) * step * 10); }); };
  const tu = [0]; for (let i = 1; i < n - 1; i++) tu.push(Math.abs(wrap180(bearingDeg(t[i], t[i + 1]) - bearingDeg(t[i - 1], t[i])))); tu.push(0);
  const kw = Math.max(1, Math.round(0.25 / step)), cs = [0]; for (const x of tu) cs.push(cs[cs.length - 1] + x);
  return { side, step, g: grade(0.1), g5: grade(0.25), turn: tu.map((_, i) => cs[Math.min(n, i + kw + 1)] - cs[Math.max(0, i - kw)]) };
}
/* colour per sample; a gentle run shorter than minKm takes the gentle colour next to it (no barcode),
   a run at 7%+ up or down always stays (a short wall must remain visible) */
const KEEP = new Set([...UP_STOPS.slice(1), ...DOWN_STOPS.slice(1)].map((s) => s.color));
export function rideColors(rp, minKm = 0.15) {
  const c = rp.g.map(rideColor), min = Math.max(1, Math.round(minKm / rp.step));
  for (let i = 0; i < c.length;) {
    let j = i; while (j < c.length && c[j] === c[i]) j++;
    if (j - i < min && i > 0 && !KEEP.has(c[i])) {
      const to = !KEEP.has(c[i - 1]) ? c[i - 1] : j < c.length && !KEEP.has(c[j]) ? c[j] : null;   // never paint a gentle bit as steep
      if (to) for (let k = i; k < j; k++) c[k] = to;
    }
    i = j;
  }
  return c;
}
export function rideFeatures(rp) {
  const t = rp.side.track, c = rideColors(rp), out = [];
  let cur = null;
  for (let i = 1; i < t.length; i++) {
    if (!cur || cur.properties.c !== c[i]) { cur = { type: "Feature", properties: { c: c[i] }, geometry: { type: "LineString", coordinates: [[t[i - 1][1], t[i - 1][0]]] } }; out.push(cur); }
    cur.geometry.coordinates.push([t[i][1], t[i][0]]);
  }
  return out;
}
/* steep AND twisty descents: 500 m windows steeper than -9% with at least 200 degrees of turning
   (about one hairpin), runs of 400 m+, merged when less than 3 km apart (one warning per descent).
   stops (optional): index of the last stop before each descent, as "after". */
export function riskyDescents(rp, stops = [], o = {}) {
  if (!rp) return [];
  const { g, g5, turn, step, side } = rp, n = g.length, p = side.elevationProfile, t = side.track;
  const steep = o.steep != null ? o.steep : -9, curvy = o.curvy != null ? o.curvy : 200, kw = Math.max(1, Math.round(0.25 / step));
  const runs = []; let cur = null;
  for (let i = 0; i < n; i++) if (g5[i] <= steep && turn[i] >= curvy) { if (cur && (i - cur.b) * step <= 0.3) cur.b = i; else runs.push(cur = { a: i, b: i }); }
  const merged = [];
  for (const r of runs) {
    if ((r.b - r.a) * step < 0.4) continue;
    const a = Math.max(0, r.a - kw), b = Math.min(n - 1, r.b + kw), m = merged[merged.length - 1];
    if (m && (a - m.b) * step <= 3) m.b = Math.max(m.b, b); else merged.push({ a, b });
  }
  let from = 0;
  const at = stops.map((q) => { let bi = from, bd = Infinity; for (let i = from; i < n; i++) { const d = (t[i][0] - q.lat) ** 2 + (t[i][1] - q.lon) ** 2; if (d < bd) { bd = d; bi = i; } } return (from = bi); });
  return merged.map(({ a, b }) => {
    const km = (b - a) * step;
    let after = -1; at.forEach((i, j) => { if (i <= a + Math.round(1 / step)) after = j; });
    return { a, b, fromKm: a * step, toKm: b * step, km, avg: (p[b] - p[a]) / (km * 10), max: Math.min(...g.slice(a, b + 1)), after };
  });
}
export function riskyFeatures(rp, risky) {
  const t = rp.side.track;
  return risky.map((r) => ({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: t.slice(r.a, r.b + 1).map((q) => [q[1], q[0]]) } }));
}
/* the stretches that are not tarmac, as lines (for a dashed overlay) */
export function surfaceFeatures(track, segs) {
  if (!segs || !segs.length) return [];
  const c = cumKm(track).map((x) => x * 1000), out = [];
  for (const s of segs) {
    if (s.cat === "asfalto") continue;
    const coords = [];
    for (let i = 0; i < track.length; i++) if (c[i] >= s.from && c[i] <= s.to) coords.push([track[i][1], track[i][0]]);
    if (coords.length > 1) out.push({ type: "Feature", properties: { cat: s.cat }, geometry: { type: "LineString", coordinates: coords } });
  }
  return out;
}
/* surface shares in % (rounded, the largest first) */
export function surfaceShares(surf) {
  if (!surf) return [];
  const tot = Object.values(surf).reduce((a, b) => a + b, 0) || 1;
  return Object.entries(surf).map(([k, m]) => ({ k, pct: Math.round(m / tot * 100) })).filter((x) => x.pct > 0).sort((a, b) => b.pct - a.pct);
}

/* ---------------------------------------------------------------- drag the line (Google Maps style, 24/11/2026)
   Press on the route, drag, release: a new via point there, between the two stops around the pressed spot. */
const flatD2 = (aLat, aLon, bLat, bLon) => { const x = (bLon - aLon) * Math.cos(aLat * Math.PI / 180); return x * x + (bLat - aLat) ** 2; };
/* index of the track point nearest to (lat, lon), from index `from` on */
export function nearestIdx(track, lat, lon, from = 0) {
  let b = -1, bd = Infinity;
  for (let i = Math.max(0, from); i < track.length; i++) { const d = flatD2(lat, lon, track[i][0], track[i][1]); if (d < bd) { bd = d; b = i; } }
  return b;
}
/* index of each stop on the track, searched forward (a loop passes near its start twice); a stop takes the FIRST
   point within 60 m of its nearest one, so an out-and-back does not jump to the way back */
export function stopIndexes(track, stops) {
  const out = []; let from = 0;
  for (let s = 0; s < stops.length; s++) {
    if (s === stops.length - 1) { out.push(track.length - 1); break; }
    const k = nearestIdx(track, stops[s].lat, stops[s].lon, from);
    const lim = Math.max(flatD2(stops[s].lat, stops[s].lon, track[k][0], track[k][1]) * 1.2, (0.06 / 111) ** 2);
    let f = k; for (let i = from; i < k; i++) if (flatD2(stops[s].lat, stops[s].lon, track[i][0], track[i][1]) <= lim) { f = i; break; }
    out.push(s === 0 ? 0 : f); from = s === 0 ? 0 : f;
  }
  return out;
}
/* where a via point pressed at track index k goes in the stop list: right after the last stop at or before k */
export function insertPos(idx, k) {
  let p = 1;
  for (let i = 1; i < idx.length - 1; i++) if (idx[i] <= k) p = i + 1;
  return Math.min(p, Math.max(1, idx.length - 1));
}

/* stops <-> "lat,lon,name;..." for the shareable #/giro?p=... link */
export function encodeStops(stops) {
  return stops.map((s) => (+s.lat).toFixed(5) + "," + (+s.lon).toFixed(5) + (s.id ? "," + encodeURIComponent(s.id) : "")).join(";");
}
export function decodeStops(str) {
  const out = [];
  for (const part of String(str || "").split(";").slice(0, MAX_STOPS)) {
    const [la, lo, id] = part.split(",");
    const lat = +la, lon = +lo;
    if (isFinite(lat) && isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && la !== "" && lo !== "") out.push({ lat, lon, id: id ? decodeURIComponent(id) : null });
  }
  return out;
}

const xmlEsc = (s) => String(s == null ? "" : s).replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" }[c]));
/* GPX with waypoints (summits, water...) before the track, as Garmin/Wahoo expect */
export function routeGpx(name, track, wpts = []) {
  const w = wpts.map((p) => `<wpt lat="${(+p.lat).toFixed(6)}" lon="${(+p.lon).toFixed(6)}">${p.ele != null ? `<ele>${Math.round(p.ele)}</ele>` : ""}<name>${xmlEsc(p.name)}</name>${p.sym ? `<sym>${xmlEsc(p.sym)}</sym>` : ""}</wpt>`).join("\n");
  const body = track.map((q) => `<trkpt lat="${(+q[0]).toFixed(6)}" lon="${(+q[1]).toFixed(6)}">${q[2] != null ? `<ele>${Math.round(q[2])}</ele>` : ""}</trkpt>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="LocaRide" xmlns="http://www.topografix.com/GPX/1/1">\n<metadata><name>${xmlEsc(name)}</name></metadata>\n${w}${w ? "\n" : ""}<trk><name>${xmlEsc(name)}</name><trkseg>\n${body}\n</trkseg></trk>\n</gpx>\n`;
}

/* index of the highest sample */
export function highestIdx(p) { let b = 0; for (let i = 1; i < p.length; i++) if (p[i] > p[b]) b = i; return b; }

/* ---------------------------------------------------------------- saved rides
   Same storage as the classic app (js/myrides.js), so a ride saved in one shows in the other:
   users/{uid}/routes/{auto} = { name, stops, track: "lat,lon,ele;...", pts, distKm, ascent, savedAt } */
export const MAX_TRACK_PTS = 6000;
export function fitTrack(t, max) {
  if (t.length <= max) return t.slice();
  const out = [], step = (t.length - 1) / (max - 1);
  for (let i = 0; i < max - 1; i++) out.push(t[Math.round(i * step)]);
  out.push(t[t.length - 1]);
  return out;
}
export function encodeTrack(t) { return t.map((q) => (+q[0]).toFixed(5) + "," + (+q[1]).toFixed(5) + "," + (q[2] == null ? "" : Math.round(q[2]))).join(";"); }
export function decodeTrack(s) {
  if (!s) return [];
  return String(s).split(";").map((p) => { const a = p.split(","); return [parseFloat(a[0]), parseFloat(a[1]), a[2] === "" || a[2] == null ? null : parseFloat(a[2])]; })
    .filter((q) => isFinite(q[0]) && isFinite(q[1]));
}
/* the document to store for the current ride (track resampled like the classic app) */
/* the turns next to a saved track, as text (Firestore takes no lists inside lists): "index,command,exit,angle;..." on the
   shorter track that is saved */
export function packHints(hints, len, n = len) {
  const k = (n - 1) / Math.max(1, len - 1);
  return (hints || []).slice(0, 2000).filter((h) => Array.isArray(h) && h[0] >= 0 && h[0] < len).map((h) => [Math.round(h[0] * k), h[1] | 0, h[2] | 0, Math.round(h[4] || 0)].join(",")).join(";");
}
export function readHints(s, n) {
  if (Array.isArray(s)) return s;
  return String(s || "").split(";").map((x) => x.split(",").map(Number)).filter((h) => h.length === 4 && h.every(Number.isFinite) && h[0] >= 0 && h[0] < n).map((h) => [h[0], h[1], h[2], 0, h[3]]);
}
export function rideDoc(name, stops, track, km, gain, now = Date.now(), hints = [], gpx = "") {
  let t = fitTrack(track, MAX_TRACK_PTS), enc = encodeTrack(t);
  if (enc.length > 900000) { t = fitTrack(track, 3000); enc = encodeTrack(t); }
  return {
    name: String(name || "Il mio giro").trim().slice(0, 80) || "Il mio giro",
    stops: stops.map((s) => ({ type: s.id ? "pass" : "point", name: String(s.name || "").slice(0, 80), lat: +s.lat, lon: +s.lon, elevation: s.elevation ?? null })),
    track: enc, pts: t.length, distKm: +(+km).toFixed(2), ascent: gain == null ? 0 : Math.round(gain), savedAt: now, ...(hints && hints.length ? { hints: packHints(hints, track.length, t.length) } : {}),
    ...(gpx ? { gpx: true, sport: gpx } : {})                                         // opened from a file: it opens again as it is, with its activity (v2/lib/gpxin.mjs)
  };
}

/* the ride kept on this device (Rick 29/12/2026): on the day it was touched it opens as it was; from the day after the
   Giro asks first. t = last change by the rider; a ride saved before v105 has no t and counts as old */
export function rideIsOld(t, now = Date.now()) {
  if (!(t > 0)) return true;
  const a = new Date(t), b = new Date(now);
  return a.getFullYear() !== b.getFullYear() || a.getMonth() !== b.getMonth() || a.getDate() !== b.getDate();
}
