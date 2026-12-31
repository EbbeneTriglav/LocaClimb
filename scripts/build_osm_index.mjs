#!/usr/bin/env node
/*
 * build_osm_index.mjs
 * ---------------------------------------------------------------------------
 * The map needs ~10 fields per pass to draw a marker; the full osm_passes*.json
 * carry the road tracks too (~40 MB across all regions). Downloading all of that
 * before the FIRST marker appears is why the map looked empty on load.
 *
 * This emits data/osm_index.json: every pass of every region file, marker fields
 * only (16 MB for 105,000 climbs; Cloudflare refuses a file over 25). A new field here costs 100,000 times its size. The frontend draws from it immediately and
 * hydrates the tracks in the background.
 *
 * Run after any osm_passes*.json changes:  node scripts/build_osm_index.mjs
 */
import { readFile, writeFile } from "node:fs/promises";
import { implausibleClimb } from "./lib/plausible.mjs";
import { dataPath } from "./lib/paths.mjs";
import { loadNotClimbs } from "./lib/notclimbs.mjs";
import { passDifficulty } from "./lib/difficulty.mjs";

const J5 = (k, v) => (typeof v === "number" && !Number.isInteger(v)) ? Math.round(v * 1e5) / 1e5 : v;

// Names were HTML-encoded by older builds ("Ucc&#39;Aidu"). Decode on the way into the index so
// stale region files still yield clean labels; the builder now writes them raw.
function decodeEntities(s) {
  return String(s == null ? "" : s)
    .replace(/&#x([0-9a-fA-F]+);/g, (m, h) => { try { return String.fromCodePoint(parseInt(h, 16)); } catch { return m; } })
    .replace(/&#(\d+);/g, (m, d) => { try { return String.fromCodePoint(parseInt(d, 10)); } catch { return m; } })
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
}

let regions;
try { regions = JSON.parse(await readFile(dataPath("osm_regions.json"), "utf8")); }
catch { regions = ["osm_passes.json"]; }

const NOT = await loadNotClimbs();                                   // data/not_climbs.json: never in the app
const FAR = "osm_passes_zz_far.json";
const byHand = new Set(await readFile(dataPath(FAR), "utf8").then((t) => JSON.parse(t).filter((p) => !p.plus).map((p) => p.id), (e) => { if (e.code === "ENOENT") return []; throw e; }));   // traced by hand (build_far_climbs.mjs): they win over the same id in a region file, but "plus" only adds a side
const out = [];
let hidden = 0;
for (const [fi, f] of regions.entries()) {
  let arr;
  try { arr = JSON.parse(await readFile(dataPath(f), "utf8")); }
  catch { console.log("  - " + f + ": missing, skipped"); continue; }   // xb_* not built yet: expected
  let n = 0;
  for (const p of arr) {
    if (!p || p.lat == null || p.lon == null) continue;
    if (NOT.has(p.id)) { hidden++; continue; }
    if (f !== FAR && byHand.has(p.id)) continue;
    const hasV = !!(p.versanti && p.versanti.length);
    if (!hasV && !p.snapped) continue;                                   // the frontend would not draw it anyway
    const r = { id: p.id, name: decodeEntities(p.name), lat: p.lat, lon: p.lon, elevation: p.elevation || 0 };
    const dd = hasV ? passDifficulty(p.versanti) : null;               // one scale for every file, old or new (scripts/lib/difficulty.mjs)
    if (dd || p.difficulty) r.difficulty = dd || p.difficulty;
    if (p.cat) r.cat = p.cat;
    if (p.surfaceLabel) r.surfaceLabel = p.surfaceLabel;
    if (p.trucks && p.trucks !== "rari") r.tk = p.trucks;                // trucks filter in v2 ("rari" = the default, left out)
    if (hasV && implausibleClimb(p)) r.q = 1;                          // implausible gradients (scripts/lib/plausible.mjs)
    if (p.snapped && !hasV) r.snapped = 1;                               // only what makes a top without sides worth a marker
    if (hasV) r.hasV = 1;                                                // "tracks exist, fetch them on demand"
    if (p.algo === "far-v1") r.algo = p.algo;                            // traced by hand (v2/lib/data.mjs mergeIndex); version and date of the others stay in the region file (31/12/2026: a third of the 22 MB)
    r.f = fi;                                                            // which region file holds the tracks (v2 fetches only that one)
    out.push(r); n++;
  }
  console.log("  " + f + ": " + n);
}

if (hidden) console.log("  not_climbs.json: " + hidden + " hidden");
const js = JSON.stringify(out, J5) + "\n";
await writeFile(dataPath("osm_index.json"), js, "utf8");
console.log("wrote osm_index.json (" + out.length + " passes, " + Math.round(js.length / 1024) + " KB)");
