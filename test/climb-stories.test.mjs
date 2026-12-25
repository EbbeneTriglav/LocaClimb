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

const osmPasses = JSON.parse(readFileSync(new URL("../data/osm_passes.json", import.meta.url), "utf8"));
const mins = (id, w) => (side) => climbMinutes((overrides[id] || (osmPasses.passes || osmPasses).find((x) => x.id === id)).versanti.find((v) => v.side === side), w);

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
