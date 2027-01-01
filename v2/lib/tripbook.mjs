/*
 * tripbook.mjs - the road book of a CicloViaggio (#/cicloviaggio, Rick 31/12/2026: "il roadbook del cicloviaggio con giri in bici e
 * treni e varie"): a cover with the whole trip on a map, day by day every ride, train and bus with its hours, what to buy or check
 * before leaving; then one road book page for every ride (rideout.mjs roadbookBody). Pure; test/v2-tripbook.test.mjs.
 *
 * d: { lang, title, date, url, mapImg, est (some hours are guessed), like (hours of a similar day),
 *      nDays (the last arrival included), days: [{ label, km, up, ride, from, to, night, rows: [{ kind: "bike" | "train" | "bus" | "own", dep, arr,
 *      on (the day it arrives, when it is another one), from, to, info, est }] }],
 *      todo: [{ op, price, note, url }], places: [name, ...] (the numbers on the map), rides: [road book data of rideout.mjs] }
 */
import { logoSvg } from "./logo.mjs?v=132";
import { esc, hm, n0, rbPage, roadbookBody } from "./rideout.mjs?v=132";

const TXT = {
  it: { book: "Road book del CicloViaggio", days: ["giorno", "giorni"], km: "km in bici", m: "metri", ride: "in sella", trains: "treni e bus", plan: "Il programma", when: "Ora", how: "Come", where: "Da dove a dove", info: "Dettagli",
    kind: { bike: "Bici", train: "Treno", bus: "Bus", own: "Altro" }, sleep: "Notte a", todo: "Prima di partire", todoNote: "Biglietti e regole per la bici, operatore per operatore. Controlla sempre l'orario ufficiale il giorno prima.",
    est: "stima", estNote: "Gli orari segnati «stima» non sono ufficiali: scrivi quello vero prima di partire.", like: "Per queste date gli orari non sono ancora usciti: sono quelli di un giorno uguale.", src: "Orari: Transitous · Dati © OpenStreetMap contributors", mapAlt: "La mappa del viaggio" },
  en: { book: "Bike trip road book", days: ["day", "days"], km: "km by bike", m: "metres", ride: "riding", trains: "trains and buses", plan: "The plan", when: "Time", how: "How", where: "From, to", info: "Details",
    kind: { bike: "Bike", train: "Train", bus: "Bus", own: "Other" }, sleep: "Night in", todo: "Before you leave", todoNote: "Tickets and bike rules, operator by operator. Always check the official timetable the day before.",
    est: "guess", estNote: "The times marked “guess” are not official: write the real one before you leave.", like: "The timetable for these dates is not out yet: these are the times of a similar day.", src: "Timetables: Transitous · Data © OpenStreetMap contributors", mapAlt: "Map of the trip" },
  es: { book: "Road book del cicloviaje", days: ["día", "días"], km: "km en bici", m: "metros", ride: "en bici", trains: "trenes y buses", plan: "El programa", when: "Hora", how: "Cómo", where: "De dónde a dónde", info: "Detalles",
    kind: { bike: "Bici", train: "Tren", bus: "Bus", own: "Otro" }, sleep: "Noche en", todo: "Antes de salir", todoNote: "Billetes y reglas para la bici, operador por operador. Mira siempre el horario oficial el día antes.",
    est: "estimación", estNote: "Los horarios marcados «estimación» no son oficiales: escribe el real antes de salir.", like: "Los horarios de estas fechas aún no han salido: son los de un día igual.", src: "Horarios: Transitous · Datos © colaboradores de OpenStreetMap", mapAlt: "El mapa del viaje" }
};
const CSS = `<style>
.plan td { padding: 6px; } .plan tr.d td { background: #0B0F14; color: #fff; font: 800 13pt "Barlow Condensed", "Arial Narrow", sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; } .plan tr.d span { font: 400 10pt "Barlow", sans-serif; margin-left: 8px; }
.plan .k { display: inline-block; min-width: 46px; text-align: center; padding: 1px 6px; border-radius: 5px; font: 700 9pt "Barlow", sans-serif; color: #fff; background: #56616D; -webkit-print-color-adjust: exact; print-color-adjust: exact; } .plan .k.bike { background: #4E7A12; } .plan .k.train, .plan .k.bus { background: #3565C9; }
.plan tr.sl td { font-weight: 600; background: #F5F7F9; } .plan .es { color: #A35A00; font-weight: 600; } .places { margin: 0; padding-left: 20px; } .places li { padding: 2px 0; } .warn { border-left: 5px solid #A35A00; padding: 2px 0 2px 12px; }
.cover .fig.wide { grid-template-columns: 66mm 1fr; } .todo { margin: 0; padding: 0; list-style: none; columns: 3; column-gap: 18px; } .todo li { padding: 6px 0 6px 24px; border-bottom: 1px solid #E3E7EB; position: relative; break-inside: avoid; } .todo li::before { content: ""; position: absolute; left: 0; top: 9px; width: 13px; height: 13px; border: 1.5px solid #0B0F14; border-radius: 3px; }
</style>`;
const okImg = (s) => /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(s || "");

export function tripBookHtml(d) {
  const L = d.lang === "en" || d.lang === "es" ? d.lang : "it", T = TXT[L], sum = (k) => d.days.reduce((a, x) => a + (x[k] || 0), 0);
  const nd = d.nDays || d.days.length;
  const carried = d.days.reduce((a, x) => a + x.rows.filter((r) => r.kind !== "bike").length, 0);
  const row = (r) => `<tr><td class="n">${esc(r.dep)}–${esc(r.arr)}${r.on ? `<br><small>${esc(r.on)}</small>` : ""}${r.est ? ` <span class="es">${T.est}</span>` : ""}</td><td><span class="k ${r.kind}">${T.kind[r.kind]}</span></td><td><b>${esc(r.from)} → ${esc(r.to)}</b></td><td>${esc(r.info || "")}</td></tr>`;
  const day = (x) => `<tr class="d"><td colspan="4">${esc(x.label)}<span>${x.km ? `${n0(x.km, 0, L)} km · +${n0(x.up, 0, L)} m · ` : ""}${x.ride >= 5 ? `${hm(x.ride)} ${T.ride}` : ""}</span></td></tr>${x.rows.map(row).join("")}${x.night ? `<tr class="sl"><td colspan="4">${T.sleep} ${esc(x.night)}</td></tr>` : ""}`;
  const cover = `${CSS}<div class="cover"><div class="top"><span class="brand">${logoSvg(20)}LocaRide · ${T.book}</span><span class="mu">${esc(d.date || "")}</span></div>
<h1>${esc(d.title)}</h1>
<div class="stats"><div><b>${nd}</b><span>${T.days[nd === 1 ? 0 : 1]}</span></div><div><b>${n0(sum("km"), 0, L)}</b><span>${T.km}</span></div><div><b>+${n0(sum("up"), 0, L)}</b><span>${T.m}</span></div><div><b>${carried}</b><span>${T.trains}</span></div></div>
${okImg(d.mapImg) ? `<div class="fig wide"><img class="map" src="${esc(d.mapImg)}" alt="${esc(T.mapAlt)}"><ol class="places">${(d.places || []).map((p) => `<li>${esc(p)}</li>`).join("")}</ol></div>` : ""}
<h2>${T.plan}</h2>${d.est ? `<p class="warn">${T.estNote}</p>` : ""}${d.like ? `<p class="mu">${T.like}</p>` : ""}
<table class="plan"><thead><tr><th style="text-align:right">${T.when}</th><th>${T.how}</th><th>${T.where}</th><th>${T.info}</th></tr></thead><tbody>${d.days.map(day).join("")}</tbody></table>
${(d.todo || []).length ? `<h2>${T.todo}</h2><p class="mu">${T.todoNote}</p><ul class="todo">${d.todo.map((x) => `<li><b>${esc(x.op)}</b>${x.price ? " · " + esc(x.price) : ""}${x.note ? `<br><span class="mu">${esc(x.note)}</span>` : ""}${x.url ? `<br><span class="mu">${esc(x.url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0])}</span>` : ""}</li>`).join("")}</ul>` : ""}

<footer><span>${T.src}</span><span>locaride.app/cicloviaggio</span></footer></div>`;
  return rbPage({ lang: L, title: d.title }, cover + (d.rides || []).map((r) => `<section class="day">${roadbookBody({ ...r, lang: L })}</section>`).join(""));
}
/* the rows of one stretch: a journey is one row per train, and the way to and from the stations when it is worth a line */
export function legRows(l, e, from, to, { nice, hm: hhmm, bikeInfo, rowInfo, isBus, onDay = () => "" }) {
  const t = (ms) => hhmm(new Date(ms).toISOString()), min = (x) => (Date.parse(x.arr) - Date.parse(x.dep)) / 60000;
  const on = (a, z) => { const d = onDay(a, z); return d ? { on: d } : {}; };
  if (!e.it) return [{ kind: l.m === "bike" ? "bike" : "own", dep: t(e.dep), arr: t(e.arr), ...on(e.dep, e.arr), from, to, info: l.m === "bike" ? bikeInfo(e) : l.what || "", est: e.state === "est" }];
  const legs = e.it.legs || [], last = legs.length - 1;
  return legs.map((x, i) => {
    if (x.cat === "self") return /^(BIKE|bicycle)$/i.test(x.mode || "") && min(x) >= 5 ? { kind: "bike", dep: hhmm(x.dep), arr: hhmm(x.arr), ...on(e.dep, x.arr), from: i === 0 ? from : nice(legs[i - 1].to.name), to: i === last ? to : nice(legs[i + 1].from.name), info: "" } : null;
    return { kind: isBus(x) ? "bus" : "train", dep: hhmm(x.dep), arr: hhmm(x.arr), ...on(e.dep, x.arr), from: nice(x.from.name, true), to: nice(x.to.name, true), info: rowInfo(x) };
  }).filter(Boolean);
}
