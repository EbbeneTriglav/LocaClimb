/*
 * build_app_data.mjs - the light files the app starts from (data/app/, 26/12/2026). See v2/lib/data.mjs, "Light start".
 *
 * Runs at every Cloudflare deploy (wrangler.jsonc "build"), so the files are never committed: they always match the
 * data of the same deploy and no data job has to know about them. By hand: node scripts/build_app_data.mjs
 */
import { readFile, writeFile, rm, mkdir } from "node:fs/promises";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { dataPath } from "./lib/paths.mjs";
import { publishedPages } from "./build_seo_pages.mjs";
import { curatedClimbs, buildClimbs, packClimbs, inHome, zoneCounts, shardOf, setNameFixes, PACK_V } from "../v2/lib/data.mjs";

const PIECE = 300e3;   // bytes before compression: 60-90 kB on the wire
const json = async (f, empty) => { try { return JSON.parse(await readFile(dataPath(f), "utf8")); } catch (e) { if (empty === undefined) throw e; return empty; } };

export async function buildAppData(out = dataPath("app")) {
  const cx = vm.createContext({}); vm.runInContext(readFileSync(dataPath("passes_data.js"), "utf8") + ";globalThis.P = PASSES_DATA;", cx);
  const [idx, regions, overrides, fixes] = await Promise.all([json("osm_index.json"), json("osm_regions.json"), json("curated_overrides.json", {}), json("name_fixes.json", {})]);
  setNameFixes(fixes);
  const curated = curatedClimbs(JSON.parse(JSON.stringify(cx.P)), overrides), every = buildClimbs(idx, regions, curated), all = every.filter((c) => !c.curated);
  // the climbs with a page have the page's name in their address (#/s/mont-ventoux)
  const slugs = new Map([...publishedPages(fileURLToPath(new URL("../salite", import.meta.url)))].map(([slug, p]) => [p.id, slug]));
  for (const c of every) if (slugs.has(c.id)) c.slug = slugs.get(c.id);
  const home = all.filter((c) => inHome(c.lat, c.lon)), world = all.filter((c) => !inHome(c.lat, c.lon));

  await rm(out, { recursive: true, force: true }); await mkdir(out + "/r", { recursive: true });
  const shards = [];
  let files = 2;
  for (const [f, file] of regions.entries()) {
    const text = await readFile(dataPath(file), "utf8").catch(() => null);
    shards.push(0);
    if (!text) continue;
    const n = Math.max(1, Math.ceil(text.length / PIECE)), parts = Array.from({ length: n }, () => []);
    for (const p of JSON.parse(text)) if (p && p.versanti && p.versanti.length) parts[shardOf(p.id, n)].push(p);
    await Promise.all(parts.map((a, k) => writeFile(`${out}/r/${f}-${k}.json`, JSON.stringify(a))));
    shards[f] = n; files += n;
  }
  const twins = Object.fromEntries(curated.filter((c) => c.twins.length).map((c) => [c.id, c.twins.map((t) => [t.id, t.fs])]));
  await writeFile(out + "/index.json", JSON.stringify({ v: PACK_V, regions, shards, twins, slugs: Object.fromEntries(curated.filter((c) => c.slug).map((c) => [c.id, c.slug])), zones: zoneCounts(every), total: every.length, ...packClimbs(home) }));
  await writeFile(out + "/world.json", JSON.stringify(packClimbs(world)));
  return { home: home.length, world: world.length, files };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop())) {
  const t = Date.now();
  try {
    const r = await buildAppData();
    console.log(`data/app: ${r.home} climbs at start, ${r.world} on demand, ${r.files} files, ${((Date.now() - t) / 1000).toFixed(1)} s`);
  } catch (e) {
    // the site is worth more than its speed: without data/app/ the app reads the full files, so the deploy goes on
    await rm(dataPath("app"), { recursive: true, force: true });
    console.error("data/app NOT built, the app will start slowly:", e);
  }
}
