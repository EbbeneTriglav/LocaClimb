/*
 * data.mjs - the climbs for v2, from the SAME data files as the classic app (nothing duplicated):
 *   data/osm_index.json    every climb, marker fields only (+ "f": its region file)
 *   data/osm_regions.json  the region files, in the order "f" refers to
 *   data/passes_data.js    the 24 curated passes (loaded by index.html as a classic script)
 *   data/curated_overrides.json  their sides rebuilt by the pipeline
 * Region files (1-14 MB, with tracks) are fetched only when a climb of that file is opened.
 *
 * Light start (26/12/2026): on a mid-range phone the full index (98k climbs, 21 MB) cost 5 s of parsing and merging, and
 * one Italian climb a 16 MB region file. At every deploy scripts/build_app_data.mjs writes data/app/ with that work done:
 *   index.json   the climbs in and around Europe, already merged, named and with their country
 *   world.json   the others, read only when needed (loadWorld)
 *   r/<f>-<k>.json   the region files cut into small pieces (shardOf)
 * Without data/app/ (local server, GitHub Pages) everything works as before from the full files.
 */
import { sameOrigin, newSidesFor, slugify, climbName, idInName, setClimbNames } from "./climb.mjs?v=135";
import { cleanSide } from "./profilefix.mjs?v=135";
import { passDifficulty } from "./difficulty.mjs?v=135";
import { nameMatch } from "./proposals.mjs?v=135";

const DATA = new URL("../../data/", import.meta.url).href;   // from this file, not the page: the page moved from /v2/ to /
const cache = new Map();          // region file -> Promise<Map(id -> record)>
let state = null;

const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/* "🛣️ Asfalto" -> "Asfalto": the classic app's labels start with an emoji */
export function cleanLabel(s) { return String(s || "").replace(/^[^\p{L}\p{N}]+/u, "").trim(); }

const getJson = (f, empty) => fetch(DATA + f, { cache: "no-cache" }).then((r) => { if (!r.ok) throw new Error(f + " " + r.status); return r.json(); })
  .catch((e) => { if (empty === undefined) throw e; return empty; });
let loading = null;
/* one load for everybody: the callers at start used to download and merge the index twice */
export function loadIndex() {
  if (state) return Promise.resolve(state);
  loading ||= readIndex().catch((e) => { loading = null; throw e; });
  return loading;
}
async function readIndex() {
  const [app, overrides] = await Promise.all([getJson("app/index.json", null), getJson("curated_overrides.json", {}),
    getJson("name_fixes.json", {}).then((o) => { FIXES = o || {}; })]);
  const curated = curatedClimbs(globalThis.PASSES_DATA || [], overrides);
  if (app && app.v === PACK_V) {
    for (const c of curated) { c.cc = "IT"; c.slug = (app.slugs || {})[c.id]; c.twins = (app.twins[c.id] || []).map(([id, fs]) => ({ id, fs })); }
    state = withIds({ climbs: curated.concat(unpackClimbs(app)), regions: app.regions, shards: app.shards, zones: app.zones, total: app.total, world: false });
  } else {
    const [idx, regions] = await Promise.all([getJson("osm_index.json"), getJson("osm_regions.json", [])]);
    const climbs = buildClimbs(idx, regions, curated);
    state = withIds({ climbs, regions, shards: null, zones: zoneCounts(climbs), total: climbs.length, world: true });
  }
  return state;
}
/* id -> climb. The ids merged into another marker (co, twins) lead to it too: an old or shared link must open
   the climb, not "Salita non trovata" (29/12/2026) */
export function climbIds(climbs) {
  const m = new Map(climbs.map((c) => [String(c.id), c]));
  for (const c of climbs) for (const o of [...(c.co || []), ...(c.twins || [])]) if (!m.has(String(o.id))) m.set(String(o.id), c);
  return m;
}
const withIds = (st) => { st.byId = climbIds(st.climbs); setClimbNames(climbNames(st.climbs, st.byId)); return st; };
/* the readable addresses (lib/climb.mjs): a name nobody has stays as it is, getClimb looks for it further */
export function climbNames(climbs, byId = climbIds(climbs)) {
  const pages = new Map(climbs.filter((c) => c.slug).map((c) => [c.slug, String(c.id)]));
  return {
    name: (id) => { const c = byId.get(id); return c ? climbName(c) : id; },
    id: (name) => { if (byId.has(name)) return name; const n = pages.get(name) || idInName(name); return byId.has(n) ? n : name; }
  };
}

/* "fixed" on a curated pass: its sides are ours, the rebuild does not touch them. Passo Pantani: the road is closed to cars, so the
   rebuild goes round it and adds 5 flat km (Rick 01/01/2027) */
/* curated passes with everything the pipeline rebuilt (position, sides, difficulty, category), exactly as the classic app
   applies curated_overrides.json; difficulty from the sides, on the same scale as the index (lib/difficulty.mjs) */
export function curatedClimbs(passes, overrides) {
  return passes.map((p) => {
    const o = (!p.fixed && overrides[p.id]) || {}, versanti = o.versanti && o.versanti.length ? o.versanti : p.versanti;
    return { ...p, lat: o.lat ?? p.lat, lon: o.lon ?? p.lon, difficulty: passDifficulty(versanti) ?? o.difficulty ?? p.difficulty, cat: o.cat ?? p.cat,
      versanti, curated: true, twins: [] };
  });
}
/* the full index -> the climbs of the app: merged, named, with their country (slow: once per deploy) */
export function buildClimbs(idx, regions, curated) {
  const climbs = curated.concat(mergeIndex(idx, curated));
  for (const c of climbs) if (!c.curated) c.name = displayName(c);
  return assignCountries(climbs, regions);
}

/* how many climbs each country has (the "Zona" menu) */
export function zoneCounts(climbs) { const n = {}; for (const c of climbs) if (c.cc) n[c.cc] = (n[c.cc] || 0) + 1; return n; }

/* data/app/: rows instead of objects, repeated words in a list */
export const PACK_V = 1;
/* the climbs every visitor gets at start: Europe with its islands (the Canaries too), without Turkey (Cyprus and Rhodes go with it) */
export const inHome = (lat, lon) => (lat > 34 && lat < 72 && lon > -32 && lon < 45 && !(lon > 27.5 && lat < 42)) || (lat > 27 && lat < 30 && lon > -19 && lon < -13);
export function packClimbs(climbs) {
  const words = [""], at = new Map([["", 0]]), w = (x) => { const k = x || ""; if (!at.has(k)) { at.set(k, words.length); words.push(k); } return at.get(k); };
  return { rows: climbs.map((c) => [c.id, c.name, c.lat, c.lon, c.elevation || 0, c.difficulty || 0, w(c.cat), w(c.surfaceLabel), w(c.tk), w(c.cc), c.q ? 1 : 0, c.fs,
    ...(c.co.length || c.slug ? [c.co.map((o) => [o.id, o.fs])] : []), ...(c.slug ? [c.slug === slugify(c.name) ? 1 : c.slug] : [])]), words };
}
export function unpackClimbs({ rows, words }) {
  return rows.map(([id, name, lat, lon, elevation, difficulty, cat, surface, tk, cc, q, fs, co, slug]) => {
    const c = { id, name, lat, lon, elevation, fs, co: co ? co.map((o) => ({ id: o[0], fs: o[1] })) : [], cc: words[cc] || null };
    if (difficulty) c.difficulty = difficulty;
    if (cat) c.cat = words[cat];
    if (surface) c.surfaceLabel = words[surface];
    if (tk) c.tk = words[tk];
    if (q) c.q = 1;
    if (slug) c.slug = slug === 1 ? slugify(name) : slug;          // it has a page: its address is the page's name
    return c;
  });
}
/* which of the n pieces of a region file holds this climb */
export function shardOf(id, n) { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % n; }

/* the climbs outside Europe, once: resolves true when they have just been added. onWorld: the map draws them */
let worldP = null, onWorldCb = null;
export function onWorld(cb) { onWorldCb = cb; }
export function loadWorld() {
  worldP ||= loadIndex().then(async (st) => {
    if (st.world) return false;
    const more = unpackClimbs(await getJson("app/world.json"));
    for (const c of more) if (!(st.live && c.id.startsWith("usr-"))) st.climbs.push(c);
    withIds(st);
    st.world = true;
    if (onWorldCb) onWorldCb(st);
    return true;
  }).catch(() => { worldP = null; return false; });
  return worldP;
}
/* the climbs with those around this point surely in: Europe, or all of them */
export async function indexAt(lat, lon) { const st = await loadIndex(); if (!inHome(lat, lon)) await loadWorld(); return st; }

/* a proposal we have since put in by hand (Piani di Bobbio, 01/01/2027) goes into that climb: no second dot, and its old link opens it */
export function mergeLive(climbs, list) {
  const extra = [];
  for (const c of list) {
    const k = climbs.find((x) => isForced(x) && kmOf(x, c) <= FORCED_KM && nameMatch(x.name, c.name));
    if (!k) extra.push(c); else if (!(k.co ||= []).some((o) => o.id === c.id)) k.co.push({ id: c.id, fs: null });
  }
  return climbs.concat(extra);
}

/* Approved rider proposals read live from Firestore (lib/proposals.mjs, 23/11/2026): they replace the
   copies of data/osm_passes_user.json (that file is only as fresh as the last import). Full records
   (sides + track), so opening one needs no region file. Returns how many were added. */
export function addLive(list) {
  if (!state || !Array.isArray(list) || !list.length) return 0;
  const keep = state.climbs.filter((c) => !String(c.id).startsWith("usr-"));
  for (const c of list) {
    Object.assign(c, { difficulty: passDifficulty(c.versanti) ?? 0, _full: true, f: null, fs: [], co: [] });
    c.name = displayName(c);
    c.cc = countryNear(c.lat, c.lon);
  }
  state.climbs = mergeLive(keep, list); state.live = true;
  withIds(state);
  return list.length;
}

/* The index lists a pass once per region file it is in (border passes, overlapping zones), and the
   same summit can come from two files with different ids. As the classic app (js/data.js):
   - same id -> one marker, sides read from every file ("fs");
   - another pass within ~1 km -> merged into the first ("co"), sides unioned;
   - within ~800 m of a curated pass -> hidden, its missing sides offered to the curated pass;
   - a climb put in by hand (data/climbs_extra.json, id "x-...") always keeps its own marker, name and height: only
     an OSM climb on the same top (FORCED_KM) goes into it. The ~1 km rule had hidden 22 of them, Civiglio under a
     nameless "Passo" (another top, 200 m higher), Hautacam under Col de Tramassel (Rick 29/12/2026). */
const FORCED_KM = 0.3;
const kmOf = (a, b) => 111.32 * Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos(a.lat * Math.PI / 180));
const isForced = (p) => String(p.id).startsWith("x-");
export function baseName(n) { return norm(n).replace(/\b(passo|colle|col|monte|forcella|sella|giogo|del|della|dello|di|de|la|il|lo)\b/g, "").replace(/[^a-z0-9]/g, ""); }
export function mergeIndex(idx, curated) {
  const out = [], byId = new Map(), grid = new Map(), G = 0.009;
  const near = (a, b, d) => Math.abs(a.lat - b.lat) < d && Math.abs(a.lon - b.lon) < d;
  const cell = (la, lo) => Math.floor(la / G) + ":" + Math.floor(lo / G);
  const hostNear = (p) => {
    const a = Math.floor(p.lat / G), b = Math.floor(p.lon / G);
    for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) {
      for (const q of grid.get(i + ":" + j) || []) if (near(q, p, G) && (!isForced(q) && !isForced(p) || kmOf(q, p) <= FORCED_KM)) return q;
    }
    return null;
  };
  const same = [];                                       // the same climb under the name of a point on its road (name_fixes.json, "same")
  const place = new Map(idx.map((p, i) => [p.id, i]));   // the forced climbs first (they host), then back in the order of the index
  for (const p0 of idx.filter(isForced).concat(idx.filter((p) => !isForced(p)))) {
    if (!p0.hasV) continue;
    const seen = byId.get(p0.id);
    if (seen) {
      if (p0.f != null && !seen.fs.includes(p0.f)) seen.fs.push(p0.f);
      if (p0.algo === "far-v1" && p0.difficulty > (seen.difficulty || 0)) { seen.difficulty = p0.difficulty; seen.cat = p0.cat; }   // a side added by hand is the hard one (Romme from Cluses)
      continue;
    }
    const p = { ...p0, fs: p0.f != null ? [p0.f] : [], co: [] };
    byId.set(p.id, p);
    if (FIXES[p.id]?.same) { same.push(p); continue; }
    // a curated twin: within ~800 m (as v1), or the same name within ~2 km - OSM's pass node can sit
    // away from the road summit (Mortirolo: 900 m east, shown twice in v1)
    const cur = curated.find((c) => near(c, p, 0.008) || (near(c, p, 0.02) && baseName(c.name) === baseName(p.name)));
    if (cur) { cur.twins.push(p); continue; }
    const host = hostNear(p);
    if (host) { host.co.push(p); if (!isForced(host) && (p.elevation || 0) > (host.elevation || 0)) host.elevation = p.elevation; continue; }
    out.push(p);
    const k = cell(p.lat, p.lon); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(p);
  }
  for (const p of same) {
    const to = FIXES[p.id].same, cur = curated.find((c) => c.id === to), host = !cur && out.find((c) => c.id === to || c.co.some((o) => o.id === to));
    const only = { id: p.id, fs: null };                  // its id leads there; its sides are the same road, not one more
    if (cur) cur.twins.push(only); else if (host) host.co.push(only); else out.push(p);
  }
  return out.sort((a, b) => place.get(a.id) - place.get(b.id));
}

/* Names that say nothing: ~1200 OSM tops are called just "Passo" / "Colle" / "Sattel". Show the
   height with them, so the list does not read "Passo, Passo, Passo". A few discover tops took the
   name of a nearby feature that is not the climb: fixed by id (position-based, stable). */
const GENERIC = /^(passo|pass|colle|col|sella|forcella|valico|sattel|joch|bocchetta|coll|collado|puerto|prevoj|sedlo|przelecz|salita)$/i;
const NAME_FIX = { "osm-rt4692440x1094453": "Ötztaler Gletscherstraße (Tiefenbach)" };
/* data/name_fixes.json (by id, as the classic app's js/data.js): the name cyclists and race books
   use when OSM's differs (Prato Nevoso for the Monte Malanotte node), and side relabels */
let FIXES = {};
export function setNameFixes(o) { FIXES = o || {}; }
export function displayName(c) {
  const fx = FIXES[c.id];
  if (fx && fx.name) return fx.name;
  if (NAME_FIX[c.id]) return NAME_FIX[c.id];
  const n = String(c.name || "").trim();
  if (!n) return c.elevation ? `Salita a ${c.elevation} m` : "Salita senza nome";
  if (GENERIC.test(n)) return c.elevation ? `${n[0].toUpperCase() + n.slice(1)} a ${c.elevation} m` : `${n} senza nome`;
  return n;
}

/* "the hardest" is for road bikes: implausible gradients (index flag "q", scripts/lib/plausible.mjs)
   go last, unpaved climbs (Theodulpass, Sommeiller, ski-area tracks near 3000 m) after the paved ones */
const RANK = new WeakMap();   // computed once per climb: the sort runs on every map move (19k climbs in view)
const rankOf = (c) => { let r = RANK.get(c); if (r === undefined) { r = c.q ? 2 : isGravel(c) ? 1 : 0; RANK.set(c, r); } return r; };
export function hardestFirst(a, b) {
  return rankOf(a) - rankOf(b) || (b.difficulty || 0) - (a.difficulty || 0) || (b.elevation || 0) - (a.elevation || 0);
}
export function inBounds(b, limit = 40) {
  if (!state) return [];
  const out = [];
  for (const c of state.climbs) if (c.lat >= b.s && c.lat <= b.n && c.lon >= b.w && c.lon <= b.e) out.push(c);
  out.sort(hardestFirst);
  return { total: out.length, list: out.slice(0, limit) };
}

/* climbs around a point, hardest first; minD..maxD: the difficulty band kept (Oggi lets the rider choose it) */
export function nearby(lat, lon, km, limit, minD = 5, maxD = DIFF_HI) {
  if (!state) return [];
  const dLat = km / 111, dLon = km / (111 * Math.cos(lat * Math.PI / 180));
  return state.climbs.filter((c) => Math.abs(c.lat - lat) < dLat && Math.abs(c.lon - lon) < dLon && (c.difficulty || 0) >= minD && (c.difficulty || 0) <= maxD)
    .sort((a, b) => (b.difficulty || 0) - (a.difficulty || 0)).slice(0, limit);
}

/* "Dove salire oggi": the difficulty band (Rick 15/11/2026: a minimum AND a maximum, one slider with two thumbs).
   diffRange: a stored pair made safe (whole numbers in 1..10, min <= max; missing -> 5..10).
   moveRange: one end moved; past the other end it pushes it along, so the band never turns inside out. */
export const DIFF_LO = 1, DIFF_HI = 10;
const diffClamp = (v) => Math.max(DIFF_LO, Math.min(DIFF_HI, Math.round(v)));
export function diffRange(min, max) {
  const ok = (v) => v != null && v !== "" && Number.isFinite(+v);
  const a = ok(min) ? diffClamp(+min) : 5, b = ok(max) ? diffClamp(+max) : DIFF_HI;
  return a <= b ? { min: a, max: b } : { min: b, max: a };
}
export function moveRange(r, end, v) {
  const x = diffClamp(Number.isFinite(+v) ? +v : DIFF_LO);
  return end === "min" ? { min: x, max: Math.max(x, r.max) } : { min: Math.min(x, r.min), max: x };
}
export const rangeText = (r) => (r.min === r.max ? String(r.min) : r.min + "–" + r.max) + "/10";

/* name_fixes.json "sides": { old label: new label } (e.g. "Da Sestriere" -> "Da Usseaux") */
export function fixSides(vs, fx) {
  if (!fx || !fx.sides) return vs;
  for (const v of vs || []) if (v && fx.sides[v.side]) v.side = fx.sides[v.side];
  return vs;
}

/* full record of one index entry, from its region file(s) */
async function fullRecord(p) {
  if (p.fs === null) return null;                  // a duplicate ("same"): only its id counts
  let full = null;
  for (const f of (p.fs || [])) {
    const r = state.regions[f] && (await regionRecord(f, p.id));
    if (!r) continue;
    if (!full) full = { ...r, versanti: (r.versanti || []).slice() };
    else for (const v of (r.versanti || [])) if (!full.versanti.some((w) => sameOrigin(v, w))) full.versanti.push(v);
  }
  if (!full) {
    // index built before "f" existed: look through the region files, the likely ones first
    // (road-network climbs live in osm_passes_disc_*), a few at a time; each file is cached
    const disc = /^osm-rt/.test(String(p.id));
    const order = state.regions.slice().sort((a, b) => (/_disc_/.test(b) === disc) - (/_disc_/.test(a) === disc));
    for (let i = 0; i < order.length && !full; i += 4) {
      const maps = await Promise.all(order.slice(i, i + 4).map((f) => regionFile(f).catch(() => new Map())));
      for (const m of maps) { const r = m.get(String(p.id)); if (r && !full) full = { ...r, versanti: (r.versanti || []).slice() }; }
    }
  }
  if (full) full.versanti.forEach(cleanSide);
  return full;
}

/* a link with a name we do not have: the climb was renamed, and its old page (301, _redirects) still knows which one it is */
async function idOfPage(name) {
  if (!/^[a-z0-9-]+$/.test(name) || /^(osm|x|usr)-/.test(name)) return "";
  const html = await fetch(new URL(`../../salite/${name}/`, import.meta.url)).then((r) => (r.ok ? r.text() : "")).catch(() => "");
  const m = /href="\/#\/s\/([^"?]+)/.exec(html);
  return m ? decodeURIComponent(m[1]) : "";
}
/* full record (with sides and tracks) of a climb */
export async function getClimb(id) {
  let c = state && state.byId.get(String(id));
  if (!c && state && !state.world && await loadWorld()) c = state.byId.get(String(id));   // a link to a climb outside Europe
  if (!c && state) c = state.byId.get(await idOfPage(String(id)));
  if (!c) return null;
  if (c._full) return c;
  if (c.curated) {
    // sides the OSM twin has and the curated pass lacks (typically the foreign side of a border pass)
    for (const t of c.twins || []) {
      const r = await fullRecord(t).catch(() => null);
      const add = r ? newSidesFor(c, r.versanti) : [];
      if (add.length) c.versanti = (c.versanti || []).concat(add.map((v) => ({ ...v, fromOsm: true })));
    }
    c._full = true;
    return c;
  }
  const full = await fullRecord(c);
  if (full) {
    const vs = full.versanti || [];
    for (const o of c.co || []) {
      const r = await fullRecord(o).catch(() => null);
      for (const v of (r && r.versanti) || []) if (!vs.some((w) => sameOrigin(v, w))) vs.push(v);
    }
    fixSides(vs, FIXES[c.id]);
    Object.assign(c, { versanti: vs, surfaceLabel: full.surfaceLabel, trafFeriale: full.trafFeriale, trafWeekend: full.trafWeekend, trucks: full.trucks });
  }
  c._full = true;
  return c;
}

/* one climb of a region file: from its small piece when the deploy made them, else from the whole file */
async function regionRecord(f, id) {
  const n = state.shards && state.shards[f];
  if (n) {
    const r = await regionFile("app/r/" + f + "-" + shardOf(id, n) + ".json").then((m) => m.get(String(id))).catch(() => null);
    if (r) return r;
  }
  return (await regionFile(state.regions[f])).get(String(id));
}
function regionFile(file) {
  if (!cache.has(file)) {
    cache.set(file, fetch(DATA + file, { cache: "no-cache" }).then((r) => r.json())
      .then((arr) => new Map(arr.map((p) => [String(p.id), p])))
      .catch((e) => { cache.delete(file); throw e; }));
  }
  return cache.get(file);
}

/* unpaved: the pipeline's surface label ("🪨 Sterrato/gravel", "Misto"...) */
const GRAVEL = /sterrato|gravel|misto|unpaved|dirt|ground|sand/i;
export function isGravel(c) { return !!c.surfaceLabel && GRAVEL.test(c.surfaceLabel); }

export function geojson(climbs) {
  return {
    type: "FeatureCollection",
    features: climbs.map((c) => ({ type: "Feature", id: undefined, properties: { id: String(c.id), name: c.name, d: c.difficulty || 0, ele: c.elevation || 0, cur: c.curated ? 1 : 0, gr: isGravel(c) ? 1 : 0, cc: c.cc || "", tk: fewTrucks(c) ? 0 : 1, q: c.q ? 1 : 0 }, geometry: { type: "Point", coordinates: [c.lon, c.lat] } }))
  };
}

/* Nominatim (jsonv2) hit -> { name, sub, lat, lon, bb: [[w, s], [e, n]] | null } */
export function placeHit(h) {
  const lat = +h.lat, lon = +h.lon;
  if (!isFinite(lat) || !isFinite(lon)) return null;
  const parts = String(h.display_name || "").split(",").map((x) => x.trim()).filter(Boolean);
  const name = h.name || parts[0] || "";
  const sub = parts.filter((x) => x !== name && !/^\d{4,6}$/.test(x)).slice(0, 2).join(", ");
  const b = (h.boundingbox || []).map(Number);
  const bb = b.length === 4 && b.every(isFinite) ? [[b[2], b[0]], [b[3], b[1]]] : null;
  return { name, sub, lat, lon, bb, area: AREA.has(h.addresstype) };
}
/* "Reggio Emilia" is both a town and its province, with the same name and the same line under it: the rider means the
   town (Rick 25/12/2026). Two real places that read the same both stay. */
const AREA = new Set(["county", "province", "state_district", "state", "region"]);
export function placeHits(json, limit = 5) {
  const all = (Array.isArray(json) ? json : []).map(placeHit).filter(Boolean), key = (p) => p.name + "|" + p.sub;
  const towns = new Set(all.filter((p) => !p.area).map(key));
  return all.filter((p) => !p.area || !towns.has(key(p))).slice(0, limit);
}

/* ---------------------------------------------------------------- country of a climb
   The index says which region file a climb comes from ("f"); the file name says the country.
   Border files (xb_*), user proposals and unknown names take the country of the nearest climb
   that has one (assignCountries). A few files hold several small countries: one group each. */
export const COUNTRIES = {
  IT: "Italia", AD: "Andorra", AT: "Austria", BA: "Bosnia ed Erzegovina", BAL: "Montenegro, Albania, Macedonia",
  BE: "Belgio", BG: "Bulgaria", CH: "Svizzera", CZ: "Cechia", DE: "Germania", EE: "Estonia", ES: "Spagna",
  FI: "Finlandia", FR: "Francia", GB: "Regno Unito", GR: "Grecia", HR: "Croazia", HU: "Ungheria", IE: "Irlanda",
  LT: "Lituania", LV: "Lettonia", MA: "Marocco", NLLU: "Paesi Bassi e Lussemburgo", NO: "Norvegia", PL: "Polonia",
  PT: "Portogallo", RO: "Romania", RS: "Serbia", SE: "Svezia", SI: "Slovenia", SK: "Slovacchia", TR: "Turchia",
  // the Americas (03/11/2026)
  US: "Stati Uniti", CA: "Canada", MX: "Messico", CR: "Costa Rica", GT: "Guatemala", CO: "Colombia", EC: "Ecuador",
  VE: "Venezuela", PE: "Perù", BO: "Bolivia", CL: "Cile", AR: "Argentina", BR: "Brasile"
};
const CODE = { ad: "AD", at: "AT", ba: "BA", bal: "BAL", be: "BE", bg: "BG", ch: "CH", cz: "CZ", de: "DE", ee: "EE", es: "ES", fi: "FI",
  fr: "FR", gb: "GB", gr: "GR", hr: "HR", hu: "HU", ie: "IE", lt: "LT", lv: "LV", ma: "MA", nl: "NLLU", no: "NO", pl: "PL", pt: "PT",
  ro: "RO", rs: "RS", se: "SE", si: "SI", sk: "SK", tr: "TR", sud: "IT",
  us: "US", ca: "CA", mx: "MX", cr: "CR", gt: "GT", co: "CO", ec: "EC", ve: "VE", pe: "PE", bo: "BO", cl: "CL", ar: "AR", br: "BR" };
// discover zones are named after the country (or an Italian region)
const DISC = { andorra: "AD", austria: "AT", slovenia: "SI", switzerland: "CH", france: "FR", spain: "ES", germany: "DE", portugal: "PT",
  croatia: "HR", poland: "PL", czech: "CZ", slovakia: "SK", romania: "RO", bulgaria: "BG", greece: "GR", norway: "NO", sweden: "SE",
  belgium: "BE", netherlands: "NLLU", luxembourg: "NLLU", hungary: "HU", serbia: "RS", bosnia: "BA", ireland: "IE", gb: "GB", england: "GB",
  scotland: "GB", wales: "GB", turkey: "TR", morocco: "MA", finland: "FI", estonia: "EE", latvia: "LV", lithuania: "LT",
  italy: "IT", er: "IT", lombardia: "IT", liguria: "IT", piemonte: "IT", toscana: "IT", trentino: "IT", veneto: "IT", colli: "IT", marche: "IT",
  lazio: "IT", abruzzo: "IT", campania: "IT", sicilia: "IT", sardegna: "IT", calabria: "IT", puglia: "IT", umbria: "IT", friuli: "IT",
  usa: "US", canada: "CA", mexico: "MX", costa: "CR", guatemala: "GT", colombia: "CO", ecuador: "EC", venezuela: "VE", peru: "PE",
  bolivia: "BO", chile: "CL", argentina: "AR", brazil: "BR" };
export function countryOfFile(file) {
  const m = /^osm_passes(?:_(.+))?\.json$/.exec(String(file || ""));
  if (!m) return null;
  if (!m[1]) return "IT";                                   // osm_passes.json: Italy north and centre
  const k = m[1];
  if (k.startsWith("xb_") || k === "user") return null;     // border corridors, proposals: by neighbour
  if (k.startsWith("disc_")) { const z = k.slice(5).split("-")[0]; return DISC[z] || null; }
  return CODE[k.split("_")[0]] || null;
}
/* fills c.cc for every climb: from its file, else from the nearest climb that has one (0.25 deg grid) */
export function assignCountries(climbs, regions) {
  const G = 0.25, grid = new Map(), key = (a, b) => a + ":" + b;
  for (const c of climbs) {
    c.cc = c.curated ? "IT" : countryOfFile(regions[c.f]);
    if (c.cc) { const k = key(Math.floor(c.lat / G), Math.floor(c.lon / G)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(c); }
  }
  for (const c of climbs) {
    if (c.cc) continue;
    const a = Math.floor(c.lat / G), b = Math.floor(c.lon / G);
    let best = null, bd = Infinity;
    for (let r = 1; r <= 3 && !best; r++) {
      for (let i = a - r; i <= a + r; i++) for (let j = b - r; j <= b + r; j++) for (const q of grid.get(key(i, j)) || []) {
        const d = (q.lat - c.lat) ** 2 + ((q.lon - c.lon) * Math.cos(c.lat * Math.PI / 180)) ** 2;
        if (d < bd) { bd = d; best = q; }
      }
    }
    c.cc = best ? best.cc : null;
  }
  return climbs;
}
/* country code of a point: the nearest loaded climb that has one (state from loadIndex) */
export function countryNear(lat, lon) {
  if (!state) return null;
  let best = null, bd = Infinity;
  for (const c of state.climbs) {
    if (!c.cc) continue;
    const d = (c.lat - lat) ** 2 + ((c.lon - lon) * Math.cos(lat * Math.PI / 180)) ** 2;
    if (d < bd) { bd = d; best = c.cc; }
  }
  return bd < 1 ? best : null; // within ~100 km
}
/* trucks on the climb: "no" (forbidden), "rari" (default), "possibili", "si" */
export function fewTrucks(c) { const t = c.tk || c.trucks; return t !== "possibili" && t !== "si"; }
