#!/usr/bin/env node
/*
 * build_giri_salite.mjs - data/giri/salite.json: for each climb, the traced giri that ride over its top
 * ({ "<climb id>": ["<giro id>", ...] }). No network: our tracks (data/giri/tracce) + the app's climbs
 * (curated passes + osm_index, difficulty >= 2). build_giri.mjs runs it at the end of every run.
 *   node scripts/build_giri_salite.mjs
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { DATA_DIR } from "./lib/paths.mjs";
import { climbGrid, climbsOnTrack } from "./lib/giri.mjs";

const D = (...f) => path.join(DATA_DIR, ...f);
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };

export function buildGiriSalite() {
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(D("passes_data.js"), "utf8") + ";this.P = PASSES_DATA;", ctx);
  const climbs = ctx.P.map((p) => ({ id: String(p.id), lat: p.lat, lon: p.lon, ele: p.elevation }))
    .concat(readJson(D("osm_index.json"), []).filter((p) => (p.difficulty || 0) >= 2).map((p) => ({ id: String(p.id), lat: p.lat, lon: p.lon, ele: p.elevation })));
  const grid = climbGrid(climbs), out = {};
  for (const g of readJson(D("giri", "giri.json"), { giri: [] }).giri) {
    if (!g.calcolo || g.calcolo.esito !== "ok") continue;
    const t = readJson(D("giri", "tracce", `${g.id}.json`), null);
    for (const id of climbsOnTrack(t && t.t, grid)) (out[id] ||= []).push(g.id);
  }
  const sorted = Object.fromEntries(Object.keys(out).sort().map((k) => [k, out[k].sort()]));
  fs.writeFileSync(D("giri", "salite.json"), JSON.stringify(sorted) + "\n");
  return Object.keys(sorted).length;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log("salite con giri:", buildGiriSalite());
