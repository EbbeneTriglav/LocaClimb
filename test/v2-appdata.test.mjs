// data/app/ (scripts/build_app_data.mjs + v2/lib/data.mjs "Light start"): the same climbs as the full index, in light files.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { packClimbs, unpackClimbs, buildClimbs, inHome, shardOf, zoneCounts, PACK_V } from "../v2/lib/data.mjs";

const read = (f) => JSON.parse(readFileSync(new URL("../data/" + f, import.meta.url), "utf8"));

test("packing keeps every field the app reads, on the real index", () => {
  const all = buildClimbs(read("osm_index.json").filter((_, i) => i % 7 === 0), read("osm_regions.json"), []);
  const back = unpackClimbs(JSON.parse(JSON.stringify(packClimbs(all))));
  assert.ok(all.length > 5000);
  assert.equal(back.length, all.length);
  const seen = (c) => ({ id: c.id, name: c.name, lat: c.lat, lon: c.lon, e: c.elevation || 0, d: c.difficulty || 0, cat: c.cat || "", s: c.surfaceLabel || "", tk: c.tk || "", cc: c.cc || null, q: c.q ? 1 : 0,
    fs: c.fs, co: c.co.map((o) => ({ id: o.id, fs: o.fs })) });
  for (let i = 0; i < all.length; i++) assert.deepEqual(seen(back[i]), seen(all[i]));
});

test("home is Europe with its islands: the rest comes on demand", () => {
  for (const [n, la, lo] of [["Stelvio", 46.53, 10.45], ["Teide", 28.27, -16.64], ["Nordkapp", 71.17, 25.78], ["Iceland", 64, -21], ["Etna", 37.7, 15], ["Crete", 35.2, 24.9], ["Sintra", 38.8, -9.4]])
    assert.equal(inHome(la, lo), true, n);
  for (const [la, lo] of [[39.7, -105.6], [40, 32], [31, -8], [4.6, -74]]) assert.equal(inHome(la, lo), false);
});

/* a tiny site served by a fake fetch */
const V = (side) => ({ side, distance_km: 10, gain: 700, avgGradient: 7, startLat: 46, startLon: 10, track: [[46, 10], [46.1, 10.1]] });
const climb = (id, lat, lon, f) => ({ id, name: "Passo " + id, lat, lon, elevation: 2000, difficulty: 7, cat: "HC", surfaceLabel: "Asfalto", cc: "IT", fs: [f], co: [] });
const eu = climb("osm-1", 46.5, 10.4, 0), us = climb("osm-9", 39.7, -105.6, 1);
const light = { "app/index.json": { v: PACK_V, regions: ["osm_passes.json", "osm_passes_us.json"], shards: [3, 1], twins: {}, zones: zoneCounts([eu, us]), total: 2, ...packClimbs([eu]) },
  "app/world.json": packClimbs([us]), ["app/r/0-" + shardOf("osm-1", 3) + ".json"]: [{ id: "osm-1", versanti: [V("Da A")] }], "app/r/1-0.json": [{ id: "osm-9", versanti: [V("Da B")] }] };
const full = { "osm_index.json": [{ id: "osm-1", name: "Passo osm-1", lat: 46.5, lon: 10.4, elevation: 2000, difficulty: 7, hasV: 1, f: 0 }], "osm_regions.json": ["osm_passes.json"],
  "osm_passes.json": [{ id: "osm-1", versanti: [V("Da A")] }] };
let asked = [], site = {}, realFetch;
before(() => { realFetch = globalThis.fetch; globalThis.fetch = async (u) => { const f = String(u).split("/data/")[1]; asked.push(f); return f in site ? { ok: true, json: async () => structuredClone(site[f]) } : { ok: false, status: 404, json: async () => { throw new Error("404"); } }; }; });
after(() => { globalThis.fetch = realFetch; });

test("light start: one index, the piece with the climb, the world only when needed", async () => {
  site = light; asked = [];
  const m = await import("../v2/lib/data.mjs?t=light");
  const [a, b] = await Promise.all([m.loadIndex(), m.loadIndex()]);
  assert.equal(a, b);
  assert.equal(asked.filter((f) => f === "app/index.json").length, 1, "two callers at start, one download");
  assert.equal(a.climbs.length, 1); assert.equal(a.total, 2);
  assert.equal((await m.getClimb("osm-1")).versanti[0].side, "Da A");
  assert.ok(!asked.some((f) => ["osm_index.json", "osm_passes.json", "app/world.json"].includes(f)), asked.join());
  let told = 0; m.onWorld(() => told++);
  assert.equal((await m.getClimb("osm-9")).versanti[0].side, "Da B");   // a link to a climb in Colorado
  await m.indexAt(39.7, -105.6);
  assert.equal(told, 1); assert.equal(asked.filter((f) => f === "app/world.json").length, 1);
  assert.equal(a.byId.get("osm-9").name, "Passo osm-9");
});

test("without data/app/ (local server, GitHub Pages) the full files still work", async () => {
  site = full; asked = [];
  const m = await import("../v2/lib/data.mjs?t=full");
  const st = await m.loadIndex();
  assert.equal(st.world, true); assert.equal(st.total, 1); assert.deepEqual(st.zones, { IT: 1 });
  assert.equal((await m.getClimb("osm-1")).versanti.length, 1);
  assert.equal(await m.loadWorld(), false);
});

test("a missing piece falls back to the whole region file", async () => {
  site = { ...light, "osm_passes.json": full["osm_passes.json"] }; delete site["app/r/0-" + shardOf("osm-1", 3) + ".json"];
  const m = await import("../v2/lib/data.mjs?t=hole");
  await m.loadIndex();
  assert.equal((await m.getClimb("osm-1")).versanti.length, 1);
});
