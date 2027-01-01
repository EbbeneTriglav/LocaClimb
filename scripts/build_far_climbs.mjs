#!/usr/bin/env node
/*
 * build_far_climbs.mjs - famous climbs where no region is built (Rick 29/12/2026: Willunga Hill for the Tour Down Under;
 * far zones are not searched any more since 24/12). By hand, one climb at a time:
 *
 *   node scripts/build_far_climbs.mjs [id ...]   (needs network and pngjs: npm install pngjs --no-save)
 *   with ids only those (and the new ones) are traced, the others stay as they are in the output file
 *
 * data/far_climbs.json (human-owned) says which OSM ways make each side, from the bottom to the top. This script takes
 * their geometry (Overpass) and the Terrarium heights of the main build, and writes data/osm_passes_zz_far.json: a region
 * file like the others, so index and app read it with no special case. "zz": last in osm_regions.json, the positions of the other files do not move.
 *
 * Also the walls the main build gets wrong (Rick 31/12/2026: "sistemare manualmente muur e koppenberg e le altre famose"): here the
 * hand-traced climb wins over a region file with the same id (build_osm_index.mjs). "as": keeps the id the climb already had,
 * so links, favourites and events go on working; without it the id is "x-" + id. "plus": true only adds the side to the climb of
 * the region file, whose other sides stay. A side can start and end in the middle of a way: "from" and "to", [lat, lon].
 * "dz": metres added to every height, where the terrain model sits above sea level as the maps give it (Finland: 13-27 m, measured
 * against Copernicus on 30 points of each climb, 31/12/2026); gradients and gain do not change.
 *
 * "cliff" on a side: [km from, km to] where the road is cut into a cliff and the terrain model gives the height of the edge
 * above it (Romme, km 0.76-3.5: 40 m up and down). There the heights go straight from one end to the other.
 *
 * "gpx" on a side instead of "ways": a track of ours with its heights (data/far_tracks/), for a road that OpenStreetMap does not have as
 * a road (Piani di Bobbio, drawn by Rick, 01/01/2027). Nothing is asked to the network.
 *
 * "rough" on a side: from that km the road is not paved, the page says so: { from, plan, source, checked }.
 *
 * "shut" on a side: the road is closed, the side is published all the same with a notice (Rick 31/12/2026, Col de Romme from
 * Cluses): { why, reopens: "YYYY-MM", source, checked }. Without "source" only OpenStreetMap says so: why and reopens are left out.
 */
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { dataPath } from "./lib/paths.mjs";
import { difficultyOf } from "./lib/difficulty.mjs";

const OVERPASS = ["overpass-api.de", "overpass.private.coffee"];
const OUT = "osm_passes_zz_far.json", P = Math.PI / 180;
const km = (a, b) => 12742 * Math.asin(Math.sqrt(Math.sin((b[0] - a[0]) * P / 2) ** 2 + Math.cos(a[0] * P) * Math.cos(b[0] * P) * Math.sin((b[1] - a[1]) * P / 2) ** 2));

export const publishedId = (c) => c.as || "x-" + c.id;
/* ways in riding order -> one line; a way drawn the other way round is turned. A way can be entered or left at a junction in
   its middle, and a roundabout is ridden from the entrance to the exit. Throws when two ways do not touch. With `from` and `to` on the
   first and the last way the line starts and ends there, whichever way round those are drawn */
export function chain(ways, from, to) {
  const same = (p, q) => km(p, q) < 0.005, out = [];
  const touch = (g, h, a) => { const hit = g.map((p, k) => k).filter((k) => k !== a && h.some((q) => same(g[k], q))); return hit.find((k) => k === 0 || k === g.length - 1) ?? hit[0] ?? -1; };   // an end first, then the middle
  ways.forEach((g, i) => {
    const next = ways[i + 1], n = g.length - 1, ring = n > 2 && same(g[0], g[n]);
    let a = -1;
    if (i) {
      a = [0, n].find((k) => same(g[k], out[out.length - 1])) ?? g.findIndex((p) => same(p, out[out.length - 1]));
      if (a < 0) throw new Error("way " + (i + 1) + " does not touch the one before");
    }
    let z = next ? touch(ring ? g.slice(0, n) : g, next, a) : -1;
    if (next && z < 0) throw new Error("way " + (i + 2) + " does not touch the one before");
    const on = (p) => (p ? g.findIndex((q) => same(q, p)) : -1);
    if (i === 0) a = on(from) >= 0 ? on(from) : z === 0 ? n : 0;
    if (!next) z = on(to) >= 0 ? on(to) : a === 0 ? n : 0;
    const part = z >= a ? g.slice(a, z + 1) : ring ? g.slice(a, n).concat(g.slice(0, z + 1)) : g.slice(z, a + 1).reverse();
    out.push(...(i ? part.slice(1) : part));
  });
  return out;
}
/* the part of a line ridden: from the vertex nearest to `from` up to the one nearest to `to`; without them the whole line */
export function cutLine(line, from, to) {
  const at = (p) => line.reduce((b, q, i) => (km(p, q) < km(p, line[b]) ? i : b), 0), a = from ? at(from) : 0, z = to ? at(to) : line.length - 1;
  if (z <= a) throw new Error("from and to are not in riding order");
  return line.slice(a, z + 1);
}
/* a side from its line and heights: the numbers of the main build (30 heights, max over 300 m) */
export function onCliff(line, el, cliff) {
  if (!cliff) return el;
  const cum = [0]; for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + km(line[i - 1], line[i]));
  const a = cum.findIndex((d) => d >= cliff[0]), z = cum.findLastIndex((d) => d <= cliff[1]);
  return el.map((h, i) => (i > a && i < z ? el[a] + (el[z] - el[a]) * (cum[i] - cum[a]) / (cum[z] - cum[a]) : h));
}
/* elevSource tells the app that the profile is evenly spaced: without it the samples are read at the track's own points and the
   bars km by km come out wrong (up to 6 points until 31/12/2026) */
export function sideOf(name, line, el) {
  const cum = [0]; for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + km(line[i - 1], line[i]));
  const L = cum[cum.length - 1], at = (d) => { let i = 1; while (i < cum.length - 1 && cum[i] < d) i++; return el[i - 1] + (el[i] - el[i - 1]) * (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1); };
  let max = 0; for (let d = 0; d + 0.3 <= L; d += 0.05) max = Math.max(max, (at(d + 0.3) - at(d)) / 3);
  const a = Math.round(el[0]), z = Math.round(el[el.length - 1]), avg = (z - a) / (L * 10), b = line[line.length - 1];
  const dir = (Math.atan2(Math.sin((line[0][1] - b[1]) * P) * Math.cos(line[0][0] * P), Math.cos(b[0] * P) * Math.sin(line[0][0] * P) - Math.sin(b[0] * P) * Math.cos(line[0][0] * P) * Math.cos((line[0][1] - b[1]) * P)) / P + 360) % 360;
  return { side: name, startLat: +line[0][0].toFixed(5), startLon: +line[0][1].toFixed(5), startElevation: a, endElevation: z, distance_km: +L.toFixed(1), avgGradient: +avg.toFixed(1),
    maxGradient: +Math.max(max, avg).toFixed(1), traffic: "n/d", exposure: ["Nord", "Nord-Est", "Est", "Sud-Est", "Sud", "Sud-Ovest", "Ovest", "Nord-Ovest"][Math.round(dir / 45) % 8],
    elevSource: "terrarium", elevationProfile: Array.from({ length: 30 }, (_, i) => Math.round(at(L * i / 29))), track: line.map((q) => [+q[0].toFixed(5), +q[1].toFixed(5)]) };
}

/* category: same thresholds as the main build */
export function catOf(v) {
  const f = (v.endElevation - v.startElevation) ** 2 / (v.distance_km * 10000) + Math.max(0, v.endElevation - 1000) / 1000;
  return f >= 8 ? "HC" : f >= 5.5 ? "1" : f >= 3.5 ? "2" : f >= 2 ? "3" : "4";
}

/* a GPX -> its line and heights */
export function readGpx(text) {
  const q = [...text.matchAll(/<trkpt lat="([-\d.]+)" lon="([-\d.]+)">\s*<ele>([-\d.]+)<\/ele>/g)].map((m) => m.slice(1, 4).map(Number));
  if (q.length < 2) throw new Error("no track with heights in the GPX");
  return { line: q.map((p) => [p[0], p[1]]), el: q.map((p) => p[2]) };
}

async function main() {
  const src = JSON.parse(await readFile(dataPath("far_climbs.json"), "utf8")), tiles = new Map();
  let PNG = null;
  const tile = async (x, y) => { PNG ||= createRequire(import.meta.url)("pngjs").PNG; const k = `13/${x}/${y}`; if (!tiles.has(k)) tiles.set(k, PNG.sync.read(Buffer.from(await (await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${k}.png`)).arrayBuffer()))); return tiles.get(k); };
  const height = async ([la, lo]) => {                              // between the four nearest cells
    const n = 8192 * 256, r = la * P, X = (lo + 180) / 360 * n - 0.5, Y = (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n - 0.5, x0 = Math.floor(X), y0 = Math.floor(Y);
    let s = 0;
    for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const x = x0 + i, y = y0 + j, d = (await tile(x >> 8, y >> 8)).data, q = ((y & 255) * 256 + (x & 255)) * 4;
      s += (d[q] * 256 + d[q + 1] + d[q + 2] / 256 - 32768) * (i ? X - x0 : 1 - X + x0) * (j ? Y - y0 : 1 - Y + y0);
    }
    return s;
  };
  const only = new Set(process.argv.slice(2)), old = new Map(only.size ? JSON.parse(await readFile(dataPath(OUT), "utf8")).map((p) => [p.id, p]) : []);
  const todo = src.filter((c) => !old.has(publishedId(c)) || only.has(c.id)), ids = [...new Set(todo.flatMap((c) => c.sides.flatMap((s) => s.ways || [])))], g = new Map();
  if (ids.length) {                                                  // one request for all of them: the public server allows few
    let r = null;
    for (const host of OVERPASS) {                                   // the first that answers: the main one is unreachable from some networks
      r = await fetch(`https://${host}/api/interpreter`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "LocaRide (locaride.app)" },
        body: "data=" + encodeURIComponent(`[out:json][timeout:120];way(id:${ids.join(",")});out geom;`) }).catch(() => null);
      if (r && r.ok) break;
    }
    if (!r || !r.ok) throw new Error("Overpass " + (r ? r.status : "unreachable"));
    for (const w of (await r.json()).elements) g.set(w.id, w.geometry.map((q) => [q.lat, q.lon]));
  }
  const out = [];
  for (const c of src) {
    if (!todo.includes(c)) { out.push(old.get(publishedId(c))); continue; }
    const versanti = [];
    for (const s of c.sides) {
      const own = s.gpx && readGpx(await readFile("data/" + s.gpx, "utf8"));
      const line = own ? own.line : cutLine(chain(s.ways.map((id) => { if (!g.has(id)) throw new Error(c.id + ": way " + id + " not found"); return g.get(id); }), s.from, s.to), s.from, s.to), el = own ? own.el : [];
      if (!own) for (const q of line) el.push(await height(q) + (c.dz || 0));
      const v = sideOf(s.name, line, onCliff(line, el, s.cliff)); versanti.push({ ...v, cat: catOf(v), ...(s.shut ? { shut: s.shut } : {}), ...(s.rough ? { rough: s.rough } : {}) });
    }
    const top = versanti[0].track.at(-1), ele = Math.max(...versanti.map((v) => v.endElevation));
    out.push({ id: publishedId(c), name: c.name, lat: top[0], lon: top[1], elevation: ele, snapped: true, surfaceLabel: c.surface, cat: ["HC", "1", "2", "3", "4"].find((k) => versanti.some((v) => v.cat === k)), difficulty: Math.max(...versanti.map((v) => difficultyOf(v.distance_km, v.endElevation - v.startElevation, v.endElevation))),
      versanti, algo: "far-v1", ...(c.plus ? { plus: true } : {}), updatedAt: new Date().toISOString().slice(0, 10) });
    console.log(c.name, versanti.map((v) => `${v.side}: ${v.distance_km} km ${v.avgGradient}% max ${v.maxGradient}% ${v.startElevation}-${v.endElevation} m`).join(" | "));
  }
  await writeFile(dataPath(OUT), JSON.stringify(out) + "\n");
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((e) => { console.error(e.message); process.exit(1); });
