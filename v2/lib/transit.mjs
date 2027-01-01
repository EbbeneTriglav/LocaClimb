/*
 * transit.mjs - "Treno + bici" in the Giro (18/11/2026): take a regional train towards the climbs, ride from the
 * station. Pure helpers, tested in test/v2-transit.test.mjs. Timetables come from our Worker (cf/transit.js:
 * Transitous, HERE as the fallback), already in one shape; whether a bike may ride along comes from
 * data/rail_bike_rules.json, because no timetable says it (Italian feeds leave bikes_allowed empty).
 */
import { havKm } from "./climb.mjs?v=133";

export const TRANSIT = "/api/transit";
export const MIN_KM = 25;          // shorter than this from home to the first stop: no train offered
const RANK = { no: 3, reserve: 2, check: 1, yes: 0 };

export function stopsUrl(lat, lon, km = 45) { return `${TRANSIT}/stops?lat=${(+lat).toFixed(4)}&lon=${(+lon).toFixed(4)}&km=${Math.round(km)}`; }
/* wide: only the journeys with an Intercity, EuroCity or Railjet. rideHome: the trip back, the last stretch from the station is ridden (the Worker's post=bike) */
export function planUrl(from, to, iso, n = 3, rideHome = false, bus = false, wide = false) {
  return `${TRANSIT}/plan?from=${(+from.lat).toFixed(5)},${(+from.lon).toFixed(5)}&to=${(+to.lat).toFixed(5)},${(+to.lon).toFixed(5)}&time=${encodeURIComponent(iso)}&n=${n}${rideHome ? "&post=bike" : ""}${bus ? "&bus=1" : ""}${wide ? "&wide=1" : ""}`;
}

/* the moment the rider leaves home: day offset (0 today) + "HH:MM", local time -> ISO (UTC). It may be past: trainFrom */
export function departIso(day, hhmm, now = new Date()) {
  const [h, m] = String(hhmm || "08:00").split(":").map(Number), d = new Date(now);
  d.setHours(h || 0, m || 0, 0, 0); d.setDate(d.getDate() + (+day || 0));
  return d.toISOString();
}
/* trains are searched from there, never from a time already gone (today at 08:00, asked at 15:00) */
export function trainFrom(iso, now = new Date()) { return Date.parse(iso) < +now - 60000 ? { iso: new Date(now).toISOString(), past: true } : { iso, past: false }; }
/* today's hour is gone: are today's trains still a day out? Only if one gets to the first stop before `lastHour` of the same
   day; otherwise the Giro searches tomorrow at the hour asked (Rick 31/12/2026: in the evening every train was thrown away
   with "you get there later than by bike") */
export function stillToday(etas, now = new Date(), lastHour = 18) {
  const end = new Date(now); end.setHours(lastHour, 0, 0, 0);
  return (etas || []).some((t) => t <= +end);
}
/* minutes after local midnight of an ISO time (the Giro counts its clock that way) */
export function minuteOfDay(iso) { const d = new Date(iso); return d.getHours() * 60 + d.getMinutes(); }
export function hm(iso) { const d = new Date(iso); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }
export function dur(min) { const t = Math.round(min), h = Math.floor(t / 60), m = t % 60; return h ? `${h}h${String(m).padStart(2, "0")}` : `${m} min`; }

/* stations worth a train: clearly closer to the climb than home is, at most maxKm from it; small halts lose
   against a real station a few km further (importance from the timetable); of two stations within 6 km only the more
   important one stays */
export function pickStations(stations, home, target, max = 3, maxKm = 60) {
  const direct = havKm(home.lat, home.lon, target.lat, target.lon);
  const ok = (stations || []).map((s) => ({ ...s, toT: havKm(s.lat, s.lon, target.lat, target.lon), toH: havKm(s.lat, s.lon, home.lat, home.lon) }))
    .filter((s) => s.toT <= maxKm && s.toT < direct - MIN_KM / 2 && s.toH > 5)
    .map((s) => ({ ...s, score: s.toT + ((s.imp || 0) < 1e-4 ? 8 : 0) }))
    .sort((a, b) => a.score - b.score);
  const out = [];
  for (const s of ok) {
    // the same place twice (RhB and FS at Tirano) or a halt next to a real station (Campocologno, Villa di Tirano
    // next to Tirano): one of them, the more important - the halt comes first in distance but is the worse train stop
    const k = out.findIndex((o) => havKm(o.lat, o.lon, s.lat, s.lon) < 6);
    if (k >= 0) { if ((s.imp || 0) > (out[k].imp || 0)) out[k] = s; continue; }
    out.push(s);
  }
  // the max quickest guesses, not the max nearest: 15 Engadin halts pushed Merano out of Bolzano -> Stelvio (30/12/2026)
  const keep = new Set([...out].sort((a, b) => guessHours(a) - guessHours(b)).slice(0, max));
  return out.filter((s) => keep.has(s));
}
/* a train that brings you to the first stop later than riding all the way is no help (Bolzano -> Stelvio through Milano
   and Edolo; Barcelona -> Ripoll through France): an hour of grace, because the train is rest */
export const GRACE_H = 1;
export function worthIt(eta, leaveMs, homeRoadKm) { return !(homeRoadKm > 0) || eta <= leaveMs + (homeRoadKm / 18 + GRACE_H) * 3600000; }

/* lines that run but are not in the timetables we read (data/rail_bike_rules.json "missing"): said, not hidden.
   A line counts when one of its stations is clearly closer to the climb than home is */
export function missingLines(rules, home, target, maxKm = 45) {
  const direct = havKm(home.lat, home.lon, target.lat, target.lon);
  return ((rules && rules.missing) || []).filter((m) => (!m.home || inBox(home, m.home)) && (m.stations || []).some(([, la, lo]) => { const d = havKm(la, lo, target.lat, target.lon); return d <= maxKm && d < direct - MIN_KM / 2; }));
}

const inBox = (p, b) => !!(p && b) && p.lat >= b[0] && p.lon >= b[1] && p.lat <= b[2] && p.lon <= b[3];
export const isBus = (l) => /^(bus|coach)$/i.test((l && l.mode) || "");
const NO_BUS = { bike: "no", price: "", note: "Nel viaggio c'è un autobus: la bici di solito non sale." };
/* the operator rule for one train leg; unknown operators and kinds: "check" */
export function bikeRule(leg, rules) {
  const cat = leg && leg.cat;
  for (const o of (rules && rules.operators) || []) {
    let re; try { re = new RegExp(o.match, "i"); } catch { continue; }
    if (!re.test((leg && leg.agency) || "")) continue;
    if (isBus(leg)) {   // only the lines known to have a rack ("lines": all when it is missing)
      const u = o.bus && (!o.bus.lines || o.bus.lines.includes(String(leg.name || "").replace(/^\D+/, ""))) ? o.bus : null;
      const mo = leg.dep ? new Date(leg.dep).getMonth() + 1 : 0, off = u && u.months && mo && (mo < u.months[0] || mo > u.months[1]);
      return u ? { ...u, ...(off ? { bike: "check", price: "", note: "Fuori stagione il portabici può mancare: chiedi all'operatore prima di partire." } : {}), op: o.name, ticket: u.ticket || o.ticket, source: u.source || o.source, checked: o.checked } : { ...NO_BUS, op: o.name, ticket: "" };
    }
    const kind = cat === "long" && ((o.kinds || []).find((x) => new RegExp(x.match, "i").test((leg && leg.name) || "")) || (o.longAreas || []).find((x) => inBox(leg.from, x.box) || inBox(leg.to, x.box)));
    if (kind) return { bike: kind.bike, price: kind.price, note: kind.note, op: kind.op || o.name, ticket: kind.ticket || o.ticket, source: kind.source || o.source, checked: kind.checked || o.checked };
    const r = cat === "long" ? o.long || { bike: "no", price: "", note: "" } : cat === "regional" ? o.regional : null;
    const at = r && cat === "regional" && (o.areas || []).find((x) => inBox(leg.from, x.box) && inBox(leg.to, x.box));
    if (at) return { ...r, price: at.price, note: at.note, op: o.name, ticket: o.ticket, source: at.source, checked: o.checked };
    if (r) return { ...r, op: o.name, ticket: o.ticket, source: o.source, checked: o.checked };
  }
  if (isBus(leg)) return { ...NO_BUS, op: (leg && leg.agency) || "", ticket: "", ask: true };
  if (/^ferry$/i.test((leg && leg.mode) || "")) return { bike: "check", price: "", note: "Sui battelli di solito la bici sale con un biglietto: chiedi al molo.", op: leg.agency || "", ticket: "" };
  if (cat === "long") return { bike: "check", price: "", note: "Treno a lunga percorrenza: di solito la bici montata non sale o va prenotata.", op: (leg && leg.agency) || "", ticket: "", blind: true };
  return { bike: "check", price: "", note: "Controlla sull'orario se il treno porta bici montate.", op: (leg && leg.agency) || "", ticket: "" };
}

/* the feeds write some stations in capitals (REGGIO EMILIA, BOLOGNA C.LE): as on the signs, "Reggio Emilia" */
export function nice(s, stop = false) {   // stop: a station, where three letters are a name (ORA, BRA), not an acronym
  const t = String(s || ""); if (t !== t.toUpperCase() || !/[A-ZÀ-Ý]{3}/.test(t) || (!stop && t.length < 5 && !/ /.test(t))) return t;
  return t.toLowerCase().replace(/(^|[\s.'’/-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/\.Le\b/g, ".le").replace(/ (Di|Del|Della|Dei|Delle|In|Al|A|E|Sul) /g, (m) => m.toLowerCase());
}
/* the stations to ask the trains of: the best guesses, but not neighbours on one line (Reggio Emilia -> Passo Resia, 31/12/2026:
   Scuol, Ardez, Sagliains and Zernez took every place and Merano, two hours earlier, was never asked). list is ranked */
export function spreadOut(list, max, km = 15) {
  const out = list.slice(0, Math.ceil(max / 2));      // the best guesses as they are, the other places to stations farther apart
  for (const s of list) if (out.length < max && !out.some((o) => havKm(o.lat, o.lon, s.lat, s.lon) < km)) out.push(s);
  for (const s of list) if (out.length < max && !out.includes(s)) out.push(s);
  return out;
}
export const rides = (it) => ((it && it.legs) || []).filter((l) => l.cat !== "self");
/* an itinerary as the Giro shows it: the worst bike rule of its trains decides; a bus in the middle = no bike */
export function itinView(it, rules) {
  const rs = rides(it), trains = rs.filter((l) => l.cat === "regional" || l.cat === "long");
  const other = rs.filter((l) => l.cat === "other"), bus = other.some((l) => bikeRule(l, rules).bike === "no" || !l.mode);
  const per = trains.concat(other.filter((l) => l.mode)).map((l) => bikeRule(l, rules));
  let worst = per.reduce((w, r) => (RANK[r.bike] > RANK[w.bike] ? r : w), per[0] || { bike: "check" });
  if (bus) worst = { ...worst, bike: "no", note: "Nel viaggio c'è un autobus: la bici di solito non sale." };
  const first = rs[0], last = rs[rs.length - 1];
  // the stretch pedalled to the first station: when to leave home and how long it takes (under 5 minutes: not worth a line)
  const b = it.legs && it.legs[0], ride = b && /^(BIKE|bicycle)$/i.test(b.mode || "") ? Math.round((Date.parse(b.arr) - Date.parse(b.dep)) / 60000) : 0;
  return {
    ride: ride >= 5 ? ride : 0, leave: it.dep, home: it.arr,
    dep: first ? first.dep : it.dep, arr: last ? last.arr : it.arr, from: first && first.from ? nice(first.from.name, true) : "", to: last && last.to ? nice(last.to.name, true) : "",
    names: rs.map((l) => [l.name, nice(l.agency)].filter(Boolean).join(" ")).filter((x, i, a) => a.indexOf(x) === i).join(" + "),
    changes: Math.max(0, rs.length - 1), bike: worst.bike, rule: worst, askBus: bus && other.every((l) => bikeRule(l, rules).ask || bikeRule(l, rules).bike !== "no"),
    prices: per.map((r) => r.price).filter((x, i, a) => x && a.indexOf(x) === i),
    tickets: per.filter((r) => r.ticket).map((r) => ({ op: r.op, url: r.ticket })).filter((x, i, a) => a.findIndex((y) => y.url === x.url) === i)
  };
}
/* a train with few places to book goes first only when it saves a quarter of an hour; a long-distance train nobody has a rule for is not offered */
const BOOK_MS = 15 * 60000;
export const worth = (it, rules) => Date.parse(it.arr) + (itinView(it, rules).bike === "reserve" ? BOOK_MS : 0);
export const known = (it, rules) => !rides(it).some((l) => bikeRule(l, rules).blind);
/* the itineraries a rider with a bike can take, earliest arrival first */
export function bikeable(its, rules) { return (its || []).filter((it) => itinView(it, rules).bike !== "no" && known(it, rules)).sort((a, b) => worth(a, rules) - worth(b, rules)); }

/* the train part on the map: one dashed line per ride */
export function trainFeatures(it) {
  return rides(it).filter((l) => (l.geom || []).length > 1).map((l) => ({ type: "Feature", properties: { cat: l.cat }, geometry: { type: "LineString", coordinates: l.geom.map(([la, lo]) => [lo, la]) } }));
}

/* data/rail_bike_rules.json, once (from this file: the page may move) */
let RULES = null;
export function loadBikeRules() {
  if (!RULES) RULES = fetch(new URL("../../data/rail_bike_rules.json", import.meta.url), { cache: "no-cache" }).then((r) => (r.ok ? r.json() : { operators: [] })).catch(() => ({ operators: [] }));
  return RULES;
}

/* OSRM table (one call): road km from every station to the first stop. Distance by road, not in a straight line:
   from the Engadin the Stelvio is 34 km away as the crow flies but behind two passes. null = use the straight line */
export function roadTableUrl(stations, target) {
  const pts = [...stations, target].map((p) => (+p.lon).toFixed(5) + "," + (+p.lat).toFixed(5)).join(";");
  return `https://router.project-osrm.org/table/v1/driving/${pts}?sources=${stations.map((_, i) => i).join(";")}&destinations=${stations.length}&annotations=distance`;
}
export function roadKm(j, n) {
  const d = j && j.code === "Ok" && j.distances;
  return Array.from({ length: n }, (_, i) => (d && d[i] && d[i][0] != null ? d[i][0] / 1000 : null));
}
/* which stations to ask the timetable for: the quickest guess of the day, train (straight line from home at 60 km/h)
   + ride (road km, else straight x1.4, at 18 km/h), in hours */
export function guessHours(s) { return s.toH / 60 + (s.road != null ? s.road : s.toT * 1.4) / 18; }

/* ---- "In giornata?" (Rick, 19/11/2026): train there, the ride, back to the station, train home the same day ---- */
export const BUFFER_MIN = 10;   // bike to the platform, ticket, a drink

/* the ride back from the last stop to the station: nothing when the ride ends there (< 1.5 km); otherwise an
   estimate - road ~1.3 x the straight line at 20 km/h (mostly back down to the valley) - said "stima" in the UI */
export function toStation(last, st) {
  const d = havKm(last.lat, last.lon, st.lat, st.lon);
  if (d < 1.5) return { km: 0, min: 0 };
  const km = Math.round(d * 1.3);
  return { km, min: Math.round(km / 20 * 60) };
}

/* the verdict from the trains searched from `readyMs` (bike allowed, ride home included in the arrival):
   ok = the first one gets you home the same day; late = only after midnight; next = the last one is gone, the first
   leaves another day; none = no train with the bike */
export function dayTrip(readyMs, backs, rules) {
  const vs = (backs || []).map((it) => itinView(it, rules)).filter((v) => v.bike !== "no" && Date.parse(v.dep) >= readyMs - 60000)
    .sort((a, b) => Date.parse(a.dep) - Date.parse(b.dep));
  if (!vs.length) return { state: "none" };
  const v = vs[0], day = (x) => new Date(x).toDateString(), today = day(readyMs);
  return { state: day(v.home || v.arr) === today ? "ok" : day(v.dep) === today ? "late" : "next", dep: v.dep, arr: v.home || v.arr, names: v.names, wait: Math.round((Date.parse(v.dep) - readyMs) / 60000) };
}
