import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stageClimbs, cutRow, eventPage, eventsHub, kmBars, longDate, gpxOf } from "../scripts/lib/seo-events.mjs";
import { buildPages, cutTrack } from "../scripts/build_event_pages.mjs";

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

test("names are escaped, the address is the canonical one, the page counts its views and runs no script", () => {
  const h = page([{ id: "a", side: "Da Nord" }]);
  assert.doesNotMatch(h, /<A>/); assert.match(h, /Passo &lt;A&gt;/);
  assert.match(h, /<link rel="canonical" href="https:\/\/locaride\.app\/eventi\/giro-di-prova-2027-tappa-3\/">/);
  assert.match(h, /\/api\/px\?p=eventi\/giro-di-prova-2027-tappa-3"/);
  assert.match(h, /href="\/#\/eventi\?e=x1"/);
  assert.equal((h.match(/<script/g) || []).length, 1, "only the JSON-LD block"); assert.doesNotMatch(h, / style="/, "the policy allows no inline style");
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

test("dates in words, one column per km, one GPX track per climb", () => {
  assert.equal(longDate("2027-05-25"), "martedì 25 maggio 2027");
  assert.equal(kmBars(row("x")).match(/<polygon/g).length, 10);
  const g = gpxOf("A & B", [{ name: "uno", pts: [[46, 10, 100], [46.1, 10, null]] }, { name: "due", pts: [[46, 10, 5]] }]);
  assert.equal(g.match(/<trk>/g).length, 2); assert.match(g, /A &amp; B/);
});

test("the real pages: every event with a page has its facts and the other way round, and its climbs are the event's", () => {
  const evs = JSON.parse(read("data/road_events.json")).events, pages = JSON.parse(read("data/event_pages.json")).pages;
  assert.deepEqual(evs.filter((e) => e.page).map((e) => e.id).sort(), Object.keys(pages).sort());
  assert.equal(new Set(evs.filter((e) => e.page).map((e) => e.page)).size, Object.keys(pages).length);
  for (const e of evs.filter((x) => x.page)) {
    const p = pages[e.id];
    assert.match(e.page, /^[a-z0-9-]{5,80}$/);
    assert.deepEqual([...new Set(p.climbs.filter((c) => c.id).map((c) => c.id))].sort(), [...e.climbs].sort(), e.id);
    for (const [, u] of p.sources) assert.match(u, /^https:\/\//);
    for (const c of p.climbs) assert.ok(c.id || c.name, `${e.id}: a climb without id needs a name`);
  }
  const built = buildPages();
  assert.equal(built.length, Object.keys(pages).length);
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
  assert.equal(csp("/eventi/*"), csp("/salite/*"));
});
