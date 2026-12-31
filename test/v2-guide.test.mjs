/* the guide to every function (v2/lib/guide.mjs, 31/12/2026) */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { guide, radioSamples } from "../v2/lib/guide.mjs";
import { ICONS } from "../v2/lib/icons.mjs";
import { translate } from "../v2/lib/i18n.mjs";

test("the guide says the same things in the three languages, each line with an icon of ours and a page that exists", () => {
  const it = guide("it"), app = readFileSync(new URL("../v2/app.mjs", import.meta.url), "utf8");
  for (const l of ["it", "en", "es"]) {
    const g = guide(l); assert.deepEqual(Object.keys(g), Object.keys(it), l); assert.equal(g.steps.length, it.steps.length);
    assert.deepEqual(g.parts.map((p) => p[1].map((x) => [x[0], x[3]])), it.parts.map((p) => p[1].map((x) => [x[0], x[3]])), l);
    for (const [ic, t, p, h] of g.parts.flatMap((x) => x[1])) { assert.ok(ICONS.includes(ic), ic); assert.ok(t && p); assert.ok(h === "#/" || h === "/installa" || h.startsWith("#/s/") || app.includes(`"${h}"`), "no page for " + h); }
  }
  assert.equal(guide("de"), it, "another language reads the Italian one");
});
test("the buttons the guide names are called like that in the app", () => {
  assert.match(guide("en").where, new RegExp(translate("Naviga", "en"))); assert.match(guide("es").where, new RegExp(translate("Naviga", "es")));
  assert.match(guide("en").steps[1], new RegExp(translate("Crea il gruppo", "en"))); assert.match(guide("es").steps[1], new RegExp(translate("Crea il gruppo", "es")));
  assert.equal(guide("en").group[0], translate("Segui il Gruppetto", "en")); assert.equal(guide("es").group[0], translate("Segui il Gruppetto", "es"));
});
test("the radios are heard with the sentences of the navigator", () => {
  assert.deepEqual(radioSamples("it").map((x) => x[2]), ["Tra 200 metri, svolta a destra", "Alla fontana, svolta a destra in Via Roma", "Marco non si muove da 4 minuti, 1,2 chilometri dietro"]);
  assert.equal(radioSamples("en")[1][2], "At the fountain, turn right onto Via Roma");
});
