// scripts/lib/proclimbs.mjs: the climbs of the pro races still to be added by hand (30/12/2026)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { words, score, proTodo } from "../scripts/lib/proclimbs.mjs";
import { renderMarkdown, buildReport } from "../scripts/discover_quality.mjs";

const idx = [{ id: "g", name: "Colle del Ghisallo", lat: 45.92, lon: 9.27, hasV: 1 }, { id: "v", name: "Col de Vence", lat: 43.75, lon: 7.07, hasV: 1 }, { id: "n", name: "Mur de Huy", lat: 50.5, lon: 5.2 }];
test("names without the words every climb has", () => {
  assert.deepEqual(words("Madonna del Ghisallo"), ["ghisallo"]);
  assert.deepEqual(words("Côte de Saint-Nizier (Vercors)"), ["nizier"]);
});
test("found, similar name, missing; the most important first", () => {
  const list = [{ name: "Madonna del Ghisallo", cat: "2", races: ["giro2019-15(2)"], lat: 45.8, lon: 9.3 },
    { name: "Vence Village", cat: "2", races: ["tour2020-1(2)"], lat: null, lon: null },
    { name: "Mur de Huy", cat: "3", races: ["tour2015-3(3)"], lat: null, lon: null },
    { name: "Alpe Motta", cat: "1", races: ["giro2021-20(1)"], lat: 46.4, lon: 9.4 },
    { name: "Ghisallo", cat: "4", races: ["giro2010-1(4)"], lat: 38, lon: 15 }];
  const r = proTodo(list, idx);
  assert.equal(r.found, 1);
  assert.deepEqual(r.maybe.map((x) => [x.name, x.id]), [["Vence Village", "v"]]);
  assert.deepEqual(r.missing.map((x) => x.name), ["Alpe Motta", "Mur de Huy", "Ghisallo"], "no sides = not there; the same name 900 km away = not there");
  assert.ok(score({ cat: "HC", races: ["tour2024-1(HC)"] }) > score({ cat: "1", races: ["tour2024-1(1)"] }));
});
test("the weekly report has the list, and the reference file is well formed", () => {
  const pro = JSON.parse(readFileSync(new URL("../scripts/ref/pro_climbs.json", import.meta.url), "utf8"));
  assert.ok(pro.length > 1000);
  for (const c of pro) assert.ok(c.name && c.cat && c.races.length && (c.lat === null) === (c.lon === null), JSON.stringify(c));
  const md = renderMarkdown(buildReport({ regions: [], discover: {}, refs: [], index: idx, date: "2026-12-30", pro: [{ name: "Alpe Motta", cat: "1", races: ["giro2021-20(1)"], lat: 46.4, lon: 9.4 }] }));
  assert.match(md, /### Mancanti, prime 40\n\n- 1a Alpe Motta \(giro2021-20\(1\)\)/);
});
