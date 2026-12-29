/*
 * weather.mjs - "Oggi si sale": from an hourly forecast at the summit to a verdict.
 * Open-Meteo (free, no key, CORS), several summits in ONE request. The verdict logic is pure
 * (test/v2-weather.test.mjs); fetchForecast() is the only network call.
 *
 * Hour states, worst first:  storm (temporali) > wet (pioggia) > wind (vento forte) > cold (freddo
 * in quota) > good. CAPE is used as the physical value at the hour (never averaged).
 */
export const RIDE_HOURS = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];
// COLD_C: below 8 °C at the summit an hour is not "ideal" any more (03/11/2026, Rick): you reach the top
// sweaty and the descent at ~40 km/h feels a few degrees above zero - see descentFeel() / clothing().
// SNOW_M: snow on the ground at the summit (Open-Meteo snow_depth, m) from which the road is probably snowy or closed
// (11/11/2026, Rick: Oggi suggested passes under snow). Missing data (MET Norway fallback) never triggers it.
export const T = { SNOW_M: 0.03, SNOW_FALL_CM: 2, STORM_PP: 50, STORM_CAPE: 800, STORM_CAPE_PP: 25, WET_PP: 30, WIND_KMH: 35, COLD_C: 8, MIN_WINDOW_H: 3, DESCENT_KMH: 40 };

export function hourState(x) {
  const pp = x.pp ?? 0, cape = x.cape ?? 0;
  if (pp >= T.STORM_PP || (cape >= T.STORM_CAPE && pp >= T.STORM_CAPE_PP)) return "storm";
  if (pp >= T.WET_PP) return "wet";
  if ((x.wind ?? 0) >= T.WIND_KMH) return "wind";
  if ((x.temp ?? 99) < T.COLD_C) return "cold";
  return "good";
}

/* hourly = Open-Meteo "hourly" block of ONE location; day = 0 today, 1 tomorrow...
   -> { cells: [{ h, state, temp, wind, pp }], window: { from, to } | null, label, tone, score } */
export function dayVerdict(hourly, day = 0) {
  const times = hourly.time || [];
  if (!times.length) return { cells: [], window: null, label: "Meteo non disponibile", tone: "na", score: -1 };
  const d0 = times[0].slice(0, 10), date = new Date(Date.parse(d0 + "T00:00:00Z") + day * 864e5).toISOString().slice(0, 10);
  const cells = [];
  let snowM = 0, fallCm = 0;
  for (const h of RIDE_HOURS) {
    const key = date + "T" + String(h).padStart(2, "0") + ":00", i = times.indexOf(key);
    if (i < 0) continue;
    snowM = Math.max(snowM, +hourly.snow_depth?.[i] || 0); fallCm += +hourly.snowfall?.[i] || 0;
    const x = { temp: hourly.temperature_2m?.[i], pp: hourly.precipitation_probability?.[i], wind: hourly.wind_speed_10m?.[i], cape: hourly.cape?.[i] };
    cells.push({ h, state: hourState(x), temp: x.temp, wind: x.wind, pp: x.pp });
  }
  // longest run of good hours
  let best = null, start = -1;
  cells.forEach((c, i) => {
    if (c.state === "good" && start < 0) start = i;
    if ((c.state !== "good" || i === cells.length - 1) && start >= 0) {
      const end = c.state === "good" ? i : i - 1;
      if (!best || end - start > best.end - best.start) best = { start, end };
      start = -1;
    }
  });
  const len = best ? best.end - best.start + 1 : 0;
  if (snowM >= T.SNOW_M || fallCm >= T.SNOW_FALL_CM) {
    const cm = Math.round(Math.max(snowM * 100, fallCm));
    return { cells, window: null, label: "Neve in quota", tone: "bad", score: -200 + len, snow: { cm, fall: fallCm >= T.SNOW_FALL_CM } };
  }
  if (best && len >= T.MIN_WINDOW_H) {
    const from = cells[best.start].h, to = cells[best.end].h + 1;
    return { cells, window: { from, to }, label: len >= cells.length ? "Ideale tutto il giorno" : `Ideale ${from}–${to}`, tone: "good", score: 100 + len };
  }
  const firstStorm = cells.find((c) => c.state === "storm");
  const count = (s) => cells.filter((c) => c.state === s).length;
  let label, tone = "bad";
  if (firstStorm && count("storm") >= 2) label = firstStorm.h <= 8 ? "Temporali" : `Temporali dalle ${firstStorm.h}`;
  else if (count("wet") + count("storm") >= 3) label = "Pioggia";
  else if (count("wind") >= 3) label = "Vento forte";
  else if (count("cold") >= 3) { label = "Freddo in quota"; tone = "warn"; }
  else { label = len ? `Finestra breve ${cells[best.start].h}–${cells[best.end].h + 1}` : "Variabile"; tone = "warn"; }
  return { cells, window: null, label, tone, score: len * 10 - count("storm") * 5 };
}

/* Highest and lowest temperature of a calendar day (0 = today), rounded; null when most of the day is missing
   (MET Norway, our fallback, starts from the current hour: half a day would give a wrong maximum or minimum). */
export function dayTemps(hourly, day = 0) {
  const times = (hourly && hourly.time) || [];
  if (!times.length) return null;
  const date = new Date(Date.parse(times[0].slice(0, 10) + "T00:00:00Z") + day * 864e5).toISOString().slice(0, 10);
  const t = times.map((k, i) => (k.startsWith(date) ? hourly.temperature_2m?.[i] : null)).filter((x) => Number.isFinite(x));
  return t.length >= 20 ? { max: Math.round(Math.max(...t)), min: Math.round(Math.min(...t)) } : null;
}
/* the day a rider is thinking about: from 18 on, tomorrow (a climb "for today" at nine in the evening helps nobody) */
export function rideDay(hour) { return hour >= 18 ? 1 : 0; }

/* The climb page's one-look answer. shut: the pass is closed for the winter; maybe: in its closing/reopening window.
   -> { tone, head, sub, more? }: Italian labels known to lib/i18n.mjs (one sentence each: it matches whole labels) */
export function verdictText(v, { day = 0, shut = false, maybe = false, title = "Meteo sul passo" } = {}) {
  const w = day ? "Domani" : "Oggi";
  if (shut) return { tone: "na", head: title, sub: "Per ora da qui non si passa." };
  const a = advice(v);
  if (!a) return null;
  if (!v.window) return { tone: v.tone, head: a.head, sub: a.sub };
  const { from, to } = v.window, storm = v.cells.find((c) => c.h >= to && c.state === "storm");
  const first = v.cells[0].h, last = v.cells[v.cells.length - 1].h + 1;
  const good = from <= first && to >= last ? "In cima il tempo è buono tutto il giorno." : to >= last ? `In cima il tempo è buono dalle ${from} in poi.`
    : from <= first ? `In cima il tempo è buono fino alle ${to}.` : `In cima il tempo è buono dalle ${from} alle ${to}.`;
  return { tone: maybe ? "warn" : "good", head: maybe ? "Tempo buono, strada da verificare" : `${w} si sale`,
    sub: good, ...(storm ? { more: `Dalle ${storm.h} sale il rischio temporali.` } : {}) };
}

/* Wind chill (Environment Canada / NWS formula, °C, km/h) of the descent: the air speed is the
   descent speed plus the wind (worst case, head wind). Used up to 20 °C (officially it stops at
   10 °C, but a sweaty rider at 40 km/h feels it well above that); above, a degree or two. */
export function descentFeel(temp, wind = 0, speed = T.DESCENT_KMH) {
  if (temp == null) return null;
  const v = speed + Math.max(0, wind || 0);
  if (temp > 20) return Math.round(temp - v / 40); // summer: a degree or two
  const k = Math.pow(v, 0.16);
  return Math.round(13.12 + 0.6215 * temp - 11.37 * k + 0.3965 * temp * k);
}

/* What to wear, from the coldest summit hour of the ride window (or of the day): the descent decides */
export function clothing(v) {
  if (!v || !v.cells.length) return null;
  const hrs = v.window ? v.cells.filter((c) => c.h >= v.window.from && c.h < v.window.to) : v.cells;
  const withT = hrs.filter((c) => c.temp != null);
  if (!withT.length) return null;
  const cold = withT.reduce((a, c) => (c.temp < a.temp ? c : a));
  const top = Math.round(cold.temp), feel = descentFeel(cold.temp, cold.wind);
  let text;
  if (feel >= 16) text = "Estivo: maglia e pantaloncini, gilet antivento per la discesa.";
  else if (feel >= 10) text = "Manicotti, gambali e gilet antivento per la discesa.";
  else if (feel >= 4) text = "Maglia termica a maniche lunghe, gambali, guanti lunghi e giacca antivento per scendere. In cima cambia la maglia sudata con una asciutta.";
  else if (feel >= 0) text = "Da inverno: calzamaglia, giacca termica, guanti invernali, copriscarpe e scaldacollo. Porta una maglia asciutta e cambiati in cima prima di scendere: sudato, in discesa si gela.";
  else text = "Gelo in discesa: possibile ghiaccio sulla strada in ombra. Valuta un giro più basso; se sali, abbigliamento invernale completo e maglia asciutta di ricambio.";
  return { top, feel, text, line: `In cima ${top}° · in discesa percepiti ${feel}°` };
}

/* "Parti entro le 10:30"-style advice for the climb page */
export function advice(v) {
  if (!v || !v.cells.length) return null;
  if (v.window) {
    const stormAfter = v.cells.find((c) => c.h >= v.window.to && c.state === "storm");
    if (v.window.to <= 19 && stormAfter) return { head: `Parti entro le ${v.window.to - 2}:00`, sub: `Dalle ${stormAfter.h} sale il rischio temporali.` };
    return { head: v.label, sub: "Niente temporali, vento e temperatura buoni in quota." };
  }
  if (v.snow) return { head: v.label, sub: v.snow.fall ? "Nevica in cima: strada probabilmente innevata o chiusa. Verifica prima di partire." : "C'è neve in cima: strada probabilmente innevata o chiusa. Verifica prima di partire." };
  return { head: v.label, sub: "Guarda la fascia oraria qui sotto prima di partire." };
}

/* points: [{ lat, lon, ele }] (summits). Returns one hourly block per point, same order. */
/* On locaride.app the weather goes through our Worker (/api/meteo, cf/meteo.js): Open-Meteo first,
   MET Norway (Yr) when it is down, cached ~30 min. Elsewhere (local server, previews) Open-Meteo direct. */
let SOURCE = "open-meteo";
export function meteoSource() { return SOURCE; }
export function meteoUrl(q, host = globalThis.location && globalThis.location.hostname) {
  if (host === "locaride.app") {
    let tz = "Europe/Rome";
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || tz; } catch { /* default */ }
    return "/api/meteo?" + q.toString() + "&tz=" + encodeURIComponent(tz);
  }
  return "https://api.open-meteo.com/v1/forecast?" + q.toString();
}
async function meteoJson(q) {
  const r = await fetch(meteoUrl(q));
  if (!r.ok) throw new Error("meteo " + r.status);
  const j = await r.json();
  SOURCE = (Array.isArray(j) ? j[0] : j)?.source === "met.no" ? "met.no" : "open-meteo";
  return j;
}

export async function fetchForecast(points, days = 3) {
  if (!points.length) return [];
  const q = new URLSearchParams({
    latitude: points.map((p) => p.lat.toFixed(4)).join(","),
    longitude: points.map((p) => p.lon.toFixed(4)).join(","),
    elevation: points.map((p) => Math.round(p.ele ?? 0)).join(","),
    hourly: "temperature_2m,precipitation_probability,wind_speed_10m,cape,snow_depth,snowfall",
    timezone: "auto", forecast_days: String(days)
  });
  const j = await meteoJson(q);
  return (Array.isArray(j) ? j : [j]).map((x) => x.hourly || {});
}

/* ---------------------------------------------------------------- 7 days at the summit */
const WMO = [[0, "Sereno"], [3, "Nuvoloso"], [48, "Nebbia"], [57, "Pioviggine"], [67, "Pioggia"], [77, "Neve"], [82, "Rovesci"], [86, "Neve"], [99, "Temporali"]];
export function wmoLabel(code) { for (const [max, l] of WMO) if (code <= max) return l; return "–"; }
/* pure: Open-Meteo "daily" block -> rows */
export function dailyRows(daily) {
  const t = daily.time || [];
  return t.map((d, i) => ({
    date: d, label: wmoLabel(daily.weather_code?.[i] ?? 0), code: daily.weather_code?.[i],
    tmax: daily.temperature_2m_max?.[i], tmin: daily.temperature_2m_min?.[i],
    pp: daily.precipitation_probability_max?.[i], wind: daily.wind_speed_10m_max?.[i]
  }));
}
export async function fetchDaily(p) {
  const q = new URLSearchParams({
    latitude: p.lat.toFixed(4), longitude: p.lon.toFixed(4), elevation: String(Math.round(p.ele ?? 0)),
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max",
    timezone: "auto", forecast_days: "7"
  });
  return dailyRows((await meteoJson(q)).daily || {});
}
