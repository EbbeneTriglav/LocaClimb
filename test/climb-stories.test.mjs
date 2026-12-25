import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { build } from "../scripts/build_seo_pages.mjs";
import { climbPage, kmGrades } from "../scripts/lib/seo.mjs";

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

test("a page with a story: its own title, km table, closure note, everything escaped", () => {
  const e = entries.find((x) => x.id === "zoncolan"), st = { ...stories.zoncolan, sections: [{ h: "<b>", p: ["<script>x</script>"] }] };
  const html = climbPage({ ...e.c, name: e.name }, e.slug, e.rows, [], [], st, "Nota <i>");
  assert.match(html, /<title>Monte Zoncolan in bici: altimetria, pendenze e Giro \| LocaRide<\/title>/);
  assert.ok(html.includes("<h2>Pendenza km per km</h2>") && html.includes("Nota &lt;i&gt;") && html.includes("&lt;script&gt;x"));
  assert.ok(!/<script>x|undefined|NaN/.test(html));
  assert.ok(!climbPage({ ...e.c, name: e.name }, e.slug, e.rows).includes("km per km"), "the other climbs stay as they are");
});
