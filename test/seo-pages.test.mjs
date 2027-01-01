// The pages for search engines (scripts/lib/seo.mjs + scripts/build_seo_pages.mjs): one static page per
// climb at /salite/<slug>/, because Google does not index the app's #/s/<id> addresses.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { slugify, assignSlugs, esc, sideRows, climbPage, hubPage, letterPage, initialOf, sitemapXml, robotsTxt, nearest, profileSvg, pageDate, SITE, pageKey, movedPages, parseRedirects, redirectsTxt, sideImages, evenProfile } from "../scripts/lib/seo.mjs";
import { wanted, near, STREET, build, FAMOUS } from "../scripts/build_seo_pages.mjs";

const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const SIDE = { side: "Da Prato allo Stelvio", distance_km: 24.4, startElevation: 915, endElevation: 2757, avgGradient: 7.6, maxGradient: 12, elevationProfile: [915, 1300, 1800, 2300, 2757] };

test("slugify: accents, German letters, punctuation, empty names", () => {
  assert.equal(slugify("Passo dello Stelvio / Stilfser Joch"), "passo-dello-stelvio-stilfser-joch");
  assert.equal(slugify("Col de l'Iseran"), "col-de-l-iseran");
  assert.equal(slugify("Großglockner Hochalpenstraße"), "grossglockner-hochalpenstrasse");
  assert.equal(slugify("Ötztaler Höhe"), "otztaler-hohe");
  assert.equal(slugify("Vršič"), "vrsic");
  assert.equal(slugify("   "), "salita");
  assert.ok(slugify("a ".repeat(100)).length <= 80);
  assert.ok(!slugify("x".repeat(79) + " y").endsWith("-"));
});

test("assignSlugs: unique, the curated climb keeps the plain name, same name -> top height -> id", () => {
  const osm = { id: "osm-1", name: "Passo Gavia", elevation: 2621 };
  const cur = { id: "gavia", name: "Passo Gavia", elevation: 2621, curated: true };
  const other = { id: "osm-2", name: "Passo Gavia", elevation: 2621 };
  const s = assignSlugs([osm, other, cur]);
  assert.equal(s.get(cur), "passo-gavia");
  assert.equal(s.get(osm), "passo-gavia-2621");
  assert.equal(s.get(other), "passo-gavia-osm-2");
  assert.equal(new Set(s.values()).size, 3);
});

test("sideRows: only plausible sides, hardest first, no duplicate label", () => {
  const rows = sideRows([
    { side: "Da Bormio", distance_km: 21.5, startElevation: 1225, endElevation: 2757 },
    SIDE,
    { ...SIDE },                                                         // same side from a second file
    { side: "Rotto", distance_km: 5, startElevation: 2000, endElevation: 1900 },
    { side: "Corto", distance_km: 0.2, startElevation: 100, endElevation: 150 },
    { side: "Galleria", distance_km: 3, startElevation: 500, endElevation: 800, maxGradient: 34 }   // "Dati da verificare" in the app
  ]);
  assert.deepEqual(rows.map((r) => r.side), ["Da Prato allo Stelvio", "Da Bormio"]);
  assert.equal(rows[0].gain, 1842);
  assert.ok(Math.abs(rows[1].avg - 1532 / 215) < 1e-9, "average computed when the side has none");
  assert.equal(rows[1].hard, null);
});

test("the hardest side is the hardest to ride, not the one with more metres (Zoncolan, Gavia)", () => {
  const side = (name, km, a, b) => ({ side: name, distance_km: km, startElevation: a, endElevation: b });
  const first = (vs) => sideRows(vs)[0].side;
  assert.equal(first([side("Da Sutrio", 13.2, 532, 1729), side("Da Ovaro", 9.3, 560, 1729)]), "Da Ovaro");
  assert.equal(first([side("Da Bormio", 24.4, 1225, 2610), side("Da Ponte di Legno", 20.6, 1252, 2610)]), "Da Ponte di Legno");
  assert.equal(first([side("Corto e ripido", 1, 100, 200), side("Lungo", 10, 100, 800)]), "Lungo", "a short ramp does not beat a real climb");
});

test("climb page: title, description, canonical, JSON-LD, link into the app", () => {
  const c = { id: "stelvio", name: "Passo dello Stelvio", lat: 46.5287, lon: 10.4531, elevation: 2757, difficulty: 10, cat: "HC", country: "Italia" };
  const html = climbPage(c, "passo-dello-stelvio", sideRows([SIDE]), [{ name: "Passo Gavia", slug: "passo-gavia", km: 25.2 }]);
  assert.match(html, /<title>Passo dello Stelvio in bici: da Prato allo Stelvio 24,4 km al 7,6% \| LocaRide<\/title>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/locaride\.app\/salite\/passo-dello-stelvio\/">/);
  assert.match(html, /<meta name="description" content="[^"]{60,300}">/);
  assert.match(html, /<html lang="it">/);
  assert.ok(html.includes('href="/#/s/stelvio?da=Da%20Prato%20allo%20Stelvio"'), "the button opens the climb in the app, on the side of the page");
  assert.ok(html.includes('href="/salite/passo-gavia/"'), "nearby climbs are linked");
  assert.ok(html.includes("+1842 m") && html.includes("il chilometro più duro all&#39;8,2%") && !html.includes("12%"));
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  assert.equal(ld["@type"], "TouristAttraction");
  assert.equal(ld.geo.elevation, 2757);
  assert.equal((html.match(/<script/g) || []).length, 1, "no script but the JSON-LD data block");
  assert.ok(html.includes('<img class="px" src="/api/px?p=salite/passo-dello-stelvio" width="1" height="1" alt="">'), "the view is counted without a script");
  assert.ok(!/ on\w+=/.test(html), "no inline handlers");
  assert.ok(html.includes("OpenStreetMap") && html.includes("ODbL"), "ODbL attribution");
});

test("climb page: names and sides from the data are escaped (also inside JSON-LD)", () => {
  const c = { id: "osm-<x>", name: '<img src=x onerror=alert(1)> "Col"', lat: 45, lon: 7 };
  const html = climbPage(c, "col", sideRows([{ ...SIDE, side: "</script><script>alert(2)</script>" }]));
  assert.ok(!html.includes("<img src=x"));
  assert.ok(!html.includes("<script>alert(2)"));
  assert.equal((html.match(/<script/g) || []).length, 1);
  assert.ok(html.includes('href="/#/s/osm-%3Cx%3E?da=%3C%2Fscript%3E%3Cscript%3Ealert(2)%3C%2Fscript%3E"'));
  assert.equal(esc(`<a href="x">'&`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;");
  assert.match(profileSvg(sideRows([SIDE])[0]), /^<svg viewBox="0 0 640 160"/);
});

test("hub and letter pages, initials", () => {
  const e = [{ name: "Zoncolan", slug: "zoncolan", difficulty: 10, elevation: 1750, country: "Italia" }, { name: "Alpe d'Huez", slug: "alpe-d-huez", difficulty: 9, country: "Francia" }];
  const hub = hubPage(e, ["a", "z"]);
  assert.match(hub, /<link rel="canonical" href="https:\/\/locaride\.app\/salite\/">/);
  assert.ok(hub.includes('href="/salite/indice/z/"') && hub.indexOf("Zoncolan") < hub.indexOf("Alpe d&#39;Huez"), "hardest first");
  const z = letterPage("z", [e[0]]);
  assert.match(z, /<h1>Salite con la Z<\/h1>/);
  assert.ok(z.includes('href="/salite/zoncolan/"'));
  assert.equal(initialOf("Ötztaler"), "o");
  assert.equal(initialOf("1000 Miglia"), "0-9");
});

test("sitemap, robots and nearest", () => {
  const xml = sitemapXml([{ loc: `${SITE}/` }, { loc: `${SITE}/salite/a&b/`, lastmod: "2026-11-11" }]);
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  assert.ok(xml.includes("<loc>https://locaride.app/salite/a&amp;b/</loc><lastmod>2026-11-11</lastmod>"));
  const r = robotsTxt();
  assert.match(r, /^Sitemap: https:\/\/locaride\.app\/sitemap\.xml$/m);
  for (const p of ["/__/", "/api/"]) assert.ok(r.includes(`Disallow: ${p}`), p);
  assert.ok(!/^Disallow: \/$/m.test(r) && !r.includes("Disallow: /salite"), "the pages stay crawlable");
  const a = { name: "A", slug: "a", lat: 46, lon: 10 }, b = { name: "B", slug: "b", lat: 46.1, lon: 10 }, far = { name: "F", slug: "f", lat: 47, lon: 10 };
  const n = nearest(a, [a, b, far], 8, 40);
  assert.deepEqual(n.map((x) => x.slug), ["b"]);
  assert.ok(Math.abs(n[0].km - 11.06) < 0.1);
});

test("a renamed climb: the old address goes to today's page, never through a chain", () => {
  const c = { id: "osm-1", name: "Valico Campolieto", lat: 41.63, lon: 14.76, elevation: 900 };
  assert.deepEqual(pageKey(climbPage(c, "x", sideRows([SIDE]))), { id: "osm-1", lat: 41.63, lon: 14.76 });
  const entries = [{ ...c, slug: "valico-campolieto" }, { id: "osm-9", name: "B", slug: "b", lat: 45, lon: 9 }];
  const old = new Map([["valico-di-campolieto", { id: "osm-1", lat: 41.63, lon: 14.76 }], ["b-old", { id: "osm-2", lat: 45.0005, lon: 9 }],
    ["gone", { id: "osm-3", lat: 40, lon: 9 }], ["b", { id: "osm-9", lat: 45, lon: 9 }]]);
  const past = new Map([["older", "valico-di-campolieto"], ["b", "b-old"], ["lost", "gone"], ["kept", "b"]]);
  const m = movedPages(old, past, entries);
  assert.deepEqual(Object.fromEntries(m), { "valico-di-campolieto": "valico-campolieto", "b-old": "b", older: "valico-campolieto", kept: "b" });
  assert.deepEqual(parseRedirects(redirectsTxt(m)), m);
});

test("profile: samples sit at their distance along the track, not evenly (hairpins have more points)", () => {
  // 10 km: a straight of 9 km drawn with 2 points, then 1 km of hairpins with 8
  const track = [[45, 10], [45.0809, 10], ...Array.from({ length: 8 }, (_, i) => [45.0809 + (i + 1) * 0.00112, 10])];
  const v = { distance_km: 10, elevationProfile: [500, 590, 600, 610, 620, 630, 640, 650, 660, 670], track };
  const p = evenProfile(v, 10);
  assert.equal(p[0], 500); assert.equal(p.at(-1), 670);
  assert.ok(Math.abs(p[9] - 590) <= 1, `km 9: ${p[9]} m`);
  assert.deepEqual(evenProfile({ distance_km: 10, elevationProfile: p, track: [track[0], track.at(-1)] }, 10), p, "already even: unchanged");
});

test("profile pictures: a file of its own, with alt text, in the page, the JSON-LD and the sitemap", () => {
  const c = { id: "stelvio", name: 'Passo "X" & <b>', lat: 46.5, lon: 10.4, curated: true };
  const rows = sideRows([SIDE, { ...SIDE, side: "Da Bormio", distance_km: 21.5, startElevation: 1225 }, { ...SIDE, side: "Corto", distance_km: 9, startElevation: 2300, elevationProfile: [] }]);
  const im = sideImages(c, "passo-x", rows), html = climbPage(c, "passo-x", rows);
  assert.deepEqual(im.map((x) => x && x.url), ["/salite/passo-x/altimetria-passo-x-da-prato-allo-stelvio.svg", "/salite/passo-x/altimetria-passo-x-da-bormio.svg", null]);
  assert.equal(sideImages({ ...c, curated: false }, "passo-x", rows).filter(Boolean).length, 1, "one picture for the other climbs");
  assert.ok(html.includes(`<img src="${im[0].url}" width="1200" height="630" alt="Altimetria Passo &quot;X&quot; &amp; &lt;b&gt; da Prato allo Stelvio: 24,4 km`));
  assert.equal((html.match(/<svg /g) || []).length, 1, "no profile data: drawn in the page as before");
  assert.equal(JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]).image.length, 2);
  const svg = im[0].svg();
  assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"') && svg.includes("+1842 m"));
  assert.ok(!/NaN|undefined|<b>|style=|<script|href=/.test(svg));
  assert.match(sitemapXml([{ loc: "a", images: ["b.svg"] }]), /xmlns:image=.*<image:image><image:loc>b\.svg<\/image:loc><\/image:image><\/url>/s);
});

test("published files stay under Cloudflare's 20,000 per deploy", { skip: !existsSync(new URL("../salite/index.html", import.meta.url)) }, () => {
  let n = 0;
  for (const d of readdirSync(new URL("../salite/", import.meta.url), { withFileTypes: true })) n += d.isDirectory() ? readdirSync(new URL(`../salite/${d.name}/`, import.meta.url)).length : 1;
  assert.ok(n < 16500, `${n} files in salite/: keep room for the app and its data`);
});

test("_redirects: every target is a page, no source is one, within Cloudflare's limit", { skip: !existsSync(new URL("../_redirects", import.meta.url)) }, () => {
  const m = parseRedirects(read("_redirects")), page = (s) => existsSync(new URL(`../salite/${s}/index.html`, import.meta.url));
  assert.ok(m.size <= 2000, `${m.size} lines`);
  for (const [a, b] of m) assert.ok(!page(a) && page(b), `${a} -> ${b}`);
});

test("which climbs get a page: curated always; no gravel, flagged or street names; difficulty floors", () => {
  assert.equal(wanted({ curated: true, difficulty: 1 }), true);
  assert.equal(wanted({ cc: "IT", difficulty: 3, name: "Colle di Superga" }), true);
  assert.equal(wanted({ cc: "IT", difficulty: 2, name: "Colle" }), false);
  assert.equal(wanted({ cc: "FR", difficulty: 6, name: "Col" }), false);
  assert.equal(wanted({ cc: "FR", difficulty: 7, name: "Col" }), true);
  assert.equal(wanted({ cc: "IT", difficulty: 8, name: "Colle", q: 1 }), false);
  assert.equal(wanted({ cc: "IT", difficulty: 8, name: "Colle", surfaceLabel: "sterrato" }), false);
  assert.equal(wanted({ cc: "US", difficulty: 9, name: "Mount" }), false);
  assert.equal(wanted({ id: "osm-285398742", cc: "FR", difficulty: 6, name: "Col d'Aspin" }), true, "a famous climb below the floor");
  assert.equal(wanted({ id: "osm-428627679", cc: "IT", difficulty: 10, name: "Colle delle Finestre", surfaceLabel: "sterrato" }), true, "famous although unpaved");
  assert.equal(wanted({ id: "x-cauberg", cc: "NLLU", difficulty: 2, name: "Cauberg", q: 1 }), false, "doubtful numbers never, famous or not");
  for (const n of ["Via Roma", "Salita presso Bellagio", "SP 583", "Località Pian"]) assert.ok(STREET.test(n), n);
  assert.ok(!STREET.test("Passo Vivione"));
});

test("sitemap date: the day the page last changed, not the day of the data (31/12/2026)", () => {
  const c = { id: "x", name: "Mont Ventoux", lat: 44.17, lon: 5.28 }, rows = sideRows([SIDE]);
  const a = climbPage(c, "x", rows, [{ name: "Altra", slug: "altra", km: 3 }]), b = climbPage(c, "x", rows, [{ name: "Nuova vicina", slug: "nuova", km: 2 }]);
  const richer = climbPage(c, "x", rows, [], [], { title: "altimetria", promise: "Tutto.", checked: "2026-12-25" });
  assert.equal(pageDate(a, a, "2027-01-05", "2027-02-01"), "2027-01-05", "same page: the date stays");
  assert.equal(pageDate(a, b, "2027-01-05", "2027-02-01"), "2027-01-05", "only the links to the neighbours changed: not a new page");
  assert.equal(pageDate(a, richer, "2027-01-05", "2027-02-01"), "2027-02-01");
  assert.equal(pageDate(null, a, null, "2027-02-01"), "2027-02-01", "a new page");
  assert.equal(pageDate(a, a, "2026-11-28", "2027-02-01"), "2026-12-26", "the old dates were the data's: every page changed on 26/12/2026");
  assert.equal(pageDate(a, a, null, "2027-02-01"), "2026-12-26");
});

test("_headers: the climb pages have their own strict policy", () => {
  const h = read("_headers"), i = h.indexOf("\n/salite/*\n");
  assert.ok(i > 0, "a /salite/* block");
  const csp = h.slice(i).split("\n")[2].replace(/^\s*Content-Security-Policy:\s*/, "");
  const dir = (n) => (csp.split(";").map((d) => d.trim().split(/\s+/)).find((d) => d[0] === n) || []).slice(1);
  assert.deepEqual(dir("script-src"), ["https://static.cloudflareinsights.com"]);
  assert.deepEqual(dir("style-src"), ["'self'"]);
  assert.deepEqual(dir("object-src"), ["'none'"]);
  assert.ok(dir("frame-ancestors").length && dir("base-uri").length);
});

test("a new page waits for numbers near the race's", () => {
  const side = (km, pct) => ({ side: "Da X", distance_km: km, avgGradient: pct, elevationProfile: Array.from({ length: 11 }, (_, i) => 100 + km * pct * i) });
  assert.equal(near([{ km: 10, pct: 8 }], [side(10, 7.8)]), true);
  assert.equal(near([{ km: 10, pct: 8 }], [side(10, 5)]), false, "another road");
  assert.equal(near([{ km: 10, pct: 8 }], [side(7, 8.5)]), true, "the same climb from higher up");
  assert.equal(near([{ km: 10, pct: 8 }], [side(3, 8)]), false);
  assert.equal(near([{ km: 10, pct: 8 }, { km: 5, pct: 5 }], [side(5, 5)]), true, "one figure is enough: the race has used two sides");
});

test("the real data: unique slugs, a sane number of pages, the famous climbs are there", () => {
  const entries = build();
  assert.ok(entries.length > 1000 && entries.length < 15000, `${entries.length} pages (Cloudflare: 20,000 files per deploy)`);
  assert.equal(new Set(entries.map((e) => e.slug)).size, entries.length);
  for (const e of entries) assert.match(e.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  for (const id of FAMOUS.keys()) assert.ok(entries.some((x) => x.id === id), `famous climb without a page: ${id}`);
  const page = (id) => entries.find((x) => x.id === id);
  assert.equal(page("osm-6033763793").slug, "tre-cime-di-lavaredo-rifugio-auronzo");
  assert.ok(page("osm-285398742").rows.some((r) => r.side === "Da Campan"));
  assert.match(climbPage(page("osm-428627679").c, "f", page("osm-428627679").rows, [], [], null, "", FAMOUS.get("osm-428627679")), /ultimi 8 km sono sterrati/);
  const gh = page("osm-853678264"), gp = climbPage(gh.c, gh.slug, gh.rows, [], [], JSON.parse(read("data/climb_stories.json"))["osm-853678264"]);
  assert.match(gp, /<title>Madonna del Ghisallo in bici: /); assert.match(gp, /Colle del Ghisallo, o Madonna del Ghisallo, ha 2 versanti/);
  assert.equal(gh.slug, "colle-del-ghisallo", "the address does not change");
  const romme = page("osm-4644273077"), shown = climbPage(romme.c, "r", romme.rows);   // a closed side is on the page, and the page says so
  assert.ok(romme.rows.some((r) => r.side === "Da Cluses"));
  assert.match(shown, /Da Cluses: strada chiusa per OpenStreetMap\.<\/strong> Motivo: .*Verifica prima di partire, o chiedi a chi è del posto/);
  assert.equal(shown.split("strada chiusa").length, 2, "only the closed side");
  // the climbs of the races and of the events have a page, unless our numbers are far from the race's (Rick 31/12/2026)
  const names = new Set(entries.map((e) => e.name));
  for (const n of ["Col du Soulor", "Col des Aravis", "Col de Marie-Blanque", "Cormet de Roselend", "Madonna di Campiglio", "Le Markstein (Trehkopf)", "Passo San Boldo", "Kirkstone Pass"]) assert.ok(names.has(n), n);
  assert.ok(!names.has("Col du Haag"), "on another road in our data");
  for (const n of ["Côte de Stockeu", "Monte Sante Marie", "Colle Pinzuto"]) assert.ok(names.has(n), n + ": traced by hand on 01/01/2027");
  // the same climb twice: only the real one, and the old page and the old link lead to it
  const moved = movedPages(new Map([["tete-de-la-grave", { id: "osm-2607941217", lat: 44.18, lon: 5.31 }]]), new Map(), entries);
  assert.ok(!names.has("Tête de la Grave")); assert.equal(moved.get("tete-de-la-grave"), "mont-ventoux");
  assert.deepEqual(page("osm-1334330072").rows.map((r) => r.side).sort(), ["Da Bédoin", "Da Malaucène", "Da Sault"], "no side twice");
  const hub = hubPage(entries, ["a"], FAMOUS);
  for (const id of ["osm-1334330072", "osm-428627679"]) assert.ok(hub.includes(`/salite/${page(id).slug}/`), id);
  for (const id of ["stelvio", "gavia", "mortirolo"]) {
    const e = entries.find((x) => x.id === id);
    assert.ok(e, id);
    assert.ok(e.rows.length >= 2, `${id}: ${e.rows.length} sides`);
  }
});

test("the published pages match the generator (when they have been written)", { skip: !existsSync(new URL("../salite/index.html", import.meta.url)) }, () => {
  const dirs = readdirSync(new URL("../salite/", import.meta.url), { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== "indice").length;
  const sm = read("sitemap.xml"), urls = (sm.match(/<loc>/g) || []).length;
  assert.ok(sm.includes(`<loc>${SITE}/salite/</loc>`));
  assert.ok(urls >= dirs + 2, `${urls} urls for ${dirs} pages`);
  assert.ok(read("robots.txt").includes("Sitemap:"));
});

test("the pages refresh themselves after every data build (.github/workflows/seo-pages.yml)", () => {
  const wf = read(".github/workflows/seo-pages.yml");
  const names = JSON.parse(wf.match(/workflows: (\[.*\])/)[1]);
  const dataWorkflows = ["osm-expand.yml", "osm-refresh.yml", "osm-discover.yml", "osm-border.yml"]
    .map((f) => read(".github/workflows/" + f).match(/^name: (.+)$/m)[1].trim());
  assert.deepEqual(names.slice().sort(), dataWorkflows.slice().sort(), "workflow_run must list the data builds by their exact names");
  assert.match(wf, /conclusion == 'success'/, "only after a build that succeeded");
  assert.match(wf, /group: seo-pages\n\s+cancel-in-progress: true/, "own queue: never a pending data build pushed out of osm-data");
  assert.ok(!/group: osm-data/.test(wf));
  for (const p of ["data/passes_data.js", "data/curated_overrides.json", "data/name_fixes.json", "scripts/lib/seo.mjs", "v2/lib/data.mjs"]) assert.ok(wf.includes(`"${p}"`), p);
  assert.match(wf, /node scripts\/build_seo_pages\.mjs/);
  assert.match(wf, /node --test test\/seo-pages\.test\.mjs \|\| \{/, "pages are tested before they are published");
  assert.match(wf, /git add -A salite giri sitemap\.xml robots\.txt _redirects/, "it commits only its own output (climb and ride pages)");
  assert.match(wf, /for attempt in 1 2 3 4 5; do\n\s+git fetch origin main\n\s+git reset --hard origin\/main/, "conflict-proof commit loop");
});
