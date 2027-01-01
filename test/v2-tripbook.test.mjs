/* the road book of a CicloViaggio (v2/lib/tripbook.mjs) and the page that presents it (/cicloviaggio) */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { tripBookHtml, legRows } from "../v2/lib/tripbook.mjs";
import { nice, isBus, hm } from "../v2/lib/transit.mjs";

const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const T = (h, m) => new Date(2027, 5, 12, h, m).toISOString(), TOOLS = { nice, isBus, hm, bikeInfo: (e) => e.km + " km", rowInfo: (x) => x.name };
const IT = { legs: [{ cat: "self", mode: "BIKE", dep: T(8, 40), arr: T(9, 10) }, { cat: "regional", mode: "REGIONAL_RAIL", name: "RV 1", from: { name: "REGGIO EMILIA" }, to: { name: "BOLOGNA C.LE" }, dep: T(9, 15), arr: T(10, 0) }, { cat: "other", mode: "BUS", name: "811", from: { name: "Zernez" }, to: { name: "Mals" }, dep: T(11, 0), arr: T(12, 0) }, { cat: "self", mode: "BIKE", dep: T(12, 0), arr: T(12, 3) }] };

test("a stretch in rows: the way to the station, each train and bus, a ride, a guessed hour", () => {
  assert.deepEqual(legRows({ m: "bus" }, { it: IT }, "Casa", "Malles", TOOLS).map((r) => [r.kind, r.dep, r.from, r.to]), [["bike", "08:40", "Casa", "Reggio Emilia"], ["train", "09:15", "Reggio Emilia", "Bologna C.le"], ["bus", "11:00", "Zernez", "Mals"]]);
  const e = { dep: +new Date(2027, 5, 12, 13, 0), arr: +new Date(2027, 5, 12, 14, 30), km: 30, state: "ok" };
  assert.deepEqual(legRows({ m: "bike" }, e, "A", "B", TOOLS), [{ kind: "bike", dep: "13:00", arr: "14:30", from: "A", to: "B", info: "30 km", est: false }]);
  assert.equal(legRows({ m: "own", what: "Regionale Tper" }, { ...e, state: "est" }, "A", "B", TOOLS)[0].est, true);
});

test("the book: numbers of all days, nights, guesses said, nothing from outside runs in it", () => {
  const day = (label, km, night) => ({ label, km, up: 1000, ride: 200, night, rows: [{ kind: "bike", dep: "08:00", arr: "11:20", from: "A<b>", to: "B", info: "" }, { kind: "train", dep: "12:00", arr: "13:00", from: "B", to: "C", info: "RE8", est: true }] });
  const d = { lang: "it", title: "Reggio → <script>x</script>", date: "12 giu", est: true, like: true, days: [day("Giorno 1", 60, "Bormio"), day("Giorno 2", 40, "")], places: ["A", "B"], mapImg: "javascript:x", todo: [{ op: "Trenord", price: "Gratis", note: "", url: "https://www.trenord.it/" }], rides: [] };
  const h = tripBookHtml(d);
  assert.match(h, /<b>100<\/b><span>km in bici/); assert.match(h, /<b>2<\/b><span>treni e bus/); assert.match(h, /Notte a Bormio/); assert.match(h, /class="es">stima/); assert.match(h, /trenord\.it</);
  assert.ok(!h.includes("<script>x")); assert.ok(!h.includes("A<b>")); assert.ok(!h.includes("javascript:x"));
  for (const [lang, w] of [["en", /Before you leave/], ["es", /Antes de salir/]]) assert.match(tripBookHtml({ ...d, lang }), w);
  assert.ok(!/stima/.test(tripBookHtml({ ...d, est: false, days: [{ ...d.days[0], rows: [d.days[0].rows[0]] }] })));
});

test("/cicloviaggio: its own title and address, one way into the app, a strict policy", () => {
  const h = read("cicloviaggio.html"), headers = read("_headers"), rule = (p) => (headers.match(new RegExp("^" + p.replace(/[.]/g, "\\.") + "\\n((?: +.*\\n)+)", "m")) || [])[1];
  assert.match(h, /<title>[^<]*CicloViaggio[^<]*<\/title>/); assert.match(h, /rel="canonical" href="https:\/\/locaride\.app\/cicloviaggio"/); assert.match(h, /href="\/#\/cicloviaggio"/);
  assert.ok(!/<script/.test(h), "no script"); assert.ok(rule("/cicloviaggio")); assert.equal(rule("/cicloviaggio"), rule("/cicloviaggio.html"));
  const app = read("index.html"); assert.match(app, /href="#\/cicloviaggio" data-tab="viaggio"/); assert.match(app, /Crea il tuo CicloViaggio/); assert.match(app, /Crea il tuo giro/);
});

test("a stretch that arrives on another day says which one, and the days of the cover count it", () => {
  const e = { dep: Date.parse("2027-06-12T06:00:00Z"), arr: Date.parse("2027-06-14T20:30:00Z"), state: "ok", km: 900, gain: 0, min: 3750 }, tools = { ...TOOLS, onDay: (a, z) => (new Date(a).getDate() !== new Date(z).getDate() ? "lun 14 giu" : "") };
  const rows = legRows({ m: "bike" }, e, "A", "B", tools); assert.equal(rows[0].on, "lun 14 giu");
  const html = tripBookHtml({ lang: "it", title: "A → B", days: [{ label: "sabato", km: 900, up: 0, ride: 3750, rows }], nDays: 3, todo: [], rides: [] }); assert.match(html, /lun 14 giu/); assert.match(html, /<b>3<\/b><span>giorni/);
});
