import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

/* The "Da sapere" texts of the famous climbs are read by people: correct Italian, accents included (Rick 25/12/2026).
   "piu", "e chiuso", "meta salita" had been live for months. */
test("texts of the famous climbs: accents, no leftovers", () => {
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(new URL("../data/passes_data.js", import.meta.url), "utf8") + ";this.P = PASSES_DATA;", ctx);
  const bad = /\b(piu|perche|puo|cosi|gia|citta|poiche|finche|meta salita)\b|\be (chiuso|spettacolare|impressionante)\b|\b[Ee]'\s|\d+km\b/;
  for (const p of ctx.P) for (const s of [p.description, ...(p.tips || [])]) {
    assert.ok(s && s.trim(), p.id + ": empty text");
    assert.ok(!bad.test(s), `${p.id}: ${s}`);
  }
});
