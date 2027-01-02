import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stageClimbs, cutRow, eventPage, eventsHub, kmBars, longDate, gpxOf } from "../scripts/lib/seo-events.mjs";
import { SHARE_JS, autoDef, officialSite } from "../scripts/lib/seo-events.mjs";
import { buildPages, cutTrack } from "../scripts/build_event_pages.mjs";
import { cardFacts, cardFile, cardHtml } from "../scripts/lib/event-card.mjs";

const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const row = (side, o = {}) => ({ side, km: 10, gain: 800, start: 400, top: 1200, avg: 8, hard: 11, profile: Array.from({ length: 61 }, (_, i) => 400 + i * 800 / 60), ...o });
const book = { a: { name: "Passo <A>", slug: "passo-a", lat: 46, lon: 10, rows: [row("Da Nord"), row("Da Sud", { km: 12 })] } };
const def = (climbs) => ({ race: "Giro di prova 2027", stage: 3, from: "Uno", to: "Due", km: 150, up: 3000, hook: "il Passo A", say: "Dura.", ride: "Piano.", climbs, sources: [["Fonte", "https://example.org/a"]], checked: "2027-01-01" });
const ev = { id: "x1", page: "giro-di-prova-2027-tappa-3", date: "2027-05-25" };
const page = (climbs) => { const d = def(climbs), cs = stageClimbs(d, (id) => book[id] || null); return eventPage(ev, d, cs, { gpx: "salite.gpx" }); };

test("the race's side alone when it is known, all of them with a word when it is not", () => {
  const known = page([{ id: "a", side: "Da Sud" }]), open = page([{ id: "a" }]), guess = page([{ id: "a", side: "Da Sud", likely: true }]);
  assert.match(known, /da Sud/); assert.doesNotMatch(known, /da Nord|Da Nord|probabile/);
  assert.match(open, /versante non ancora confermato/); assert.match(open, /Da Nord/); assert.match(open, /Da Sud/);
  assert.match(guess, /da Sud \(probabile\)/); assert.match(guess, /non è ancora confermato/);
});

test("a climb we have not traced shows the race's figures and says so", () => {
  const h = page([{ id: "a", side: "Da Nord" }, { name: "Cima Nuova", from: "da Ovest", race: { km: 10.1, pct: 11 }, top: 1682 }]);
  assert.match(h, /10,1 km all&#39;11%, da Ovest\. Cima a 1\.682 m\. Questo versante non è ancora su LocaRide/);
});

test("a wrong id or side stops the build instead of publishing a wrong page", () => {
  assert.throws(() => stageClimbs(def([{ id: "zz" }]), (id) => book[id] || null), /climb not found/);
  assert.throws(() => stageClimbs(def([{ id: "a", side: "Da Est" }]), (id) => book[id] || null), /no side/);
});

test("a climb ridden twice is listed twice and described once", () => {
  const h = page([{ id: "a", side: "Da Nord" }, { id: "a", side: "Da Nord" }]);
  assert.match(h, /<h3>1 e 2\. /); assert.equal(h.match(/class="kmb"/g).length, 1);
  assert.match(h, /insieme 1\.600 metri/);
});

test("names are escaped, the address is the canonical one, the page counts its views and runs only the share button's script", () => {
  const h = page([{ id: "a", side: "Da Nord" }]);
  assert.doesNotMatch(h, /<A>/); assert.match(h, /Passo &lt;A&gt;/);
  assert.match(h, /<link rel="canonical" href="https:\/\/locaride\.app\/eventi\/giro-di-prova-2027-tappa-3\/">/);
  assert.match(h, /\/api\/px\?p=eventi\/giro-di-prova-2027-tappa-3"/);
  assert.match(h, /href="\/#\/eventi\?e=x1"/);
  assert.equal((h.match(/<script/g) || []).length, 2, "the JSON-LD block and the share button"); assert.match(h, /<script src="\/eventi\/condividi\.js" defer><\/script>/); assert.match(h, /data-share="[^"]+" hidden>Condividi</); assert.doesNotMatch(h, / style="/, "the policy allows no inline style");
  const ld = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/s.exec(h)[1]);
  assert.equal(ld["@type"], "SportsEvent"); assert.equal(ld.startDate, "2027-05-25");
});

test("a one-day race has no stage, and says from which year its climbs come while the new course is not out", () => {
  const d = { ...def([{ id: "a", side: "Da Nord" }]), race: "Classica 2027", stage: undefined, route: 2026 }, cs = stageClimbs(d, (id) => book[id] || null);
  const h = eventPage({ ...ev, page: "classica-2027" }, d, cs, { others: [{ page: "altra-2027", name: "Altra", way: "A - B" }] });
  assert.match(h, /<h1>Classica 2027<\/h1>/); assert.doesNotMatch(h, /tappa|Tappa|undefined|superEvent/); assert.match(h, /Altre classiche/);
  assert.match(h, /Il percorso del 2027 non è ancora uscito: salite, ordine e numeri sono quelli del 2026/); assert.match(h, /150 km nel 2026/);
  const hub = eventsHub([{ ev, def: d, cs }], 5); assert.match(hub, /<h2>Classiche 2027<\/h2>/); assert.doesNotMatch(hub, /undefined/);
});

test("an event nobody wrote a page for: its own facts, all the sides in a range, the organiser's site only when it is one", () => {
  const e = { id: "gf", page: "gf-2027", type: "granfondo", name: "Granfondo Prova", where: "Feltre", date: "2027-06-05", end: "2027-06-06", climbs: ["a", "gone"], url: "https://gfprova.it/", source: "gfprova.it", note: "Percorso lungo 100 km." };
  const find = (id) => book[id] || null, d = autoDef(e, find), h = eventPage(e, d, stageClimbs(d, find), { gpx: "salite.gpx" });
  assert.deepEqual(d.climbs, [{ id: "a" }], "a climb we do not have is left out");
  assert.match(h, /sabato 5 giugno 2027 - domenica 6 giugno 2027 · Granfondo/); assert.match(h, /2 versanti/); assert.match(h, /Sito dell'evento/); assert.match(h, /Una traccia per ogni versante/);
  assert.doesNotMatch(h, /undefined|NaN|Strade chiuse|Pedalarla anche tu/);
  assert.ok(officialSite("https://www.maratona.it")); assert.ok(!officialSite("https://www.intervals.icu/events/")); assert.ok(!officialSite(""));
});

test("the share button: the phone's sheet, or the link copied; the canonical address, never the preview's", () => {
  const run = async (navigator) => { let click; const b = { textContent: "Condividi", hidden: true, dataset: { share: "Prova" }, addEventListener: (_, f) => { click = f; } };
    new Function("document", "navigator", "setTimeout", SHARE_JS)({ querySelectorAll: () => [b], querySelector: () => ({ href: "https://locaride.app/eventi/x/" }) }, navigator, () => {});
    assert.equal(b.hidden, false); click(); await null; await null; return b.textContent; };
  let sent = null, copied = "";
  return run({ share: (x) => { sent = x; return Promise.resolve(); } }).then((t) => { assert.equal(t, "Condividi"); assert.deepEqual(sent, { title: "Prova", url: "https://locaride.app/eventi/x/" }); return run({ clipboard: { writeText: (u) => { copied = u; return Promise.resolve(); } } }); })
    .then((t) => { assert.equal(t, "Link copiato"); assert.equal(copied, "https://locaride.app/eventi/x/"); return run({}); }).then((t) => assert.match(t, /Copia il link/));
});

test("dates in words, one column per km, one GPX track per climb", () => {
  assert.equal(longDate("2027-05-25"), "martedì 25 maggio 2027");
  assert.equal(kmBars(row("x")).match(/<polygon/g).length, 10);
  const g = gpxOf("A & B", [{ name: "uno", pts: [[46, 10, 100], [46.1, 10, null]] }, { name: "due", pts: [[46, 10, 5]] }]);
  assert.equal(g.match(/<trk>/g).length, 2); assert.match(g, /A &amp; B/);
});

test("the real pages: every event has one (Rick 02/01/2027); written facts belong to an event, and their climbs are the event's", () => {
  const evs = JSON.parse(read("data/road_events.json")).events, pages = JSON.parse(read("data/event_pages.json")).pages;
  assert.deepEqual(evs.filter((e) => !e.page).map((e) => e.id), []); assert.equal(new Set(evs.map((e) => e.page)).size, evs.length);
  for (const id of Object.keys(pages)) assert.ok(evs.some((e) => e.id === id), id);
  for (const e of evs) assert.match(e.page, /^[a-z0-9-]{5,80}$/);
  for (const e of evs.filter((x) => pages[x.id])) {
    const p = pages[e.id];
    assert.deepEqual([...new Set(p.climbs.filter((c) => c.id).map((c) => c.id))].sort(), [...e.climbs].sort(), e.id);
    for (const [, u] of p.sources) assert.match(u, /^https:\/\//);
    for (const c of p.climbs) assert.ok(c.id || c.name, `${e.id}: a climb without id needs a name`);
  }
  const built = buildPages();
  assert.equal(built.length, evs.length);
  for (const b of built) {
    assert.ok(b.cs.some((c) => c.rows.length), `${b.ev.id}: at least one climb with its profile, or the page says nothing`);
    for (const c of b.cs.filter((x) => x.id)) assert.ok(b.html.includes(c.slug ? `/salite/${c.slug}/` : `/#/s/${c.id}`), `${b.ev.id} ${c.name}: a link to the climb`);
    // where we take only the race's stretch of a longer side, it must be the race's: same length, gradient and top
    for (const c of b.cs.filter((x) => x.known && x.rows[0].part && x.race)) {
      const r = c.rows[0]; assert.ok(Math.abs(r.km - c.race.km) <= 0.3 && Math.abs(r.avg - c.race.pct) <= 0.6, `${b.ev.id} ${c.name}: ours ${r.km} km ${r.avg.toFixed(1)}%, race ${c.race.km} km ${c.race.pct}%`);
      if (c.top) assert.ok(Math.abs(r.top - c.top) <= 45, `${b.ev.id} ${c.name}: top ${r.top}, race ${c.top}`);
    }
  }
  assert.ok(eventsHub(built, evs.length).includes(built[0].ev.page));
});

test("only the race's kilometres of a longer side: numbers, profile and track", () => {
  const r = cutRow(row("Da Nord"), [5, 10]);
  assert.deepEqual([r.km, r.start, r.top, r.gain, r.avg, r.profile.length], [5, 800, 1200, 400, 8, 61]);
  assert.throws(() => cutRow(row("Da Nord"), [5, 12]), /10 km long/);
  const h = page([{ id: "a", side: "Da Nord", part: [5, 10], race: { km: 5, pct: 8 } }]);
  assert.match(h, /Il tratto della corsa: dal km 5 al km 10 del nostro versante da Nord, lungo 10 km/);
  const line = Array.from({ length: 11 }, (_, i) => [45 + i * 0.008993, 10, i]);   // a point every km
  assert.deepEqual(cutTrack(line, [5, 10], 10).map((q) => q[2]), [5, 6, 7, 8, 9, 10]); assert.equal(cutTrack(line, null, 10), line);
});

test("Piani di Bobbio: Rick's own track, the race's first time, and the unpaved end said clearly (01/01/2027)", () => {
  const b = buildPages().find((x) => x.ev.id === "giro2027-t14"), c = b.cs.at(-1);
  assert.equal(c.id, "x-piani-di-bobbio"); assert.ok(c.known && Math.abs(c.rows[0].km - 9) < 0.15 && Math.abs(c.rows[0].avg - 9.5) < 0.2);
  assert.match(b.html, /gli ultimi 3,1 km sono sterrati/); assert.match(b.html, /aprile 2027/); assert.match(b.html, /Prima volta al Giro/);
});

test("written at every deploy, never committed, with the strict policy and its own sitemap", () => {
  assert.match(read("wrangler.jsonc"), /build_event_pages\.mjs/); assert.match(read(".gitignore"), /^\/eventi\/$/m);
  assert.match(read("robots.txt"), /Sitemap: https:\/\/locaride\.app\/eventi\/sitemap\.xml/);
  const h = read("_headers"), csp = (p) => { const i = h.indexOf(`\n${p}\n`); assert.ok(i > 0, p); return h.slice(i).split("\n")[2].trim(); };
  assert.equal(csp("/eventi/*"), csp("/salite/*").replace("script-src ", "script-src 'self' "), "one script of ours, no inline ones");
});

test("the GPX of the whole course: others' is linked, ours is written, and both say what they are (Rick 02/01/2027)", () => {
  const R = JSON.parse(read("data/event_routes.json")).routes, built = buildPages(), of = (id) => built.find((b) => b.ev.id === id);
  for (const [id, r] of Object.entries(R)) { assert.ok(of(id), id); assert.ok(r.giro || r.track ? !r.url : /^https:\/\//.test(r.url) && r.site && r.what, id); }
  for (const b of built) { const r = R[b.ev.id]; assert.equal(/GPX del percorso intero<\/a>/.test(b.html), !!r, b.ev.id); assert.equal(!!b.course, !!(r && (r.giro || r.track)), b.ev.id); }
  const m = of("marcialonga-cycling-2027"); assert.match(m.html, /href="\/eventi\/marcialonga-cycling-2027\/percorso\.gpx" download/); assert.match(m.html, /Traccia di LocaRide, 133,6 km/); assert.ok((m.course.match(/<trkpt/g) || []).length > 300);
  assert.match(of("etape-du-tour-2027").html, /href="https:\/\/www\.intervals\.icu\/events\/14332\/" rel="nofollow"/);
});

test("the picture of an event: the race's own side, or one of the sides and it says so; a changed day gives another file", () => {
  const auto = { ...ev, type: "granfondo", name: "GF" }, d = def([{ id: "a", side: "Da Sud" }]), find = (id) => book[id] || null;
  const known = cardFacts(ev, d, stageClimbs(d, find)), a = { ...autoDef({ ...auto, climbs: ["a"] }, find) }, open = cardFacts(auto, a, stageClimbs(a, find));
  assert.equal(known.climb.side, "Da Sud"); assert.match(open.climb.side, /^Uno dei versanti: da /);
  assert.match(cardFile("gf", open), /^gf-[0-9a-f]{8}\.jpg$/); assert.notEqual(cardFile("gf", open), cardFile("gf", { ...open, when: "domani" }));
  assert.match(cardHtml(known, {}), /Passo &lt;A&gt;/);
  const h = eventPage(ev, d, stageClimbs(d, find), { image: "/og/x.jpg" }); assert.match(h, /og:image" content="https:\/\/locaride\.app\/og\/x\.jpg"/); assert.match(h, /summary_large_image/);
  assert.match(eventPage(ev, d, stageClimbs(d, find)), /og:image" content="https:\/\/locaride\.app\/icon-512\.png"/);
});
test("the rebuilt courses: near the official km, through the climbs of their page, said to be indicative", () => {
  const R = JSON.parse(read("data/event_routes.json")).routes, built = buildPages(), ids = Object.keys(R).filter((id) => R[id].track); assert.ok(ids.length >= 12);
  const km = (a, b) => Math.hypot((a[1] - b[1]) * 111.32 * Math.cos(a[0] * Math.PI / 180), (a[0] - b[0]) * 110.54);
  for (const id of ids) {
    const b = built.find((x) => x.ev.id === id), t = JSON.parse(read(`data/event_tracks/${id}.json`)); assert.ok(b, id);
    const len = t.t.slice(1).reduce((s, q, i) => s + km(t.t[i], q), 0); assert.ok(Math.abs(len - t.km) < 2, id);
    assert.ok(t.km / b.def.km > 0.94 && t.km / b.def.km < 1.1, `${id}: ${t.km} km, official ${b.def.km}`);   // ours starts in town, the race after the neutral stretch
    assert.ok(t.t.every((q) => q.length === 3 && q.every(Number.isFinite)), id);
    for (const c of b.cs.filter((x) => x.known)) { const top = Math.min(...t.t.map((q) => km(q, [c.lat, c.lon]))); assert.ok(top < 1.5, `${id}: ${c.name} ${top.toFixed(1)} km away`); }
    assert.match(b.html, /Traccia indicativa di LocaRide/); assert.match(b.course, /<trkpt/);
  }
});
