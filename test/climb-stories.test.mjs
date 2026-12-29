import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { build } from "../scripts/build_seo_pages.mjs";
import { climbPage, kmGrades, shortSides } from "../scripts/lib/seo.mjs";
import { climbMinutes } from "../v2/lib/climb.mjs";
import { gearsFor } from "../v2/lib/gears.mjs";

const { _doc, ...stories } = JSON.parse(readFileSync(new URL("../data/climb_stories.json", import.meta.url), "utf8"));
const entries = build();

test("climb stories: every story has its climb, sides that exist, dated sources", () => {
  assert.ok(_doc);
  for (const [id, st] of Object.entries(stories)) {
    const e = entries.find((x) => x.id === id);
    assert.ok(e, id);
    assert.match(st.checked, /^\d{4}-\d{2}-\d{2}$/);
    for (const side of Object.keys(st.sides)) assert.ok(e.rows.some((r) => r.side === side), `${id}: no side "${side}"`);
    assert.ok(st.sources.length && st.sources.every(([n, u]) => n && /^https:\/\//.test(u)), id);
    for (const [y, , side] of st.giro ? st.giro.wins : []) { assert.ok(y > 1908 && y < 2100); assert.ok(e.rows.some((r) => r.side.endsWith(side)), side); }
  }
});

test("Zoncolan: the numbers written in the text are still the ones of our data", () => {
  const e = entries.find((x) => x.id === "zoncolan"), g = (side) => kmGrades(e.rows.find((r) => r.side === side)).map((k) => k.pct);
  const ov = g("Da Ovaro"), su = g("Da Sutrio");
  assert.ok(ov.slice(2, 7).every((x) => x > 13), "Ovaro, km 3-7 above 13%: " + ov.map((x) => x.toFixed(1)));
  assert.ok(ov.slice(7).every((x) => x < 11), "Ovaro eases after km 7");
  assert.ok(su.slice(0, 8).every((x) => x > 7 && x < 9.5), "Sutrio, first 8 km 7-9.5%: " + su.map((x) => x.toFixed(1)));
  assert.ok(su[9] < 6 && su[10] > 11 && Math.abs(su[12] - 13.7) < 0.06, "Sutrio: a breather at km 10, then up to 13.7%");
  const w = stories.zoncolan.giro.wins;
  assert.equal(w.length, 7); assert.equal(w.filter((x) => x[2] === "Ovaro").length, 5);
});

const sidesOf = (id) => { const e = entries.find((x) => x.id === id); return (side) => kmGrades(e.rows.find((r) => r.side === side)).map((k) => k.pct); };
const near = (a, b, tol = 0.06) => Math.abs(a - b) < tol;
const overrides = JSON.parse(readFileSync(new URL("../data/curated_overrides.json", import.meta.url), "utf8"));
const curated = (id, side) => overrides[id].versanti.find((v) => v.side === side);
const events = JSON.parse(readFileSync(new URL("../data/road_events.json", import.meta.url), "utf8")).events;
const bikeDays = (id) => events.filter((e) => e.type === "bikeday" && e.climbs.includes(id) && e.date.startsWith("2027")).map((e) => e.date).sort();

test("Stelvio: the numbers written in the text are still the ones of our data", () => {
  const g = sidesOf("stelvio"), pr = g("Da Prato allo Stelvio"), bo = g("Da Bormio");
  assert.ok(pr.slice(0, 10).every((x) => x > 4.5 && x < 7), "Prato, first 10 km 4.5-7%: " + pr.map((x) => x.toFixed(1)));
  assert.ok(pr.slice(13).every((x) => x > 8), "Prato, from km 14 always above 8%");
  assert.ok(near(pr[15], 10.3) && Math.max(...pr) === pr[15], "Prato, km 16 is the hardest");
  assert.ok(bo[0] < 1 && near(bo[10], 9.5), "Bormio: flat km 1, 9.5% at km 11");
  assert.ok(bo.slice(1, 16).filter((x) => x > 5 && x < 8.55).length >= 14, "Bormio, km 2-16 nearly always 5-8.5%");
  assert.ok(bo.slice(16, 19).every((x) => x > 4 && x < 6), "Bormio, a breather at km 17-19");
  assert.ok(near((bo[19] + bo[20] + bo[21]) / 3, 9, 0.4), "Bormio, last 3 km about 9%");
  const min = (side, w) => Math.round(climbMinutes(curated("stelvio", side), w));
  assert.deepEqual([min("Da Prato allo Stelvio", 3), min("Da Bormio", 3), min("Da Prato allo Stelvio", 4), min("Da Bormio", 4)], [133, 117, 101, 88]);
  const w = stories.stelvio.giro.wins;
  assert.equal(w.length, 13); assert.equal(w.filter((x) => x[2] === "Prato allo Stelvio").length, 8);
  assert.equal(w.filter((x) => x[1].endsWith("–Stelvio")).length, 4, "four finishes at the top");
  assert.deepEqual(bikeDays("stelvio"), ["2027-08-28", "2027-09-18"]);
});

test("Mortirolo: the numbers written in the text are still the ones of our data", () => {
  const g = sidesOf("mortirolo"), ma = g("Da Mazzo di Valtellina"), gr = g("Da Grosio"), mo = g("Da Monno");
  assert.ok(ma[0] < 3 && ma.slice(2, 9).every((x) => x > 10.5) && ma[4] > 14 && ma[5] > 14, "Mazzo: " + ma.map((x) => x.toFixed(1)));
  assert.ok(ma.slice(9).every((x) => x < 10), "Mazzo, below 10% after km 9");
  const tail = gr.slice(8); assert.ok(near(tail.reduce((a, b) => a + b, 0) / tail.length, 9, 0.4) && gr[6] < 6, "Grosio, about 9% from km 9");
  assert.ok(mo[2] > 9.5 && mo[2] < 10 && mo[7] < 4 && near(mo[8], 10.9) && mo[10] < 4, "Monno: " + mo.map((x) => x.toFixed(1)));
  const min = (side, w) => Math.floor(climbMinutes(curated("mortirolo", side), w) + 0.5), gear = (w) => gearsFor(curated("mortirolo", "Da Mazzo di Valtellina"), w).gear;
  assert.ok(near(min("Da Mazzo di Valtellina", 3), 86, 1.5) && near(min("Da Grosio", 3), 88, 1.5) && near(min("Da Monno", 3), 58, 1.5));
  assert.deepEqual([gear(3).f, gear(3).r, gear(3.5).f, gear(3.5).r], [34, 36, 34, 30]);
  assert.deepEqual(bikeDays("mortirolo"), ["2027-06-12", "2027-08-26"]);
});

test("the Giro table names the stage winner, or the first rider on top where the race only passes", () => {
  const page = (id) => { const e = entries.find((x) => x.id === id); return climbPage({ ...e.c, name: e.name }, e.slug, e.rows, [], [], stories[id]); };
  assert.ok(page("zoncolan").includes("<th>Vincitore</th>") && !page("zoncolan").includes("Primo in cima"));
  for (const id of ["stelvio", "mortirolo", "giau"]) assert.ok(page(id).includes("<th>Primo in cima</th>") && !page(id).includes("Vincitore"));
  assert.ok(page("stelvio").includes("<td>Bormio</td>") && !page("giau").includes("<th>Versante</th><th>Primo"), "no side column when the sides are not known");
  assert.ok(!page("osm-853678264").includes("Al Giro d'Italia") && page("osm-853678264").includes("Il santuario e il museo"));
});

test("a page with a story: its own title, km table, closure note, everything escaped", () => {
  const e = entries.find((x) => x.id === "zoncolan"), st = { ...stories.zoncolan, sections: [{ h: "<b>", p: ["<script>x</script>"] }] };
  const html = climbPage({ ...e.c, name: e.name }, e.slug, e.rows, [], [], st, "Nota <i>");
  assert.match(html, /<title>Monte Zoncolan in bici: altimetria, pendenze e Giro \| LocaRide<\/title>/);
  assert.ok(html.includes("<h2>Pendenza km per km</h2>") && html.includes("Nota &lt;i&gt;") && html.includes("&lt;script&gt;x"));
  assert.ok(!/<script>x|undefined|NaN/.test(html));
  assert.ok(!climbPage({ ...e.c, name: e.name }, e.slug, e.rows).includes("km per km"), "the other climbs stay as they are");
});

test("km table: short heads with many sides, whole names when short ones would clash", () => {
  assert.deepEqual(shortSides(["Da Mazzo di Valtellina", "Da Tovo di Sant'Agata", "Da Monno"]), ["Mazzo", "Tovo", "Monno"]);
  assert.deepEqual(shortSides(["Da San Marco", "Da San Pietro"]), ["Da San Marco", "Da San Pietro"]);
  const e = entries.find((x) => x.id === "mortirolo"), html = climbPage({ ...e.c, name: e.name }, e.slug, e.rows, [], [], stories.mortirolo);
  assert.ok(["Tovo", "Mazzo", "Grosio", "Monno"].every((x) => html.includes(`<th>${x}</th>`)) && /<small>fino a \d+,\d<\/small>/.test(html));
});

const regions = ["osm_passes.json", "osm_passes_fr.json", "osm_passes_fr_mp.json", "osm_passes_sud.json"].flatMap((f) => { const j = JSON.parse(readFileSync(new URL("../data/" + f, import.meta.url), "utf8")); return j.passes || j; });
const climbSide = (id, side) => (overrides[id] || regions.find((x) => x.id === id && x.versanti.some((v) => v.side === side))).versanti.find((v) => v.side === side);
const mins = (id, w) => (side) => climbMinutes(climbSide(id, side), w);

test("Ghisallo: the numbers written in the text are still the ones of our data", () => {
  const id = "osm-853678264", g = sidesOf(id), be = g("Da Bellagio"), as = g("Da Asso");
  assert.ok(be[0] < 2 && near((be[1] + be[2] + be[3] + be[4]) / 4, 9, 0.3) && near(be[4], 10.2) && be[7] < 0 && near(be[9], 8.4), "Bellagio: " + be.map((x) => x.toFixed(1)));
  assert.ok(near(as[0], 6.1) && as.slice(1, 6).every((x) => x < 4.5) && near(as[6], 7.6) && near(as[7], 6.1), "Asso: " + as.map((x) => x.toFixed(1)));
  assert.ok(near(mins(id, 3)("Da Bellagio"), 52, 1) && near(mins(id, 3)("Da Asso"), 35, 1) && near(mins(id, 4)("Da Bellagio"), 39, 1) && near(mins(id, 4)("Da Asso"), 26, 1));
  assert.ok(events.some((e) => e.id === "giro2027-t14" && e.date === "2027-05-22" && e.climbs.includes(id)));
});

test("Giau: the numbers written in the text are still the ones of our data", () => {
  const g = sidesOf("giau"), se = g("Da Selva di Cadore"), co = g("Da Cortina d'Ampezzo");
  assert.ok(se[0] < 4 && se.slice(1).every((x) => x > 8) && near(se[1], 10.8) && near(se[5], 10.7), "Selva: " + se.map((x) => x.toFixed(1)));
  assert.ok(co[5] < 3 && co[6] < 0 && co.slice(8).filter((x) => x > 6.95 && x < 9.4).length >= co.slice(8).length - 1, "Cortina: " + co.map((x) => x.toFixed(1)));
  assert.ok(near(mins("giau", 3)("Da Selva di Cadore"), 64, 1) && near(mins("giau", 3)("Da Cortina d'Ampezzo"), 83, 1) && near(mins("giau", 4)("Da Selva di Cadore"), 48, 1) && near(mins("giau", 4)("Da Cortina d'Ampezzo"), 62, 1));
  assert.equal(stories.giau.giro.wins.length, 11);
  assert.ok(events.some((e) => e.date === "2027-07-04" && /Maratona dles Dolomites/.test(e.name) && e.climbs.includes("giau")));
});

test("Pordoi: the numbers written in the text are still the ones of our data", () => {
  const g = sidesOf("pordoi"), ca = g("Da Canazei"), ar = g("Da Arabba");
  assert.ok(ca.every((x) => x > 5 && x < 7.5), "Canazei: " + ca.map((x) => x.toFixed(1)));
  assert.ok(ar.every((x) => x > 6) && near(ar[8], 8.3) && Math.max(...ar) === ar[8], "Arabba: " + ar.map((x) => x.toFixed(1)));
  assert.ok(near(mins("pordoi", 3)("Da Canazei"), 58, 1) && near(mins("pordoi", 3)("Da Arabba"), 48, 1) && near(mins("pordoi", 4)("Da Canazei"), 44, 1) && near(mins("pordoi", 4)("Da Arabba"), 36, 1));
  assert.deepEqual(bikeDays("pordoi"), ["2027-06-05", "2027-09-11"]);
});

test("Mortirolo: every passage of the Giro is in the table", () => assert.equal(stories.mortirolo.giro.wins.length, 17));

const all = (a, lo, hi) => a.every((x) => x > lo && x < hi), txt = (a) => a.map((x) => x.toFixed(1)).join(" ");
const minutes = (id, side, w3, w4) => assert.ok(near(mins(id, 3)(side), w3, 1) && near(mins(id, 4)(side), w4, 1), `${id} ${side}: ${mins(id, 3)(side)} ${mins(id, 4)(side)}`);

test("Alpe d'Huez: the numbers written in the text are still the ones of our data", () => {
  const id = "x-alpe-dhuez", side = "Da Le Bourg-d'Oisans", g = sidesOf(id)(side);
  assert.ok(g[0] < 2 && near(g[3], 10.3) && Math.max(...g) === g[3] && all(g.slice(6), 7, 9.5), txt(g));
  minutes(id, side, 82, 61);
  const w = stories[id].giro.wins; assert.equal(w.length, 33);
  assert.equal(w.filter((x) => /Coppi|Bugno|Conti|Pantani|Guerini/.test(x[3])).length, 7);
});

test("Mont Ventoux: the numbers written in the text are still the ones of our data", () => {
  const id = "osm-1334330072", g = sidesOf(id), be = g("Da Bédoin"), ma = g("Da Malaucène"), sa = g("Da Sault");
  assert.ok(all(be.slice(0, 6), 0, 6) && near(be[6], 11.2) && all(be.slice(6, 14), 8, 11.3) && be[15] < 6, txt(be));
  assert.ok(all(ma.slice(0, 10), 4, 9) && all(ma.slice(10, 13), 9.9, 11.75) && near(ma[14], 4) && all(ma.slice(16), 7, 9), txt(ma));
  assert.ok(all(sa.slice(0, 19), -1, 6), txt(sa));
  minutes(id, "Da Bédoin", 116, 87); minutes(id, "Da Malaucène", 114, 85); minutes(id, "Da Sault", 106, 79);
  assert.equal(stories[id].giro.wins.length, 10);
});

test("Tourmalet: the numbers written in the text are still the ones of our data", () => {
  const id = "osm-261767485", g = sidesOf(id), ca = g("Da Sainte-Marie-de-Campan"), lu = g("Da Luz-Saint-Sauveur"), ba = g("Da Barèges");
  assert.ok(ca.slice(0, 10).filter((x) => x < 5).length >= 8 && ca.slice(10).filter((x) => x > 8).length >= ca.slice(10).length - 1 && near(ca[17], 10.4) && Math.max(...ca) === ca[17], txt(ca));
  assert.ok(all(lu.slice(0, 17), 4.9, 9.1) && lu[10] < 5.5 && lu.at(-1) > 10, txt(lu));
  assert.ok(Math.min(ba.at(-1), ba.at(-2)) > Math.max(...ba.slice(0, -2)), txt(ba));
  minutes(id, "Da Sainte-Marie-de-Campan", 113, 85); minutes(id, "Da Luz-Saint-Sauveur", 102, 77); minutes(id, "Da Barèges", 65, 49);
  assert.ok(events.some((e) => e.date === "2027-07-22" && /tappa 18/.test(e.name) && e.climbs.includes(id)));
});

test("Galibier: the numbers written in the text are still the ones of our data", () => {
  const id = "osm-5541498001", g = sidesOf(id), va = g("Da Valloire"), sm = g("Da Saint-Michel-de-Maurienne"), br = g("Da Briançon");
  assert.ok(all(va.slice(10), 7, 9.9) && near(va[12], 9.8) && near((va[16] + va[17]) / 2, 9, 0.3), txt(va));
  assert.ok(all(sm.slice(0, 12), 5, 8.55) && all(sm.slice(12, 17), -6, 0), txt(sm));
  assert.ok(all(br.slice(1, 27), 0, 5.5) && all(br.slice(28), 5.5, 8.2), txt(br));
  minutes(id, "Da Valloire", 92, 69); minutes(id, "Da Saint-Michel-de-Maurienne", 173, 130); minutes(id, "Da Briançon", 139, 104);
});

test("Blockhaus: the numbers written in the text are still the ones of our data", () => {
  const id = "x-blockhaus", side = "Da Roccamorice", g = sidesOf(id)(side);
  assert.ok(all(g.slice(3, 12), 8.5, 11.9) && near(g[8], 11.8) && all(g.slice(12), 5, 8.6), txt(g));
  minutes(id, side, 109, 82);
  const q = gearsFor(climbSide(id, side), 3).gear; assert.deepEqual([q.f, q.r], [34, 28]);
  assert.equal(stories[id].giro.wins.length, 8);
});

test("the race table: its own heading, and no stage column when the stages are not listed", () => {
  const page = (id) => { const e = entries.find((x) => x.id === id); return climbPage({ ...e.c, name: e.name }, e.slug, e.rows, [], [], stories[id]); };
  const alpe = page("x-alpe-dhuez"), bh = page("x-blockhaus");
  assert.ok(alpe.includes("<h2>Al Tour de France</h2>") && alpe.includes("<th>Anno</th><th>Vincitore</th>") && !alpe.includes("Al Giro d'Italia"));
  assert.ok(/Blockhaus ha un solo versante, da Roccamorice: /.test(bh), "one side: nothing to compare");
  assert.ok(bh.includes("<h2>Al Giro d'Italia</h2>") || bh.includes("<h2>Al Giro d&#39;Italia</h2>"));
});

test("Monte Grappa: the numbers written in the text are still the ones of our data", () => {
  const id = "grappa", g = sidesOf(id), se = g("Da Semonzo"), ro = g("Da Romano d'Ezzelino"), ca = g("Da Caupo"), po = g("Da Possagno");
  assert.ok(near(se[10], 3.8) && near(se[12], 12.4) && Math.max(...se) === se[12] && se.at(-1) > 10 && se.filter((x) => x > 5.7 && x < 10.6).length >= 16, txt(se));
  assert.ok(ro[1] > 9 && ro[2] > 9 && all(ro.slice(13, 16), 0, 2.5) && all(ro.slice(-8), 5.9, 9.1) && near(curated(id, "Da Romano d'Ezzelino").distance_km, 25.4, 0.3), txt(ro));
  assert.ok(all(ca.slice(0, 5), 7.5, 10.2) && ca.filter((x) => x < 0).length === 2 && near(ca.at(-1), 9.7), txt(ca));
  assert.ok(all(po.slice(4, 8), 10, 13) && all(po.slice(11, 14), 11, 14) && po.slice(14, 18).filter((x) => x < 0).length === 3 && near(po.at(-1), 12), txt(po));
  minutes(id, "Da Semonzo", 107, 80); minutes(id, "Da Romano d'Ezzelino", 124, 93); minutes(id, "Da Caupo", 127, 96); minutes(id, "Da Possagno", 135, 102);
});

test("Mortirolo from Tovo: the real road of the 2012 Giro, no warning left in the text", () => {
  const side = "Da Tovo di Sant'Agata", t = sidesOf("mortirolo")(side);
  assert.ok(near(t[1], 14.4) && near(t[4], 15) && Math.max(...t) === t[4] && near(t[8], 4.5) && t[9] > 11 && t[10] > 11 && near(curated("mortirolo", side).distance_km, 12.4, 0.2), txt(t));
  minutes("mortirolo", side, 86, 65);
  assert.doesNotMatch(stories.mortirolo.sides[side], /Attenzione|correggiamo/);
});

test("Gavia: the numbers written in the text are still the ones of our data", () => {
  const id = "gavia", po = sidesOf(id)("Da Ponte di Legno"), bo = sidesOf(id)("Da Bormio");
  assert.ok(near(curated(id, "Da Ponte di Legno").distance_km, 17, 0.3) && all(po.slice(0, 3), 0, 5.5) && near(po[7], 13.4) && Math.max(...po) === po[7] && all(po.slice(11), 7.5, 11.1) && near(po[14], 11), txt(po));
  assert.ok(near(bo[12], 9.8) && near(bo[19], 10.7) && Math.max(...bo) === bo[19] && all(bo.slice(5, 9), 5.7, 8.2) && all(bo.slice(-4), 2.5, 4.8), txt(bo));
  minutes(id, "Da Ponte di Legno", 100, 75); minutes(id, "Da Bormio", 115, 86);
  for (const [w, f, r] of [[3, 34, 34], [4, 36, 28]]) { const q = gearsFor(climbSide(id, "Da Ponte di Legno"), w).gear; assert.deepEqual([q.f, q.r], [f, r]); }
  assert.deepEqual(events.filter((e) => e.climbs.includes(id)).map((e) => e.date).sort(), ["2027-05-25", "2027-06-19", "2027-07-04", "2027-07-10", "2027-08-29"]);
  assert.equal(stories[id].giro.wins.length, 10);
});
