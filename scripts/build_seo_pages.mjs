#!/usr/bin/env node
/*
 * build_seo_pages.mjs - writes the pages Google can index (see scripts/lib/seo.mjs):
 *   salite/<slug>/index.html   one page per climb, with its profile as a picture (altimetria-*.svg)
 *   salite/index.html          the hub (hardest climbs + A-Z)
 *   salite/indice/<l>/index.html  one page per initial
 *   giri/<id>/index.html     one page per recommended ride the app shows (scripts/lib/seo-giri.mjs)
 *   giri/index.html          the rides hub
 *   sitemap.xml, robots.txt
 *   _redirects               301 from the old address of a renamed climb to its page of today
 * The climbs are the app's own (v2/lib/data.mjs: the same merge of curated passes, index and
 * region files), so a page never shows numbers the app does not. Which climbs get a page:
 * every curated pass; the FAMOUS ones below; those of the races and of the app's events (namedClimbs); paved Italian climbs of difficulty >= 3; paved European climbs of
 * difficulty >= 7. Not: gravel, implausible gradients (flag "q"), names that are a street or a
 * placeholder ("Via ...", "Salita presso ..."). A rebuild with the same data changes no file: the
 * day of the run enters the sitemap only for a page that changed.
 *   node scripts/build_seo_pages.mjs            write
 *   node scripts/build_seo_pages.mjs --check    count only, write nothing
 */
import { closureFor, normalizeClosures } from "../v2/lib/closures.mjs";
import { cardRow } from "../v2/lib/home.mjs";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { compare, finder } from "./lib/official.mjs";
import { climbIds, mergeIndex, displayName, assignCountries, isGravel, setNameFixes, fixSides, COUNTRIES } from "../v2/lib/data.mjs";
import { passDifficulty } from "../v2/lib/difficulty.mjs";
import { sameOrigin, newSidesFor } from "../v2/lib/climb.mjs";
import { cleanSide } from "../v2/lib/profilefix.mjs";
import { pageGiri, giroPage, giriHub } from "./lib/seo-giri.mjs";
import { SITE, CSS, assignSlugs, sideRows, climbPage, hubPage, letterPage, initialOf, sitemapXml, robotsTxt, nearest, pageKey, movedPages, parseRedirects, redirectsTxt, sideImages, evenProfile, pageDate, sitemapDates } from "./lib/seo.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const D = path.join(ROOT, "data");
const CHECK = process.argv.includes("--check");
const readJson = (f, dflt) => { try { return JSON.parse(fs.readFileSync(path.join(D, f), "utf8")); } catch { return dflt; } };

export const STREET = /^(via|strada|str[aá]da|viale|vicolo|localit[aà]|frazione|salita presso|salita a \d+|salita senza|sp\s?\d+|ss\s?\d+)(?![\p{L}\p{N}])/iu;
const EUROPE = new Set(["FR", "CH", "AT", "SI", "ES", "DE", "AD", "HR", "PT", "BE", "NLLU", "GB", "GR", "NO", "CZ", "SK", "PL", "BA", "BAL", "RS", "BG", "RO", "HU", "IE"]);
/* Climbs people look for by name although they are not in passes_data.js (check of 81 famous climbs on Google, 31/12/2026):
   they get a page below the difficulty floor or when unpaved, a place in the lists of /salite/ and links from the pages
   around them. id -> a sentence the page must say, or "". The walls of Flanders, Huy and Bola del Mundo are traced by hand
   (data/far_climbs.json). Not here: Puy de Dome, closed to bikes outside of races. */
export const FAMOUS = new Map([
  ["osm-428627679", "Da Susa gli ultimi 8 km sono sterrati."],   // Colle delle Finestre
  // Strade Bianche: unpaved, and one is a street
  ["x-monte-sante-marie", "Settore sterrato della Strade Bianche, tutto saliscendi: qui dall'inizio, vicino ad Asciano, al punto più alto."], ["x-colle-pinzuto", "Settore sterrato della Strade Bianche."],
  ["x-le-tolfe", "Settore sterrato della Strade Bianche: qui la rampa dopo la discesa."], ["x-monteaperti", "Settore sterrato della Strade Bianche."], ["x-gt-san-martino-in-grania", "Settore sterrato della Strade Bianche."],
  ["x-via-santa-caterina", "L'ultimo muro della Strade Bianche, in centro a Siena, lastricato."],
  ["osm-853678264", ""], ["x-blockhaus", ""], ["osm-6033763793", ""], ["x-gt-etna", ""],   // Ghisallo, Blockhaus, Tre Cime di Lavaredo, Etna
  ["x-oropa", ""], ["x-sanluca", ""], ["osm-277908783", ""], ["osm-412129180", ""],   // Oropa, San Luca, Monte Bondone, Agnello
  ["osm-303971106", ""], ["osm-268079492", ""], ["osm-1826357031", ""], ["osm-354969806", ""],   // Nivolet, Sestriere, Valparola, Lombarda
  ["osm-2001818936", ""], ["osm-6126335144", ""], ["osm-285398742", ""], ["osm-60726578", ""],   // Gran San Bernardo, Piccolo San Bernardo, Aspin, Télégraphe
  ["osm-rt4777047x677705", ""], ["x-alpe-dhuez", ""], ["osm-1334330072", ""], ["osm-261767485", ""],   // Planche des Belles Filles, Alpe d'Huez, Ventoux, Tourmalet
  ["osm-5541498001", ""], ["osm-82606041", ""], ["osm-327042930", ""], ["osm-239981829", ""],   // Galibier, Croix de Fer, Glandon, Madeleine
  ["osm-355946949", ""], ["osm-240917310", ""], ["osm-2082655718", ""], ["osm-308005311", ""],   // Izoard, Iseran, Bonette, Aubisque
  ["x-col-de-peyresourde", ""], ["x-luz-ardiden", ""], ["x-hautacam", ""], ["osm-262903346", ""],   // Peyresourde, Luz Ardiden, Hautacam, Loze
  ["osm-11048486878", ""], ["osm-291336109", ""], ["osm-565646958", ""], ["osm-454117813", ""],   // Grand Colombier, Joux Plane, Granon, Vars
  ["x-lagos-de-covadonga", ""], ["osm-1123226364", ""], ["osm-2052976081", ""], ["osm-2551475287", ""],   // Covadonga, Sa Calobra, Angliru, Veleta
  ["x-la-pandera", ""], ["osm-1457531552", ""], ["osm-1456026791", ""], ["osm-1435921493", ""],   // La Pandera, Furka, Grimsel, Susten
  ["osm-1604293771", ""], ["osm-1479101970", ""], ["osm-1845679597", ""], ["osm-4936977615", ""],   // Klausen, Nufenen, San Bernardino, Gottardo
  ["osm-21835110", ""], ["osm-256041849", ""], ["osm-rt4692440x1094453", ""], ["osm-16521909", ""],   // Grossglockner, Kitzbüheler Horn, Sölden, Vršič
  ["osm-435247999", ""], ["x-la-redoute", ""], ["x-cauberg", ""],   // Transfăgărășan, La Redoute, Cauberg
  ["osm-5494813423", ""], ["osm-280343288", ""], ["x-paterberg", ""], ["x-oude-kwaremont", ""], ["x-mur-de-huy", ""],   // Muur, Koppenberg, Paterberg, Oude Kwaremont, Mur de Huy
  ["x-gt-cote-de-domancy", ""], ["x-laguna-negra", ""], ["x-gt-bardonecchia-jafferau", ""], ["x-orcieres-merlette", ""], ["osm-4644273077", ""],   // Domancy, Laguna Negra, Jafferau, Orcières-Merlette, Col de Romme
  ["x-piani-di-bobbio", "Il Giro d'Italia ci arriva per la prima volta sabato 22 maggio 2027, nella tappa 14."],
  ["x-bola-del-mundo", "Gli ultimi 3 km, dal Puerto de Navacerrada, sono su cemento."]
]);
/* The climbs people know: of Giro, Tour, Vuelta and classics (scripts/ref/official_climbs.json), of the app's events
   (data/road_events.json) and those already published, so a page does not go when its event is over (Rick 31/12/2026) */
export function wanted(c, named = new Set()) {
  if (c.curated || (FAMOUS.has(c.id) && !c.q)) return true;
  if (isGravel(c) || STREET.test(c.name || "")) return false;
  if (named.has(c.id)) return true;                    // a side with wrong gradients is left out by sideRows, the others stay
  if (c.q) return false;
  const d = c.difficulty || 0;
  return (c.cc === "IT" && d >= 3) || (EUROPE.has(c.cc) && d >= 7);
}

/* -> { ids: Set of climb ids, figures: Map(id -> the races' own numbers) } */
export function namedClimbs(climbs) {
  const byId = climbIds(climbs), find = finder(climbs), figures = new Map(), ids = new Set();
  const read = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")); } catch { return d; } };
  for (const r of read("scripts/ref/official_climbs.json", [])) { const c = find(r); if (c) { ids.add(c.id); figures.set(c.id, [...(figures.get(c.id) || []), ...r.m]); } }
  for (const id of (read("data/road_events.json", {}).events || []).flatMap((e) => e.climbs || [])) { const c = byId.get(String(id)); if (c) ids.add(c.id); }
  for (const id of WRONG) ids.delete(id);
  for (const p of publishedPages(path.join(ROOT, "salite")).values()) if (byId.has(p.id)) { ids.add(p.id); figures.delete(p.id); }
  return { ids, figures };
}
/* on another road in our data (claude/backlog-dati.md), without an official figure that says so */
const WRONG = new Set(["x-roche-aux-faucons"]);
/* a new page waits until our numbers are near the race's: gradient within a quarter, or the same climb from higher up (at
   least 60% of it, gradient within 40%: the top is steeper) */
export function near(figures, versanti) {
  return figures.some((m) => versanti.some((v) => {
    const x = compare(m, [v]), off = x && Math.abs(x.pct - m.pct) / m.pct;
    return x && (x.state === "ok" || (x.state === "corta" ? x.km >= m.km * 0.6 && off <= 0.4 : off <= 0.25)); }));
}

export function load() {
  const idx = readJson("osm_index.json", []), regions = readJson("osm_regions.json", []), ov = readJson("curated_overrides.json", {});
  const fixes = readJson("name_fixes.json", {});
  setNameFixes(fixes);
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(D, "passes_data.js"), "utf8") + ";this.PASSES_DATA = PASSES_DATA;", ctx);
  const curated = ctx.PASSES_DATA.map((p) => {
    const o = (!p.fixed && ov[p.id]) || {}, versanti = o.versanti && o.versanti.length ? o.versanti : p.versanti;
    return { ...p, lat: o.lat ?? p.lat, lon: o.lon ?? p.lon, difficulty: passDifficulty(versanti) ?? o.difficulty ?? p.difficulty, cat: o.cat ?? p.cat, versanti, curated: true, twins: [] };
  });
  const climbs = curated.concat(mergeIndex(idx, curated));
  for (const c of climbs) if (!c.curated) c.name = displayName(c);
  assignCountries(climbs, regions);
  return { climbs, regions, fixes };
}

/* the sides of the selected climbs, from the region files: each file read once, tracks dropped unless whole */
export function sidesFromFiles(sel, regions, whole = false) {
  const need = new Map();   // file index -> Set(id)
  const ask = (p) => { for (const f of p.fs || []) { if (!need.has(f)) need.set(f, new Set()); need.get(f).add(String(p.id)); } };
  for (const c of sel) { if (c.curated) (c.twins || []).forEach(ask); else { ask(c); (c.co || []).forEach(ask); } }
  const recs = new Map();   // "f|id" -> versanti
  for (const [f, ids] of [...need.entries()].sort((a, b) => a[0] - b[0])) {
    const file = regions[f]; if (!file) continue;
    let arr = [];
    try { arr = JSON.parse(fs.readFileSync(path.join(D, file), "utf8")); } catch { console.warn(`  ! ${file}: not readable, skipped`); continue; }
    for (const p of Array.isArray(arr) ? arr : arr.passes || []) {
      if (!ids.has(String(p.id))) continue;
      // the track is needed to space the profile, then only its ends (newSidesFor wants a real track)
      recs.set(`${f}|${p.id}`, (p.versanti || []).map(cleanSide).map((v) => ({ ...v, elevationProfile: evenProfile(v), track: whole ? v.track : Array.isArray(v.track) && v.track.length > 1 ? [v.track[0], v.track.at(-1)] : [] })));
    }
  }
  const of = (p) => { const vs = []; for (const f of p.fs || []) for (const v of recs.get(`${f}|${p.id}`) || []) if (!vs.some((w) => sameOrigin(v, w))) vs.push(v); return vs; };
  return of;
}

/* every side of a climb as the app shows it: curated + twins, or OSM + the climbs merged into it */
export function allSides(c, sidesOf, fixes) {
  if (c.curated) {
    let vs = (c.versanti || []).slice();
    for (const t of c.twins || []) vs = vs.concat(newSidesFor({ ...c, versanti: vs }, sidesOf(t)));
    return vs;
  }
  const vs = sidesOf(c);
  for (const o of c.co || []) for (const v of sidesOf(o)) if (!vs.some((w) => sameOrigin(v, w))) vs.push(v);
  fixSides(vs, fixes[c.id]);
  return vs;
}

export function build() {
  const { climbs, regions, fixes } = load();
  const { ids, figures } = namedClimbs(climbs), sel = climbs.filter((c) => wanted(c, ids));
  const sidesOf = sidesFromFiles(sel, regions);
  const entries = [];
  for (const c of sel) {
    const vs = allSides(c, sidesOf, fixes);
    const rows = sideRows(vs);
    if (!rows.length || (!wanted(c) && figures.has(c.id) && !near(figures.get(c.id), vs))) continue;
    entries.push({ c, rows, id: c.id, name: c.name, lat: c.lat, lon: c.lon, elevation: c.elevation, difficulty: c.difficulty, curated: !!c.curated, country: COUNTRIES[c.cc] || "" });
  }
  const slugs = assignSlugs(entries);
  for (const e of entries) e.slug = slugs.get(e);
  entries.sort((a, b) => a.slug.localeCompare(b.slug));
  return entries;
}

/* the climb pages now on disk, read before they are rewritten: slug -> { id, lat, lon, html } */
export function publishedPages(dir) {
  const old = new Map();
  for (const slug of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
    const f = path.join(dir, slug, "index.html");
    const html = fs.existsSync(f) && fs.readFileSync(f, "utf8"), k = html && pageKey(html);
    if (k) old.set(slug, { ...k, html });
  }
  return old;
}

function writeAll(entries) {
  const out = path.join(ROOT, "salite"), redir = path.join(ROOT, "_redirects");
  const past = fs.existsSync(redir) ? parseRedirects(fs.readFileSync(redir, "utf8")) : new Map();
  const old = publishedPages(out), moved = movedPages(old, past, entries), map = path.join(ROOT, "sitemap.xml");
  const dates = fs.existsSync(map) ? sitemapDates(fs.readFileSync(map, "utf8")) : new Map(), today = new Date().toISOString().slice(0, 10);
  fs.rmSync(out, { recursive: true, force: true });
  const put = (rel, text) => { const f = path.join(ROOT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
  const famous = entries.filter((e) => e.curated || FAMOUS.has(e.id));
  // written texts of the famous climbs, checked by hand; the winter note is the one the app shows
  const stories = readJson("climb_stories.json", {}), winter = normalizeClosures(readJson("winter_closures.json", {}));
  for (const e of entries) {
    const c = { ...e.c, name: e.name, country: e.country }, near = nearest(e, entries, 8, 40);
    const top = nearest(e, famous, 4, 80).filter((x) => !near.some((n) => n.slug === x.slug));
    const html = climbPage(c, e.slug, e.rows, near, top, stories[e.id], stories[e.id] ? closureFor(winter, e.lat, e.lon)?.note : "", FAMOUS.get(e.id));
    put(`salite/${e.slug}/index.html`, html);
    e.date = pageDate(old.get(e.slug)?.html, html, dates.get(`${SITE}/salite/${e.slug}/`), today);
    e.images = sideImages(c, e.slug, e.rows).filter(Boolean);
    for (const x of e.images) put(`salite/${e.slug}/${x.file}`, x.svg());
  }
  const byLetter = new Map();
  for (const e of entries) { const l = initialOf(e.name); if (!byLetter.has(l)) byLetter.set(l, []); byLetter.get(l).push(e); }
  const letters = [...byLetter.keys()].sort();
  put("salite/salite.css", CSS + "\n");
  // the climbs as short rows (numbers + little profile) for the app's start page (v2/lib/home.mjs), one per line
  put("salite/schede.json", "[\n" + entries.map((e) => JSON.stringify(cardRow({ ...e.c, name: e.name }, e.rows[0]))).join(",\n") + "\n]\n");
  put("salite/index.html", hubPage(entries, letters, FAMOUS));
  for (const l of letters) put(`salite/indice/${l}/index.html`, letterPage(l, byLetter.get(l)));
  const urls = [{ loc: `${SITE}/` }, { loc: `${SITE}/salite/` }, ...letters.map((l) => ({ loc: `${SITE}/salite/indice/${l}/` })),
    ...entries.map((e) => ({ loc: `${SITE}/salite/${e.slug}/`, lastmod: e.date, images: e.images.map((x) => SITE + x.url) }))];
  // the recommended rides (data/giri): the ones the app shows, with the profile of our own track
  const giri = pageGiri(readJson("giri/giri.json", { giri: [] }));
  fs.rmSync(path.join(ROOT, "giri"), { recursive: true, force: true });
  for (const g of giri) {
    let t = [];
    try { t = JSON.parse(fs.readFileSync(path.join(D, "giri", "tracce", `${g.id}.json`), "utf8")).t || []; } catch { /* no track file: page without profile */ }
    put(`giri/${g.id}/index.html`, giroPage(g, t, giri));
  }
  if (giri.length) { put("giri/index.html", giriHub(giri)); urls.push({ loc: `${SITE}/giri/` }, ...giri.map((g) => ({ loc: `${SITE}/giri/${g.id}/` }))); }
  put("sitemap.xml", sitemapXml(urls));
  put("robots.txt", robotsTxt());
  put("_redirects", redirectsTxt(moved));
  return { pages: entries.length, letters: letters.length, giri: giri.length, urls: urls.length, redirects: moved.size, images: entries.reduce((n, e) => n + e.images.length, 0) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const t0 = Date.now(), entries = build();
  const byC = {}; for (const e of entries) byC[e.country || "?"] = (byC[e.country || "?"] || 0) + 1;
  console.log(`climb pages: ${entries.length}`, byC);
  if (!CHECK) console.log("written:", writeAll(entries), `${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
