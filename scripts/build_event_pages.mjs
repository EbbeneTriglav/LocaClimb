#!/usr/bin/env node
/*
 * build_event_pages.mjs - writes the public pages of the events (scripts/lib/seo-events.mjs):
 *   eventi/<page>/index.html, eventi/<page>/salite.gpx, eventi/index.html, eventi/eventi.css, eventi/sitemap.xml
 * It runs at every Cloudflare deploy (wrangler.jsonc, "build"), like build_app_data.mjs: the pages are never committed and always
 * show the climbs of that same commit. An event gets a page when road_events.json gives it a "page" and event_pages.json its facts.
 *   node scripts/build_event_pages.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { load, sidesFromFiles, allSides } from "./build_seo_pages.mjs";
import { climbIds } from "../v2/lib/data.mjs";
import { trackWithEle } from "../v2/lib/climb.mjs";
import { distKm } from "../v2/lib/near.mjs";
import { closureFor, normalizeClosures } from "../v2/lib/closures.mjs";
import { SITE, sideRows, sitemapXml } from "./lib/seo.mjs";
import { stageClimbs, eventPage, eventsHub, EVENT_CSS, gpxOf, mainName } from "./lib/seo-events.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")); } catch { return d; } };

/* the points of a track between two km (the whole track without them); km = the length the side declares */
export function cutTrack(pts, part, km) {
  if (!part) return pts;
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + distKm(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]));
  const k = cum.at(-1) / km; return pts.filter((_, i) => cum[i] >= part[0] * k - 1e-3 && cum[i] <= part[1] * k + 1e-3);
}

/* the climb pages that exist: climb id -> slug, from the button of each page on disk. Only the climbs asked for */
function slugsOf(ids) {
  const want = new Set(ids), out = new Map(), dir = path.join(ROOT, "salite");
  for (const s of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
    const f = path.join(dir, s, "index.html"); if (!fs.existsSync(f)) continue;
    const m = fs.readFileSync(f, "utf8").match(/href="\/#\/s\/([^"?]+)["?]/), id = m && decodeURIComponent(m[1]);
    if (id && want.has(id)) out.set(id, s);
  }
  return out;
}

export function buildPages() {
  const defs = read("data/event_pages.json", { pages: {} }).pages, events = read("data/road_events.json", { events: [] }).events;
  const evs = events.filter((e) => e.page && defs[e.id]).sort((a, b) => a.date.localeCompare(b.date));
  const { climbs, regions, fixes } = load(), byId = climbIds(climbs), winter = normalizeClosures(read("data/winter_closures.json", {}));
  const used = new Map(); for (const e of evs) for (const k of defs[e.id].climbs) if (k.id) { const c = byId.get(k.id); if (c) used.set(k.id, c); }
  const sel = [...new Set(used.values())], sidesOf = sidesFromFiles(sel, regions), full = sidesFromFiles(sel, regions, true), slugs = slugsOf(sel.map((c) => c.id));
  const found = new Map([...used].map(([id, c]) => [id, { name: c.name, slug: slugs.get(c.id) || "", lat: c.lat, lon: c.lon, closure: closureFor(winter, c.lat, c.lon)?.note || "", rows: sideRows(allSides(c, sidesOf, fixes)) }]));
  const rides = read("data/giri/salite.json", {}), names = new Map(read("data/giri/giri.json", { giri: [] }).giri.map((g) => [g.id, g.nome]));
  const pages = evs.map((ev) => ({ ev, def: defs[ev.id], cs: stageClimbs(defs[ev.id], (id) => found.get(id) || null) }));
  return pages.map((p) => {
    const ids = [...new Set(p.cs.filter((c) => c.id).map((c) => c.id))], done = new Set();
    const tracks = p.cs.filter((c) => c.known && !done.has(c.id) && done.add(c.id)).map((c) => {
      const v = allSides(used.get(c.id), full, fixes).find((x) => x.side === c.rows[0].side);
      return v && (v.track || []).length > 10 ? { name: `${c.name} ${c.rows[0].side}`, pts: cutTrack(trackWithEle(v), c.rows[0].part, v.distance_km) } : null;
    }).filter(Boolean);
    const near = [...new Set(ids.flatMap((id) => rides[id] || []))].filter((g) => names.has(g) && fs.existsSync(path.join(ROOT, "giri", g, "index.html"))).slice(0, 6).map((g) => ({ name: names.get(g), url: `/giri/${g}/` }));
    const others = pages.filter((o) => o !== p && (p.def.stage ? o.def.race === p.def.race : !o.def.stage)).map((o) => ({ page: o.ev.page, name: mainName(o.def), way: `${o.def.from} - ${o.def.to}` }));
    return { ...p, gpx: tracks.length ? gpxOf(`${mainName(p.def)}: le salite`, tracks) : "", html: eventPage(p.ev, p.def, p.cs, { rides: near, gpx: tracks.length ? "salite.gpx" : "", others }) };
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const pages = buildPages(), out = path.join(ROOT, "eventi"), total = read("data/road_events.json", { events: [] }).events.length;
  fs.rmSync(out, { recursive: true, force: true });
  const put = (rel, text) => { const f = path.join(out, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
  for (const p of pages) { put(`${p.ev.page}/index.html`, p.html); if (p.gpx) put(`${p.ev.page}/salite.gpx`, p.gpx); }
  put("index.html", eventsHub(pages, total));
  put("eventi.css", EVENT_CSS + "\n");
  put("sitemap.xml", sitemapXml([{ loc: `${SITE}/eventi/` }, ...pages.map((p) => ({ loc: `${SITE}/eventi/${p.ev.page}/`, lastmod: p.def.checked }))]));
  console.log(`event pages: ${pages.length}`);
}
