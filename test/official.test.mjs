// scripts/lib/official.mjs: our climbs against the races' own numbers (Rick, 31/12/2026).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lastKm, compare, finder, officialCheck } from "../scripts/lib/official.mjs";
import { buildReport, renderMarkdown } from "../scripts/discover_quality.mjs";

/* 10 km: 5 at 2%, then 5 at 8% */
const side = { side: "Da Valle", distance_km: 10, avgGradient: 5, elevationProfile: [500, 520, 540, 560, 580, 600, 680, 760, 840, 920, 1000] };

test("the comparison is on the last km to the top: a race that starts higher up is no error", () => {
  assert.equal(Math.round(lastKm(side, 5) * 10) / 10, 8);
  assert.equal(compare({ km: 5, pct: 8.1 }, [side]).state, "ok");
  assert.equal(compare({ km: 10, pct: 5 }, [side]).state, "ok");
  assert.deepEqual(compare({ km: 5, pct: 6 }, [side]), { state: "diversa", side: "Da Valle", km: 10, pct: 8 });
  assert.equal(compare({ km: 14, pct: 5 }, [side]).state, "corta");
  assert.equal(compare({ km: 5, pct: 8 }, []), null);
});

test("the right climb: every word of the name, near the point or alone in the race's country", () => {
  const p = (id, name, lat, lon) => ({ id, name, lat, lon, hasV: 1 });
  const find = finder([p("a", "Colle della Prova", 45, 9), p("b", "Colle della Prova", 43, 12), p("c", "Monte Unico Alto", 44, 10)]);
  assert.equal(find({ name: "Prova", race: "giro", lat: 45.01, lon: 9 }).id, "a");
  assert.equal(find({ name: "Prova", race: "giro", lat: 46, lon: 9 }), null, "too far");
  assert.equal(find({ name: "Prova", race: "giro", lat: null, lon: null }), null, "two with the same name: never a guess");
  assert.equal(find({ name: "Monte Unico", race: "giro", lat: null, lon: null }).id, "c");
  assert.equal(find({ name: "Monte Unico", race: "vuelta", lat: null, lon: null }), null, "not in Spain");
});

test("the result reaches the weekly report", () => {
  const climbs = [{ id: "x-p", name: "Prova", lat: 45, lon: 9, hasV: 1 }], refs = [{ name: "Prova", race: "giro", lat: 45, lon: 9, m: [{ km: 5, pct: 8, src: ["giro2020-1"] }, { km: 5, pct: 4, src: ["giro2021-1"] }] }, { name: "Ignota", race: "giro", lat: 45, lon: 9, m: [{ km: 5, pct: 8, src: ["giro2020-2"] }] }];
  const o = officialCheck(refs, climbs, () => () => [side]);
  assert.deepEqual([o.compared, o.ok, o.diverse, o.corte, o.notFound], [2, 1, 1, 0, 1]);
  const md = renderMarkdown(buildReport({ regions: [], discover: {}, refs: [], index: [], date: "2026-12-31", official: o }));
  assert.match(md, /Misure confrontate: 2; tornano: 1 \(50%\)/);
  assert.match(md, /- Prova: giro2021-1: 5 km al 4%; da noi 8% \(Da Valle\) - https:\/\/locaride\.app\/#\/s\/x-p/);
});

test("out of the list: a climb already checked (visto) and a namesake lower than the race's own gain", () => {
  const ref = (o) => ({ name: "Prova", race: "giro", lat: 45, lon: 9, m: [{ km: 5, pct: 4, src: ["giro2021-1"] }], ...o }), at = (elevation) => [{ id: "x-p", name: "Prova", lat: 45, lon: 9, hasV: 1, elevation }];
  assert.equal(officialCheck([ref({})], at(1000), () => () => [side]).diverse, 1);
  assert.equal(officialCheck([ref({ visto: "motivo" })], at(1000), () => () => [side]).compared, 0);
  assert.equal(officialCheck([ref({})], at(100), () => () => [side]).compared, 0, "200 m of climbing cannot end at 100 m");
});

test("official_climbs.json: plausible figures, each with its race", () => {
  const refs = JSON.parse(readFileSync(new URL("../scripts/ref/official_climbs.json", import.meta.url), "utf8"));
  assert.ok(refs.length > 900);
  for (const r of refs) for (const m of r.m) assert.ok(r.name && m.km >= 0.3 && m.km <= 45 && m.pct >= 1.5 && m.pct <= 20 && m.src.length, r.name);
});
