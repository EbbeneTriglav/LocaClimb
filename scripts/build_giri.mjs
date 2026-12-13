#!/usr/bin/env node
/*
 * build_giri.mjs - "Giri consigliati" (Rick 28/11/2026): from the catalog of route DEFINITIONS
 * (data/giri/catalogo.json) to our own tracks, checked numbers and seasons.
 *
 * For every giro with stato "da_tracciare":
 *   1. via-points -> coordinates: first our own climbs (data/passes_data.js + osm_index.json, full-name match
 *      within 90 km of the start), then Nominatim (1 request/s, as its policy asks). Cached in data/giri/cache/.
 *   2. route with BRouter, the same server and profiles as the app (fastbike on asphalt, trekking for gravel).
 *   3. km/gain/highest point from the track; km checked against the source's (lib/giri.mjs kmCheck).
 *   4. climate 2016-2025 (Open-Meteo archive, ERA5) at the highest point and at the start -> good months and
 *      seasons (lib/giri.mjs goodMonths/seasons). Cached per point.
 * Writes data/giri/giri.json (the list the app reads) and data/giri/tracce/<id>.json (thinned track).
 * Never copies a third-party track: the geometry is always our router's.
 *
 *   node scripts/build_giri.mjs                 all giri not built yet (or whose definition changed)
 *   node scripts/build_giri.mjs --only <id>     one giro, rebuilt
 *   node scripts/build_giri.mjs --limit 40      at most 40 new giri this run (Actions time budget)
 *   node scripts/build_giri.mjs --check         validate the catalog only, no network
 */
import { buildGiriSalite } from "./build_giri_salite.mjs";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import crypto from "node:crypto";
import { dataPath, DATA_DIR } from "./lib/paths.mjs";
import { brouterUrl } from "../v2/lib/route.mjs";
import { goodMonths, seasons, kmCheck, livello, routeStops, matchClimb, thin, monthlyClimate, validateCatalog, havKm } from "./lib/giri.mjs";

const arg = (n, d) => { const i = process.argv.indexOf(n); return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const ONLY = arg("--only", null), LIMIT = +arg("--limit", "1000"), CHECK = process.argv.includes("--check");
const D = (f) => path.join(DATA_DIR, "giri", f);   // data/giri/<f>
const UA = { "User-Agent": "LocaRide-giri/1.0 (+https://locaride.app; privacy@locaride.app)" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
const writeJson = (f, o, pretty = false) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o, null, pretty ? 1 : 0) + "\n"); };
const NEAR = "it,es,fr,ch,at,si,ad,sm,va,de";

async function getJson(url, tries = 4) {
  for (let a = 1; a <= tries; a++) {
    try {
      const r = await fetch(url, { headers: UA });
      if (r.status === 429 || r.status >= 500) throw new Error("HTTP " + r.status);
      if (!r.ok) return { error: "HTTP " + r.status };
      return await r.json();
    } catch (e) {
      if (a === tries) return { error: e.message };
      await sleep(3000 * a);
    }
  }
}

function loadClimbs() {
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(dataPath("passes_data.js"), "utf8") + ";this.P = PASSES_DATA;", ctx);
  const cur = ctx.P.map((p) => ({ name: p.name, lat: p.lat, lon: p.lon, ele: p.elevation }));
  const idx = readJson(dataPath("osm_index.json"), []).map((p) => ({ name: p.name, lat: p.lat, lon: p.lon, ele: p.elevation }));
  return cur.concat(idx);
}

const geoCache = readJson(D("cache/geocode.json"), {});
const climCache = readJson(D("cache/clima.json"), {});
let lastNominatim = 0;

async function geocode(name, g, near) {
  const local = near && matchClimb(name, CLIMBS, near);
  if (local) return local;
  const key = `${g.paese}|${name}`;
  if (geoCache[key] !== undefined) {
    const c = geoCache[key];
    if (c && near && havKm(near, [c.lat, c.lon]) > 120) return null;   // a homonym far away: not this one
    return c;
  }
  const wait = 1100 - (Date.now() - lastNominatim);
  if (wait > 0) await sleep(wait);
  lastNominatim = Date.now();
  const q = new URLSearchParams({ q: name + (g.regione ? ", " + g.regione : ""), format: "jsonv2", limit: "5", countrycodes: NEAR, "accept-language": "it" });
  let res = await getJson("https://nominatim.openstreetmap.org/search?" + q);
  if (!Array.isArray(res) || !res.length) {   // the region name sometimes confuses it: retry with the name only
    await sleep(1100); lastNominatim = Date.now();
    q.set("q", name);
    res = await getJson("https://nominatim.openstreetmap.org/search?" + q);
  }
  const hits = (Array.isArray(res) ? res : []).map((h) => ({ lat: +h.lat, lon: +h.lon, cc: (h.address?.country_code || "").toLowerCase(), src: "nominatim" }));
  hits.sort((a, b) => (near ? havKm(near, [a.lat, a.lon]) - havKm(near, [b.lat, b.lon]) : 0));
  const hit = hits[0] || null;
  geoCache[key] = hit ? { lat: hit.lat, lon: hit.lon, src: "nominatim" } : null;
  if (hit && near && havKm(near, [hit.lat, hit.lon]) > 120) return null;
  return hit;
}

async function climate(lat, lon, ele) {
  const key = `${lat.toFixed(2)},${lon.toFixed(2)},${Math.round((ele || 0) / 50) * 50}`;
  if (climCache[key]) return climCache[key];
  const q = new URLSearchParams({ latitude: lat.toFixed(4), longitude: lon.toFixed(4), start_date: "2016-01-01", end_date: "2025-12-31",
    daily: "temperature_2m_max,precipitation_sum", timezone: "UTC" });
  if (ele != null) q.set("elevation", String(Math.round(ele)));   // Open-Meteo downscales to this height (lapse rate)
  const r = await getJson("https://archive-api.open-meteo.com/v1/archive?" + q);
  if (!r || r.error || !r.daily) return null;
  const m = monthlyClimate(r.daily);
  climCache[key] = m;
  await sleep(400);
  return m;
}

/* bump when the output gains a field the app needs: every giro is rebuilt (geocoding and climate come from the cache).
   2: tappe + livello, seasons without the rain rule, Trentino directions fixed (28/11/2026) */
const BUILD_V = 2;
function defHash(g) {
  const def = [BUILD_V, g.partenza, g.passaggi, g.forma, g.tipo];
  if (g.punti) def.push(g.punti, g.km_fonte ?? null);   // only then: the other giri keep their hash (no full rebuild)
  return crypto.createHash("sha1").update(JSON.stringify(def)).digest("hex").slice(0, 10);
}

async function stopsOf(g) {
  if (g.punti) { const stops = g.punti.map(([lat, lon]) => ({ lat, lon })); return { start: stops[0], stops }; }   // the source's own route
  const start = await geocode(g.partenza, g, null);
  if (!start) return { esito: "partenza_non_trovata" };
  const via = [];
  for (const name of g.passaggi) {
    const p = await geocode(name, g, [start.lat, start.lon]);
    if (!p) return { esito: "punto_non_trovato", punto: name };
    via.push({ name, lat: p.lat, lon: p.lon });
  }
  return { start, stops: routeStops({ name: g.partenza, lat: start.lat, lon: start.lon }, via, g.forma === "da_definire" ? "lineare" : g.forma) };
}

async function buildOne(g) {
  const st = await stopsOf(g);
  if (st.esito) return st;
  const { start, stops } = st;
  const profile = g.tipo === "gravel" ? "trekking" : "fastbike";
  const res = await getJson(brouterUrl(stops, profile));
  const f = res && res.features && res.features[0];
  if (!f) return { esito: "percorso_non_trovato", errore: res && res.error };
  await sleep(1500);   // brouter.de is a free community server
  const track = f.geometry.coordinates.map((c) => [c[1], c[0], c[2] ?? null]);
  const km = Math.round(+f.properties["track-length"] / 100) / 10;
  const disl = Math.round(+f.properties["filtered ascend"]);
  let top = track[0];
  for (const p of track) if ((p[2] ?? -1e9) > (top[2] ?? -1e9)) top = p;
  const quotaMax = top[2] == null ? null : Math.round(top[2]);
  const cTop = await climate(top[0], top[1], top[2]);
  const cStart = await climate(track[0][0], track[0][1], track[0][2]);
  const months = cTop ? cTop.map((m, i) => m && { tTop: m.tmax, tStart: cStart?.[i]?.tmax ?? null, rain: m.rain }) : null;
  const good = months ? goodMonths(months, quotaMax || 0) : null;
  const t = thin(track);
  writeJson(D(`tracce/${g.id}.json`), { id: g.id, t });
  return {
    esito: "ok", km, disl, quota_max: quotaMax, livello: livello(km, disl), controllo_km: kmCheck(km, g.km_fonte),
    partenza_ll: [start.lat, start.lon].map((x) => Math.round(x * 1e5) / 1e5),
    tappe: stops.map((s) => [Math.round(s.lat * 1e5) / 1e5, Math.round(s.lon * 1e5) / 1e5]),   // the app opens these in the route builder
    clima: months ? months.map((m) => m && { cima: m.tTop, partenza: m.tStart, pioggia: m.rain }) : null,
    mesi: good ? good.map((x) => (x.ok ? 1 : x.why)) : null,
    stagioni: good ? seasons(good) : null,
    traccia: `giri/tracce/${g.id}.json`, punti: t.length,
  };
}

const catalog = readJson(D("catalogo.json"), null);
if (!catalog) { console.error("data/giri/catalogo.json mancante"); process.exit(1); }
const errs = validateCatalog(catalog);
if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
console.log(`catalogo: ${catalog.giri.length} giri, nessun errore`);
if (CHECK) process.exit(0);

const CLIMBS = loadClimbs();
const prev = readJson(D("giri.json"), { giri: [] });
const byId = new Map(prev.giri.map((g) => [g.id, g]));
let built = 0;
const out = [];
for (const g of catalog.giri) {
  const h = defHash(g), old = byId.get(g.id);
  const todo = g.stato === "da_tracciare" && (ONLY ? g.id === ONLY : (!old || old.hash !== h || old.calcolo?.esito !== "ok"));
  if (!todo || built >= LIMIT) { out.push(old && old.hash === h ? { ...g, hash: h, calcolo: old.calcolo } : { ...g, hash: h, calcolo: null }); continue; }
  process.stdout.write(`  ${g.id} ... `);
  let calcolo;
  try { calcolo = await buildOne(g); } catch (e) { calcolo = { esito: "errore", errore: e.message }; }
  console.log(calcolo.esito + (calcolo.km ? ` ${calcolo.km} km +${calcolo.disl} m (${calcolo.controllo_km || "-"})` : calcolo.punto ? ` (${calcolo.punto})` : ""));
  out.push({ ...g, hash: h, calcolo });
  built++;
  if (built % 10 === 0) { writeJson(D("cache/geocode.json"), geoCache, true); writeJson(D("cache/clima.json"), climCache); }
}
writeJson(D("cache/geocode.json"), geoCache, true);
writeJson(D("cache/clima.json"), climCache);
writeJson(D("giri.json"), { _info: "Generato da scripts/build_giri.mjs: non modificare a mano (la fonte e' data/giri/catalogo.json).", giri: out });
console.log("salite con giri:", buildGiriSalite());   // data/giri/salite.json, from the tracks on disk
const ok = out.filter((g) => g.calcolo?.esito === "ok");
console.log(`fatti in questo run: ${built}; tracciati in tutto: ${ok.length}; da verificare (km diversi dalla fonte): ${ok.filter((g) => g.calcolo.controllo_km === "da_verificare").length}`);
