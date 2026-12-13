import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { currentSfida, entro, CLUB_URL } from "../v2/lib/club.mjs";

const doc = JSON.parse(fs.readFileSync(new URL("../data/sfide.json", import.meta.url), "utf8"));

test("the challenge of the week shows from its Monday to its Sunday, local dates", () => {
  assert.equal(currentSfida(doc, new Date(2026, 11, 13)), null);            // the Sunday before
  assert.equal(currentSfida(doc, new Date(2026, 11, 14, 0, 5)).zona, "Biellese");
  assert.equal(currentSfida(doc, new Date(2026, 11, 20, 23, 55)).zona, "Biellese");
  assert.equal(currentSfida(doc, new Date(2026, 11, 21)), null);
});

test("a broken week is skipped, never shown half", () => {
  const bad = { sfide: [{ da: "2026-12-14", a: "2026-12-20", livelli: [{ id: "x" }] }, { da: "14/12", a: "20/12", livelli: [{ id: "x", salita: "y" }] }] };
  assert.equal(currentSfida(bad, new Date(2026, 11, 15)), null);
  assert.equal(currentSfida(null), null);
});

test("deadline in words", () => {
  assert.equal(entro("2026-12-20"), "entro domenica 20/12");
  assert.equal(entro("2027-01-03"), "entro domenica 03/01");
});

test("sfide.json: three levels per week, ids that the app knows, the club link", () => {
  const idx = JSON.parse(fs.readFileSync(new URL("../data/osm_index.json", import.meta.url), "utf8"));
  const ids = new Set(idx.map((p) => String(p.id)));
  assert.equal(doc.club, CLUB_URL);
  for (const s of doc.sfide) {
    assert.ok(s.da <= s.a, s.da);
    assert.deepEqual(s.livelli.map((l) => l.livello), [1, 2, 3]);
    for (const l of s.livelli) assert.ok(ids.has(String(l.id)), `${l.id} (${l.salita}) is not in osm_index.json`);
  }
});
