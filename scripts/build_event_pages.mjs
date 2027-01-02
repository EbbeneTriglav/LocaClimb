#!/usr/bin/env node
/*
 * build_event_pages.mjs - writes the public pages of the events (scripts/lib/seo-events.mjs):
 *   eventi/<page>/index.html, eventi/<page>/salite.gpx, eventi/<page>/percorso.gpx (a ride of ours on the whole course), eventi/index.html, eventi/eventi.css, eventi/sitemap.xml
 * It runs at every Cloudflare deploy (wrangler.jsonc, "build"), like build_app_data.mjs: the pages are never committed and always
 * show the climbs of that same commit. Every event of road_events.json with a "page" gets one: the facts come from event_pages.json, or from the event itself (autoDef).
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
import { stageClimbs, autoDef, eventPage, eventsHub, EVENT_CSS, SHARE_JS, gpxOf, mainName, longDate, courseOf } from "./lib/seo-events.mjs";
import { cardFacts, cardFile } from "./lib/event-card.mjs";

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
  const evs = events.filter((e) => e.page).sort((a, b) => a.date.localeCompare(b.date));
  const { climbs, regions, fixes } = load(), byId = climbIds(climbs), winter = normalizeClosures(read("data/winter_closures.json", {}));
  const used = new Map(); for (const e of evs) for (const id of defs[e.id] ? defs[e.id].climbs.map((k) => k.id).filter(Boolean) : e.climbs) { const c = byId.get(id); if (c) used.set(id, c); }
  const sel = [...new Set(used.values())], sidesOf = sidesFromFiles(sel, regions), full = sidesFromFiles(sel, regions, true), slugs = slugsOf(sel.map((c) => c.id));
  const found = new Map([...used].map(([id, c]) => [id, { name: c.name, slug: slugs.get(c.id) || "", lat: c.lat, lon: c.lon, closure: closureFor(winter, c.lat, c.lon)?.note || "", rows: sideRows(allSides(c, sidesOf, fixes)) }]));
  const rides = read("data/giri/salite.json", {}), giri = read("data/giri/giri.json", { giri: [] }).giri, names = new Map(giri.map((g) => [g.id, g.nome])), courses = read("data/event_routes.json", { routes: {} }).routes;
  const find = (id) => found.get(id) || null, pages = evs.map((ev) => { const def = defs[ev.id] || autoDef(ev, find); return { ev, def, cs: stageClimbs(def, find) }; });
  return pages.map((p) => {
    const ids = [...new Set(p.cs.filter((c) => c.id).map((c) => c.id))], done = new Set();
    // the race's sides; of an event whose sides we do not know, all of them
    const tracks = p.cs.filter((c) => (c.known || p.def.auto) && c.id && !done.has(c.id) && done.add(c.id)).flatMap((c) => c.rows.map((r) => {
      const v = allSides(used.get(c.id), full, fixes).find((x) => x.side === r.side);
      return v && (v.track || []).length > 10 ? { name: `${c.name} ${r.side}`, pts: cutTrack(trackWithEle(v), r.part, v.distance_km) } : null;
    })).filter(Boolean);
    const near = [...new Set(ids.flatMap((id) => rides[id] || []))].filter((g) => names.has(g) && fs.existsSync(path.join(ROOT, "giri", g, "index.html"))).slice(0, 6).map((g) => ({ name: names.get(g), url: `/giri/${g}/` }));
    const at = pages.indexOf(p), alike = (o) => o !== p && (p.def.auto ? o.def.auto && o.ev.type === p.ev.type : p.def.stage ? o.def.race === p.def.race : !o.def.stage && !o.def.auto);
    const others = pages.filter(alike).sort((a, b) => (p.def.auto ? Math.abs(pages.indexOf(a) - at) - Math.abs(pages.indexOf(b) - at) : 0)).slice(0, p.def.auto ? 6 : 99).sort((a, b) => pages.indexOf(a) - pages.indexOf(b))
      .map((o) => ({ page: o.ev.page, name: mainName(o.def), way: o.def.auto ? longDate(o.ev.date) : `${o.def.from} - ${o.def.to}` }));
    const facts = cardFacts(p.ev, p.def, p.cs), card = { facts, file: cardFile(p.ev.page, facts) }, k = courses[p.ev.id], ours = k && k.giro ? giri.find((g) => g.id === k.giro) : k && k.track ? read(`data/event_tracks/${p.ev.id}.json`) : null;
    if (k && (k.giro || k.track) && !ours) throw new Error(`${p.ev.id}: ${k.giro ? `ride ${k.giro}` : "track"} not found`);
    const course = ours ? gpxOf(mainName(p.def), [{ name: mainName(p.def), pts: ours.t || read(`data/giri/tracce/${ours.id}.json`).t }]) : "";
    return { ...p, card, course, gpx: tracks.length ? gpxOf(`${mainName(p.def)}: le salite`, tracks) : "", html: eventPage(p.ev, p.def, p.cs, { rides: near, gpx: tracks.length ? "salite.gpx" : "", others, route: courseOf(p.ev, k, ours), image: fs.existsSync(path.join(ROOT, "og", card.file)) ? `/og/${card.file}` : "" }) };
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const pages = buildPages(), out = path.join(ROOT, "eventi"), total = read("data/road_events.json", { events: [] }).events.length;
  fs.rmSync(out, { recursive: true, force: true });
  const put = (rel, text) => { const f = path.join(out, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
  for (const p of pages) { put(`${p.ev.page}/index.html`, p.html); if (p.gpx) put(`${p.ev.page}/salite.gpx`, p.gpx); if (p.course) put(`${p.ev.page}/percorso.gpx`, p.course); }
  put("index.html", eventsHub(pages, total));
  put("eventi.css", EVENT_CSS + "\n"); put("condividi.js", SHARE_JS);
  put("sitemap.xml", sitemapXml([{ loc: `${SITE}/eventi/` }, ...pages.map((p) => ({ loc: `${SITE}/eventi/${p.ev.page}/`, lastmod: p.def.checked }))]));
  console.log(`event pages: ${pages.length}`);
}
