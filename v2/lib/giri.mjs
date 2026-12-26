/*
 * giri.mjs - "Giri consigliati" in the v2 app (Rick 28/11/2026): pure helpers, tested in test/v2-giri.test.mjs.
 * Data: data/giri/giri.json, written by scripts/build_giri.mjs (our own tracks, seasons from the 2016-2025 climate).
 * A giro opens in the route builder (#/giro?p=...) with its stops: the road book, gears for the rider's W/kg,
 * water, bars and weather come from there, nothing is duplicated here.
 */
import { encodeStops } from "./route.mjs?v=101";

export const STAGIONI = [["inverno", "Inverno"], ["primavera", "Primavera"], ["estate", "Estate"], ["autunno", "Autunno"]];
export const LIVELLI = [["tutti", "Tutti"], ["facile", "Facile"], ["medio", "Medio"], ["impegnativo", "Impegnativo"], ["epico", "Epico"]];
export const LIVELLO_TONE = { facile: "good", medio: "warn", impegnativo: "bad", epico: "bad" };
export const PAGE = 40;

/* the season of a date (meteorological: winter = Dec-Feb) */
export function seasonOf(d = new Date()) {
  const m = d.getMonth();
  return m === 11 || m <= 1 ? "inverno" : m <= 4 ? "primavera" : m <= 7 ? "estate" : "autunno";
}

/* only giri our pipeline traced and found consistent with their source */
export function readyGiri(json) {
  const list = json && Array.isArray(json.giri) ? json.giri : [];
  // a giro shows only when our track matches the source's km: a route guessed from a title (Visit Trentino, 28/11)
  // has no km to check against and can be nonsense. Classics are single named climbs, checked by hand.
  return list.filter((g) => g && g.calcolo && g.calcolo.esito === "ok" && (g.calcolo.controllo_km === "ok" || (g.fonte && g.fonte.tipo === "classico"))
    && Array.isArray(g.calcolo.tappe) && g.calcolo.tappe.length >= 2 && g.calcolo.stagioni);
}

/* giri good in that season and of that level, nearest to `here` first (Rick 29/11/2026: "always the same giri"
   - the ideal-season ones came first wherever you were). The season decides what shows, the distance the order. */
export function pickGiri(list, { stagione, livello = "tutti", here = null, dist = null } = {}) {
  const rank = (g) => (g.calcolo.stagioni[stagione] === "ideale" ? 0 : 1);
  const km = (g) => (here && dist && g.calcolo.partenza_ll ? dist(here, { lat: g.calcolo.partenza_ll[0], lon: g.calcolo.partenza_ll[1] }) : 0);
  return list
    .filter((g) => !stagione || g.calcolo.stagioni[stagione])
    .filter((g) => livello === "tutti" || g.calcolo.livello === livello)
    .map((g) => ({ g, rank: rank(g), km: km(g) }))
    .sort((a, b) => a.km - b.km || a.rank - b.rank || String(a.g.nome).localeCompare(String(b.g.nome)));
}

/* the #/giro link that loads the giro's stops into the route builder */
export function giroHash(g) {
  const stops = (g.calcolo.tappe || []).map(([lat, lon]) => ({ lat, lon }));
  return "#/giro?p=" + encodeStops(stops) + (g.tipo === "gravel" ? "&s=gravel" : "");
}

/* the good months as runs [first, last] (0-11), across the new year too: nov-feb is one run, not two */
export function monthRuns(mesi) {
  if (!Array.isArray(mesi) || mesi.length !== 12) return [];
  if (mesi.every((x) => x === 1)) return [[0, 11]];
  const z = mesi.findIndex((x) => x !== 1), runs = [];
  let cur = null;
  for (let k = 1; k <= 12; k++) {
    const i = (z + k) % 12;
    if (mesi[i] === 1) { if (cur) cur[1] = i; else cur = [i, i]; } else if (cur) { runs.push(cur); cur = null; }
  }
  return runs.sort((x, y) => (x[0] > x[1] ? x[0] - 12 : x[0]) - (y[0] > y[1] ? y[0] - 12 : y[0]));   // the run across new year first
}
/* "mar–nov" or "dic–feb, giu–ago": short enough for a card, in the page language (names from i18n monthsFor) */
const MESI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
export function goodMonthsText(mesi, names = MESI) {
  return monthRuns(mesi).map(([a, b]) => (a === b ? names[a] : names[a] + "–" + names[b])).join(", ");
}

/* data/giri/salite.json: climb id -> ids of the giri that ride over its top (scripts/build_giri_salite.mjs) */
export async function loadGiriSalite() {
  const r = await fetch(new URL("../../data/giri/salite.json", import.meta.url));
  if (!r.ok) throw new Error("giri salite " + r.status);
  return r.json();
}
/* the giri the app shows that take this climb: good in this season first, then shorter */
export function giriForClimb(ids, ready, stagione) {
  const set = new Set(ids || []);
  return ready.filter((g) => set.has(g.id))
    .sort((a, b) => (b.calcolo.stagioni[stagione] ? 1 : 0) - (a.calcolo.stagioni[stagione] ? 1 : 0) || a.calcolo.km - b.calcolo.km);
}

export async function loadGiri() {
  const r = await fetch(new URL("../../data/giri/giri.json", import.meta.url), { cache: "no-cache" });
  if (!r.ok) return [];
  return readyGiri(await r.json());
}
