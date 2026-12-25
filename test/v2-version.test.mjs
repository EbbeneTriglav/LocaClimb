import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

// GitHub Pages caches every file for minutes: after a release, a NEW app.mjs with OLD lib/*.mjs
// breaks the page ("does not provide an export named ..."). So every relative import in v2 carries
// the same ?v= as app.mjs in index.html - bump them all together.
const root = new URL("../v2/", import.meta.url);
const page = new URL("../index.html", import.meta.url);   // v2 is the main page since 31/10/2026
const v = /app\.mjs\?v=(\d+)/.exec(readFileSync(page, "utf8"))[1];
test("every v2 module import carries the release version of index.html", () => {
  const files = ["app.mjs", ...readdirSync(new URL("lib/", root)).filter((f) => f.endsWith(".mjs")).map((f) => "lib/" + f)];
  for (const f of files) {
    for (const m of readFileSync(new URL(f, root), "utf8").matchAll(/from "(\.[^"]+)"/g)) {
      assert.match(m[1], new RegExp(`\\?v=${v}$`), `${f}: ${m[1]} should end with ?v=${v}`);
    }
  }
});

test("the logo is one file, shown in the bar, on the start page and on the public pages", () => {
  const at = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
  assert.match(at("logo.svg"), /^<svg [^>]*viewBox="0 0 512 512"/);
  assert.equal((at("v2/app.css").match(/url\("\.\.\/logo\.svg"\)/g) || []).length, 2);
  assert.ok(at("salite/salite.css").includes("url(/logo.svg)"));
});
