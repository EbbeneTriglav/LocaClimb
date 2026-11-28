/*
 * giri.mjs - "Giri consigliati" in the v2 app (Rick 28/11/2026): pure helpers, tested in test/v2-giri.test.mjs.
 * Data: data/giri/giri.json, written by scripts/build_giri.mjs (our own tracks, seasons from the 2016-2025 climate).
 * A giro opens in the route builder (#/giro?p=...) with its stops: the road book, gears for the rider's W/kg,
 * water, bars and weather come from there, nothing is duplicated here.
 */
import { encodeStops } from "./route.mjs?v=75";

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
  return list.filter((g) => g && g.calcolo && g.calcolo.esito === "ok" && g.calcolo.controllo_km !== "da_verificare"
    && Array.isArray(g.calcolo.tappe) && g.calcolo.tappe.length >= 2 && g.calcolo.stagioni);
}

/* giri good in that season (ideal first) and of that level, nearest to `here` first when given */
export function pickGiri(list, { stagione, livello = "tutti", here = null, dist = null } = {}) {
  const rank = (g) => (g.calcolo.stagioni[stagione] === "ideale" ? 0 : 1);
  const km = (g) => (here && dist && g.calcolo.partenza_ll ? dist(here, { lat: g.calcolo.partenza_ll[0], lon: g.calcolo.partenza_ll[1] }) : 0);
  return list
    .filter((g) => !stagione || g.calcolo.stagioni[stagione])
    .filter((g) => livello === "tutti" || g.calcolo.livello === livello)
    .map((g) => ({ g, rank: rank(g), km: km(g) }))
    .sort((a, b) => a.rank - b.rank || a.km - b.km || String(a.g.nome).localeCompare(String(b.g.nome)));
}

/* the #/giro link that loads the giro's stops into the route builder */
export function giroHash(g) {
  const stops = (g.calcolo.tappe || []).map(([lat, lon]) => ({ lat, lon }));
  return "#/giro?p=" + encodeStops(stops) + (g.tipo === "gravel" ? "&s=gravel" : "");
}

/* "giu, lug, ago, set" from the 12 month flags */
const MESI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
export function goodMonthsText(mesi) {
  if (!Array.isArray(mesi)) return "";
  return MESI.filter((_, i) => mesi[i] === 1).join(", ");
}

export async function loadGiri() {
  const r = await fetch(new URL("../../data/giri/giri.json", import.meta.url), { cache: "no-cache" });
  if (!r.ok) return [];
  return readyGiri(await r.json());
}
