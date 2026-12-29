import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { icon, ICONS } from "../v2/lib/icons.mjs";
import { LEVELS, GLOBAL_LEVELS } from "../v2/lib/propose.mjs";

const at = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("icons: decorative, coloured by the text, unknown names draw nothing", () => {
  for (const n of ICONS) assert.match(icon(n), /^<svg class="ico" width="20" [^>]*stroke="currentColor"[^>]*aria-hidden="true">.+<\/svg>$/, n);
  assert.equal(icon("nope"), "");
});
test("every icon the app asks for exists; the levels have a name and a step, no picture (Rick 29/12/2026)", () => {
  const app = at("v2/app.mjs"), used = [...app.matchAll(/\bicon\("([a-z]+)"/g), ...app.matchAll(/\bacc\("\w+", "([a-z]+)"/g)].map((m) => m[1]);
  assert.ok(used.length > 15);
  for (const n of used) assert.ok(ICONS.includes(n), n);
  for (const l of [...LEVELS, ...GLOBAL_LEVELS]) assert.ok(l.it && l.en && !("ic" in l), l.it);
});
test("no emoji drawn as an icon in the app (every phone draws them differently)", () => {
  for (const f of ["v2/app.mjs", "v2/lib/propose.mjs"]) assert.doesNotMatch(at(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, ""), /[\u{1F000}-\u{1FAFF}\u26F0\u23F1\u26A0]/u, f);
});
test("the installed app gets a new icon only if its address changes: manifest and page carry the logo version", () => {
  const m = JSON.parse(at("manifest.json")), icons = [...m.icons, ...m.shortcuts.flatMap((s) => s.icons)];
  for (const i of icons) assert.match(i.src, /\?l=6c$/, i.src);
  const page = at("index.html");
  for (const f of ["favicon.ico", "favicon.svg", "apple-touch-icon.png"]) assert.ok(page.includes(`href="${f}?l=6c"`), f);
  assert.equal(new Set(m.shortcuts.map((s) => s.icons[0].src)).size, 3, "each shortcut has its own icon");
});
