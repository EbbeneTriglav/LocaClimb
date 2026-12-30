// locaride.app/installa: the right steps for the device, three languages, a strict policy
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { whereAmI, pickLang, TXT } from "../installa.mjs";

const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
const PIXEL = "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15";

test("the steps of the device that opens the page", () => {
  assert.equal(whereAmI({ ua: IPHONE }), "ios");
  assert.equal(whereAmI({ ua: PIXEL }), "menu");
  assert.equal(whereAmI({ ua: PIXEL, prompt: true }), "prompt");
  assert.equal(whereAmI({ ua: IPHONE + " Instagram 400.0.0" }), "inapp", "a link sent on Instagram opens inside Instagram");
  assert.equal(whereAmI({ ua: PIXEL.replace("Pixel 8)", "Pixel 8; wv)") }), "inapp");
  assert.equal(whereAmI({ ua: MAC }), "desk");
  assert.equal(whereAmI({ ua: MAC, touch: 5 }), "ios", "an iPad says it is a Mac");
  assert.equal(whereAmI({ ua: PIXEL, standalone: true }), "installed");
});
test("language: the one chosen in the app, then the phone's, else English", () => {
  assert.equal(pickLang("es", ["it-IT"]), "es"); assert.equal(pickLang(null, ["de-DE", "it-CH"]), "it"); assert.equal(pickLang(null, ["de"]), "en");
});
test("every text of the page exists in English and Spanish, and the page has every block", () => {
  const html = read("installa.html"), keys = [...html.matchAll(/data-t="(\w+)"/g)].map((m) => m[1]);
  assert.ok(keys.length > 30);
  for (const l of ["en", "es"]) for (const k of [...keys, "title", "copied", "done"]) assert.ok(TXT[l][k], l + ": " + k);
  for (const w of ["installed", "inapp", "prompt", "ios", "menu", "desk"]) assert.ok(html.includes(`data-w="${w}"`), w);
  assert.ok(!/<script(?![^>]*\bsrc=)/.test(html) && !/\son\w+=/.test(html), "no inline script");
});
test("policy: only our own script, the same with and without .html", () => {
  const rule = (p) => (new RegExp("^" + p.replace(".", "\\.") + "\\n  Content-Security-Policy: (.+)$", "m").exec(read("_headers")) || [])[1];
  assert.ok(rule("/installa")); assert.equal(rule("/installa"), rule("/installa.html"));
  assert.match(rule("/installa"), /script-src 'self' https:\/\/static\.cloudflareinsights\.com;/);
});
