import { test } from "node:test";
import assert from "node:assert/strict";
import { pageGiri, giroPage, giriHub, monthsWords, profileOf, nearGiri } from "../scripts/lib/seo-giri.mjs";

const mesi = (on) => Array.from({ length: 12 }, (_, i) => (on.includes(i) ? 1 : 0));
const giro = (id, o = {}) => ({
  id, nome: o.nome || "Giro " + id, regione: "Trentino", tipo: "strada", forma: o.forma || "anello", partenza: "Andalo", passaggi: [], punti: o.punti,
  fonte: o.fonte || { tipo: "ente_turistico", nome: "Visit Trentino", url: "https://example.org/t" },
  calcolo: { esito: "ok", controllo_km: o.ck ?? "ok", km: 18.2, disl: 924, quota_max: 1134, livello: "medio", mesi: mesi([2, 3, 4, 5, 6, 7, 8, 9]),
    stagioni: { primavera: "ideale" }, tappe: [[46.2, 11.09], [46.16, 11.0]], partenza_ll: o.ll || [46.2, 11.09] },
});

test("a page only for the giri the app shows", () => {
  const ids = pageGiri({ giri: [giro("b"), giro("a"), giro("off", { ck: "da_verificare" })] }).map((g) => g.id);
  assert.deepEqual(ids, ["a", "b"]);
});

test("months in full words, the whole year said so", () => {
  assert.equal(monthsWords(mesi([2, 3, 4, 5, 6, 7, 8, 9])), "marzo–ottobre");
  assert.equal(monthsWords(Array(12).fill(1)), "tutto l'anno");
});

test("profile resampled from our track, points without height skipped", () => {
  const t = Array.from({ length: 1000 }, (_, i) => [46, 11, i]);
  const p = profileOf(t, 100);
  assert.ok(p.length <= 101 && p[0] === 0 && p.at(-1) === 999);
  assert.deepEqual(profileOf([[46, 11, null], [46, 11, 5]]), []);
});

test("the page: real numbers, the app link, the source credited; no start name from a title when the route came from the source's map", () => {
  const g = giro("andalo", { forma: "lineare", punti: [[46.2, 11.09], [46.16, 11.0]] });
  const h = giroPage(g, [[46.2, 11.09, 222], [46.16, 11.0, 1134]], [g]);
  assert.match(h, /18,2 km solo andata, 924 m di dislivello/);
  assert.doesNotMatch(h, /partenza da Andalo/);
  assert.match(h, /href="\/#\/giro\?p=46\.20000,11\.09000;46\.16000,11\.00000"/);
  assert.match(h, /Percorso proposto da <a href="https:\/\/example.org\/t"/);
  assert.match(h, /<link rel="canonical" href="https:\/\/locaride.app\/giri\/andalo\/">/);
  const named = giroPage(giro("re"), [], [giro("re")]);
  assert.match(named, /con partenza da Andalo/);
});

test("names are escaped", () => {
  const g = giro("x", { nome: "<b>Giro</b> & co" });
  const h = giroPage(g, [], [g]) + giriHub([g]);
  assert.doesNotMatch(h, /<b>Giro<\/b>/);
  assert.match(h, /&lt;b&gt;Giro&lt;\/b&gt; &amp; co/);
});

test("nearby giri by start, nearest first, not itself, within the radius", () => {
  const a = giro("a"), b = giro("b", { ll: [46.21, 11.09] }), c = giro("c", { ll: [46.3, 11.09] }), far = giro("far", { ll: [47.5, 11.09] });
  assert.deepEqual(nearGiri(a, [a, b, c, far]).map((x) => x.o.id), ["b", "c"]);
});

test("_headers: the ride pages have the same strict policy as the climb pages", async () => {
  const { readFileSync } = await import("node:fs");
  const h = readFileSync(new URL("../_headers", import.meta.url), "utf8");
  const csp = (p) => { const i = h.indexOf(`\n${p}\n`); assert.ok(i > 0, `a ${p} block`); return h.slice(i).split("\n")[2].replace(/^\s*Content-Security-Policy:\s*/, ""); };
  assert.equal(csp("/giri/*"), csp("/salite/*"));
  assert.match(csp("/giri/*"), /script-src https:\/\/static\.cloudflareinsights\.com;/);
});
