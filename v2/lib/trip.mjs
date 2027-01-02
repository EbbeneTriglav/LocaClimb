/*
 * trip.mjs - "Crea il tuo CicloViaggio" (#/cicloviaggio; #/viaggio in the first links, Rick 31/12/2026: "una sorta di local maps ma dinamico, dove gli dico cosa vorrei fare
 * pedalando e cosa in treno o mezzo che porta la bici"): a chain of places, and between two of them a stretch the rider
 * chooses: ridden, by train, by train or bus, or with something of their own (a lift, a line that is in no timetable).
 * A clock runs along the chain; a night at a place starts the next day. Pure functions, tested in test/v2-trip.test.mjs;
 * timetables and bike rules are those of transit.mjs, the page is drawn by app.mjs (renderTrip).
 *
 * A trip: { date: "YYYY-MM-DD", start: "HH:MM", pts: [{ lat, lon, name, night }], legs: [{ m, pick, dep, arr, what }] }
 *   legs[i] goes from pts[i] to pts[i + 1]. pick = the departure the rider chose (ISO); dep / arr / what = an own stretch.
 *   est = minutes guessed for a train that is in no timetable of ours, until the rider writes its hours.
 *   st: the place is a station (the journey ends on its platform, nobody rides the last kilometres).
 */
import { havKm } from "./climb.mjs?v=136";
import { itinView, rides, worth, known, BUFFER_MIN } from "./transit.mjs?v=136";

export const MODES = ["bike", "train", "bus", "own"];
const CODE = { bike: "b", train: "t", bus: "u", own: "o" }, MODE = { b: "bike", t: "train", u: "bus", o: "own" };
export const MAX_PTS = 14;
export const isTransit = (m) => m === "train" || m === "bus";

const pad = (x) => String(x).padStart(2, "0");
export const dayStr = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
/* local date + hour -> ms; n days later */
export function at(date, hhmm, n = 0) { const [y, m, d] = date.split("-").map(Number), [h, k] = String(hhmm || "08:00").split(":").map(Number); return +new Date(y, m - 1, d + n, h || 0, k || 0); }
/* the start a rider expects: tomorrow at eight when today's eight o'clock is gone */
export function firstDate(now = new Date(), start = "08:00") { return dayStr(new Date(at(dayStr(now), start) > +now ? +now : +now + 864e5)); }

export function newTrip(pts, date, start = "08:00") { return { date, start, pts: pts.map((p) => ({ ...p })), legs: pts.slice(1).map(() => ({ m: "bike" })) }; }
/* a place between pts[i] and pts[i + 1]: both stretches keep the way of the one they split, or `modes` */
export function insertPt(t, i, p, modes = null) {
  const was = t.legs[i].m, m = modes || (isTransit(was) || was === "own" ? [was === "own" ? "bike" : was, "bike"] : [was, was]);
  return { ...t, pts: [...t.pts.slice(0, i + 1), { ...p }, ...t.pts.slice(i + 1)], legs: [...t.legs.slice(0, i), { m: m[0] }, { m: m[1] }, ...t.legs.slice(i + 1)] };
}
export function addPt(t, p, m = "bike") { return { ...t, pts: [...t.pts, { ...p }], legs: [...t.legs, { m }] }; }
/* a place taken out: the two stretches become one, ridden unless both were the same */
export function removePt(t, i) {
  if (t.pts.length <= 2) return t;
  const pts = t.pts.filter((_, k) => k !== i);
  if (i === 0) return { ...t, pts, legs: t.legs.slice(1) };
  if (i === t.pts.length - 1) return { ...t, pts, legs: t.legs.slice(0, -1) };
  const a = t.legs[i - 1].m, b = t.legs[i].m;
  return { ...t, pts, legs: [...t.legs.slice(0, i - 1), { m: a === b && a !== "own" ? a : "bike" }, ...t.legs.slice(i + 1)] };
}
export function movePt(t, i, p) {      // another place at the same step: the departures chosen around it no longer hold
  return { ...t, pts: t.pts.map((q, k) => (k === i ? { ...p, ...(q.night ? { night: true } : {}) } : q)), legs: t.legs.map((l, k) => (k === i || k === i - 1 ? { ...l, pick: undefined } : l)) };
}
/* the way home: from the last place back by bike to the last station used, then the same line home */
export function wayBack(t) {
  const k = t.legs.findLastIndex((l) => isTransit(l.m)); if (k < 0) return addPt(t, bare(t.pts[0]), "bike");
  const st = bare(t.pts[k + 1]), home = bare(t.pts[k]), atSt = near(t.pts[t.pts.length - 1], st);
  return addPt(atSt ? t : addPt(t, st, "bike"), home, t.legs[k].m);
}
/* which day of the trip an hour falls on: 0 = the first. A long stretch can end days after it started */
export function dayNo(t, ms) { return Math.round((at(dayStr(new Date(ms)), "12:00") - at(t.date, "12:00")) / 864e5); }
/* the name of a place found later (a point of the map gets its town after the tap): nothing else changes */
export function namePt(t, i, name) { return { ...t, pts: t.pts.map((q, k) => (k === i ? { ...q, name } : q)) }; }
/* a point tapped on the map goes in the stretch that runs nearest to it. line(i) = [[lat, lon], ...] of a stretch we know, or null
   = the straight line between its two ends */
export function legNear(t, p, line = () => null) {
  const kx = Math.cos(p.lat * Math.PI / 180), xy = (q) => [(q[1] - p.lon) * kx, q[0] - p.lat];
  let best = 0, bd = Infinity;
  t.legs.forEach((_, i) => {
    const l = line(i), tk = l && l.length > 1 ? l : [t.pts[i], t.pts[i + 1]].map((q) => [q.lat, q.lon]);
    for (let k = 1, a = xy(tk[0]); k < tk.length; k++) {
      const b = xy(tk[k]), dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, u = L ? Math.max(0, Math.min(1, -(a[0] * dx + a[1] * dy) / L)) : 0, d = Math.hypot(a[0] + u * dx, a[1] + u * dy);
      if (d < bd - 1e-9) { bd = d; best = i; } a = b;
    }
  });
  return best;
}
const bare = ({ lat, lon, name, st }) => ({ lat, lon, name, ...(st ? { st } : {}) });
export const near = (a, b) => Math.abs(a.lat - b.lat) < 0.004 && Math.abs(a.lon - b.lon) < 0.006;

/* the link: #/cicloviaggio?d=2027-01-02&h=0800&p=lat,lon,name;...&m=tb (after the name: n = a night there, s = a station) */
export function encodeTrip(t) {
  const p = t.pts.map((q) => (+q.lat).toFixed(5) + "," + (+q.lon).toFixed(5) + "," + encodeURIComponent(q.name || "") + (q.night || q.st ? "," + (q.night ? "n" : "") + (q.st ? "s" : "") : "")).join(";");
  const o = t.legs.map((l, i) => (l.m === "own" && l.dep && l.arr ? i + "." + l.dep.replace(":", "") + "." + l.arr.replace(":", "") + "." + encodeURIComponent(l.what || "") : "")).filter(Boolean).join(";");
  const g = t.legs.map((l, i) => (l.m === "own" && l.est && !(l.dep && l.arr) ? i + "." + l.est + "." + encodeURIComponent(l.what || "") : "")).filter(Boolean).join(";");
  const k = t.legs.map((l, i) => (isTransit(l.m) && l.pick ? i + "." + Math.round(Date.parse(l.pick) / 60000).toString(36) : "")).filter(Boolean).join(";");
  return `#/cicloviaggio?d=${t.date}&h=${t.start.replace(":", "")}&p=${p}&m=${t.legs.map((l) => CODE[l.m]).join("")}${o ? "&o=" + o : ""}${g ? "&e=" + g : ""}${k ? "&k=" + k : ""}`;
}
export function decodeTrip(hash) {
  const m = /^#\/(?:ciclo)?viaggio\?(.+)$/.exec(String(hash || "")); if (!m) return null;
  const q = {}; for (const kv of m[1].split("&")) { const i = kv.indexOf("="); if (i > 0) q[kv.slice(0, i)] = kv.slice(i + 1); }
  const hh = /^([01]\d|2[0-3])([0-5]\d)$/, un = (s) => { try { return decodeURIComponent(s || ""); } catch { return ""; } };
  const pts = String(q.p || "").split(";").slice(0, MAX_PTS).map((x) => {
    const [a, b, n, f = ""] = x.split(","), lat = parseFloat(a), lon = parseFloat(b);
    return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon, name: un(n).slice(0, 80), ...(f.includes("n") ? { night: true } : {}), ...(f.includes("s") ? { st: true } : {}) } : null;
  });
  if (pts.length < 2 || pts.some((p) => !p)) return null;
  const legs = pts.slice(1).map((_, i) => ({ m: MODE[(q.m || "")[i]] || "bike" }));
  for (const x of String(q.o || "").split(";")) {
    const [i, d, a, w] = x.split("."), l = legs[+i], D = hh.exec(d || ""), A = hh.exec(a || "");
    if (l && l.m === "own" && D && A) Object.assign(l, { dep: D[1] + ":" + D[2], arr: A[1] + ":" + A[2], what: un(w).slice(0, 40) });
  }
  for (const x of String(q.e || "").split(";")) {
    const [i, n, w] = x.split("."), l = legs[+i];
    if (l && l.m === "own" && !l.dep && +n > 0 && +n < 600) Object.assign(l, { est: Math.round(+n), what: un(w).slice(0, 40) });
  }
  for (const x of String(q.k || "").split(";")) {
    const [i, k] = x.split("."), l = legs[+i], ms = parseInt(k, 36) * 60000;
    if (l && isTransit(l.m) && ms > 1.5e12 && ms < 4e12) l.pick = new Date(ms).toISOString();
  }
  const h = hh.exec(q.h || "");
  return { date: /^\d{4}-\d{2}-\d{2}$/.test(q.d || "") && !Number.isNaN(at(q.d, "12:00")) ? q.d : null, start: h ? h[1] + ":" + h[2] : "08:00", pts, legs };
}

/* journeys of a stretch a bike can take. A bus nobody has a rule for says "ask first": shown only when nothing better goes */
export function goodIts(its, rules) {
  const v = (its || []).filter((it) => known(it, rules)).map((it) => ({ it, v: itinView(it, rules) })), ok = v.filter((x) => x.v.bike !== "no");
  return (ok.length ? ok : v.filter((x) => x.v.askBus)).map((x) => x.it).sort((a, b) => worth(a, rules) - worth(b, rules) || Date.parse(b.dep) - Date.parse(a.dep));
}
/* an operator whose trains are in no open timetable (rules.gaps: Trenitalia Tper, 31/12/2026: Ravenna had no train at all).
   For a stretch that touches its area -> { gap, side, hub, est }: side "in" = both ends inside, "from" / "to" = one end, and
   then the hub where the trains we know start. est = minutes on the train, from the distance; EST_WAIT = waiting for it */
export const EST_WAIT = 30;
const estMin = (p, q) => Math.max(10, Math.round(havKm(p.lat, p.lon, q.lat, q.lon) * 1.15 / 75 * 60 / 5) * 5);
export function gapOn(rules, a, b) {
  for (const gap of (rules && rules.gaps) || []) {
    const inside = (p) => gap.boxes.some((x) => p.lat >= x[0] && p.lon >= x[1] && p.lat <= x[2] && p.lon <= x[3]), A = inside(a), B = inside(b);
    if (A && B) return { gap, side: "in", hub: null, est: estMin(a, b) };
    if (!A && !B) continue;
    const end = A ? a : b, hub = gap.hubs.map(([name, lat, lon]) => ({ name, lat, lon, st: true })).find((h) => havKm(h.lat, h.lon, end.lat, end.lon) > 5);
    if (hub) return { gap, side: A ? "from" : "to", hub, est: estMin(end, hub) };
  }
  return null;
}
/* the same journey with the operator's regional train in front instead of a train where the bike must be booked (Rick 31/12/2026,
   Reggio Emilia -> Bolzano: Intercity to Bologna, then the RV everybody can take). top = the best journey, far = the options from
   the hub -> where the first one without a booking goes in the list: 0 = before the best (NO_BOOK_MIN later at most), 1 = after it,
   -1 = none, or none sooner than a best that needs no booking either */
export const NO_BOOK_MIN = 90;
export function noBooking(top, far, rules) {
  const free = (it) => itinView(it, rules).bike !== "reserve";
  for (const o of far || []) {
    const it = o.its.find(free); if (!it) continue;
    const eta = o.eta + Date.parse(it.arr) - Date.parse(o.its[0].arr), book = top && !free(top.its[0]), opt = { ...o, its: [it, ...o.its.filter((x) => x !== it)], eta };
    if (!top || eta < top.eta - 15 * 60000 || (book && eta <= top.eta + NO_BOOK_MIN * 60000)) return { i: 0, opt };
    return book && eta <= top.eta + 4 * 3600000 ? { i: 1, opt } : null;
  }
  return null;
}
/* the operator's other way out of its area, when there is one (Reggio Emilia -> Merano: Modena - Mantova - Verona, regional trains
   only, Rick 31/12/2026). min = minutes from `start` to the hub; to `start` a guess and ten minutes to change */
export function gapVia(rules, a, b) {
  const inside = (p, x) => p.lat >= x[0] && p.lon >= x[1] && p.lat <= x[2] && p.lon <= x[3];
  for (const gap of (rules && rules.gaps) || []) for (const v of gap.via || []) {
    if (!inside(a, v.from) || !inside(b, v.to)) continue;
    const s = { lat: v.start[1], lon: v.start[2] }, [name, lat, lon] = v.hub;
    return { gap: { ...gap, what: v.what }, side: "from", hub: { name, lat, lon, st: true }, est: v.min + (havKm(a.lat, a.lon, s.lat, s.lon) > 5 ? estMin(a, s) + 10 : 0) };
  }
  return null;
}
/* that stretch with the operator's train in it; the rest keeps its way */
export function viaGap(t, i, x) {
  const own = { m: "own", what: x.gap.what, est: x.est }, m = isTransit(t.legs[i].m) ? t.legs[i].m : "train";
  if (x.side === "in") return { ...t, legs: t.legs.map((l, k) => (k === i ? own : l)) };
  const n = insertPt(t, i, x.hub, [m, m]), k = x.side === "from" ? i : i + 1;
  return { ...n, legs: n.legs.map((l, j) => (j === k ? own : l)) };
}
/* the clock along the trip. got(i, ready) = what is known of a stretch that starts at `ready`: { min, km, gain } ridden, { its }
   for journeys, { err: true } when there is none, null while it is being asked.
   -> one entry per stretch: { ready, dep, arr, day, state } ("ok"; "wait" = this one or something before it is not known yet;
   "none" = no road or no journey; "late" = the hour the rider wrote is before they get there; "est" = an hour we guessed; "edit" = own stretch without hours).
   To a platform the rider comes BUFFER_MIN early, except from where the day starts */
export function clock(t, got) {
  const out = []; let now = at(t.date, t.start), known = true, fresh = true;
  const dayOf = (ms) => dayNo(t, ms);
  t.legs.forEach((l, i) => {
    if (i && t.pts[i].night && known) {     // the next morning; after midnight it is already "the next day"
      const d = new Date(now); now = at(dayStr(d), t.start, d.getHours() < 5 ? 0 : 1); fresh = true;
    }
    const ready = known ? now + (isTransit(l.m) && !fresh ? BUFFER_MIN * 60000 : 0) : null;
    const e = { ready, dep: null, arr: null, day: known ? dayOf(now) : null, state: "wait" };
    out.push(e);
    if (!known) return;
    const g = l.m === "own" ? null : got(i, ready);
    if (g && g.err) e.state = "none";
    else if (l.m === "bike") { if (g && g.min != null) Object.assign(e, { state: "ok", dep: now, arr: now + g.min * 60000, km: g.km || 0, gain: g.gain || 0, min: g.min }); }
    else if (l.m === "own") {
      if ((!l.dep || !l.arr) && l.est) Object.assign(e, { state: "est", dep: now + (fresh ? 0 : BUFFER_MIN * 60000), arr: now + (EST_WAIT + l.est) * 60000 });
      else if (!l.dep || !l.arr) e.state = "edit";
      else { const d = dayStr(new Date(now)), a = at(d, l.dep), b = at(d, l.arr); Object.assign(e, { state: a < now - 60000 ? "late" : "ok", dep: a, arr: b < a ? at(d, l.arr, 1) : b }); }
    } else if (g && g.its) {
      const can = g.its.filter((it) => Date.parse(it.dep) >= ready - 60000), it = can.find((x) => same(x.dep, l.pick)) || can[0];
      if (it) Object.assign(e, { state: "ok", dep: Date.parse(it.dep), arr: Date.parse(it.arr), it, can }); else e.state = "none";
      if (it) e.day = dayOf(e.dep);          // the last train was gone: the first one of the next day
    }
    fresh = false;
    if (e.arr != null) now = e.arr; else known = false;
  });
  return { legs: out, end: known ? now : null };
}
const same = (a, b) => !!b && Math.abs(Date.parse(a) - Date.parse(b)) < 60000;
/* what each day asks: km and metres pedalled, hours in the saddle (the way to a station too), and from when to when */
export function dayTotals(t, ck) {
  const out = [];
  ck.legs.forEach((e, i) => {
    if (e.dep == null) return;
    const d = out[e.day] = out[e.day] || { day: e.day, km: 0, up: 0, ride: 0, from: e.dep, to: e.arr };
    d.from = Math.min(d.from, e.dep); d.to = Math.max(d.to, e.arr);
    if (t.legs[i].m === "bike") { d.km += e.km; d.up += e.gain; d.ride += e.min; }
    else if (e.it) d.ride += selfMin(e.it);
  });
  return out.filter(Boolean);
}
/* how many days the trip takes, the arrival of the last stretch included */
export function tripDays(t, ck) { return 1 + Math.max(0, ...(ck ? ck.legs : []).map((e) => (e.arr != null ? dayNo(t, e.arr) : 0))); }
const selfMin = (it) => (it.legs || []).filter((l) => l.cat === "self" && /^(BIKE|bicycle)$/i.test(l.mode || "")).reduce((a, l) => a + (Date.parse(l.arr) - Date.parse(l.dep)) / 60000, 0);
/* the lines on the map: k = "b" ridden, "t" carried. tracks(i) = [[lat, lon], ...] of a ridden stretch */
export function tripFeatures(t, ck, tracks) {
  const f = (k, pts) => ({ type: "Feature", properties: { k }, geometry: { type: "LineString", coordinates: pts.map((q) => [q[1], q[0]]) } }), out = [];
  t.legs.forEach((l, i) => {
    const e = ck.legs[i], tk = l.m === "bike" ? tracks(i) : null;
    if (tk && tk.length > 1) out.push(f("b", tk));
    else if (e && e.it) for (const x of e.it.legs || []) { if ((x.geom || []).length > 1) out.push(f(x.cat === "self" ? "b" : "t", x.geom)); }
    else if (l.m === "own") out.push(f("t", [[t.pts[i].lat, t.pts[i].lon], [t.pts[i + 1].lat, t.pts[i + 1].lon]]));
  });
  return out;
}
/* from station a to station b on stretch i: ride to a, the train, ride on from b; an end that is already the station stays */
export function viaStations(t, i, a, b, m = "train", close = near) {
  const A = { ...bare(a), st: true }, B = { ...bare(b), st: true }, p = t.pts[i], q = t.pts[i + 1], sa = close(p, a), sb = close(q, b);
  return { ...t, pts: [...t.pts.slice(0, i + 1), ...(sa ? [] : [A]), ...(sb ? [] : [B]), ...t.pts.slice(i + 1)],
    legs: [...t.legs.slice(0, i), ...(sa ? [] : [{ m: "bike" }]), { m }, ...(sb ? [] : [{ m: "bike" }]), ...t.legs.slice(i + 1)] };
}
/* where the rider can get off earlier: the stops of the last ride before its end */
export function getOff(it) {
  const rs = rides(it), l = rs[rs.length - 1]; if (!l || !l.stops) return [];
  return l.stops.filter((s) => !near(s, l.to) && !near(s, l.from));
}
/* beyond the timetables: the same weekday inside them (the last one), and the journeys carried back to the day asked */
export function likeDay(iso, until) {
  const d = new Date(iso), end = at(until, "00:00"); let n = 0;
  while (+new Date(d.getFullYear(), d.getMonth(), d.getDate() - n) >= end) n += 7;
  const x = new Date(d); x.setDate(x.getDate() - n);
  return { iso: x.toISOString(), days: n };
}
export function shiftIts(its, days) {
  const f = (iso) => { if (!iso) return iso; const d = new Date(iso); d.setDate(d.getDate() + days); return d.toISOString(); };
  return (its || []).map((it) => ({ ...it, dep: f(it.dep), arr: f(it.arr), legs: (it.legs || []).map((l) => ({ ...l, dep: f(l.dep), arr: f(l.arr), ...(l.stops ? { stops: l.stops.map((s) => ({ ...s, arr: f(s.arr) })) } : {}) })) }));
}
/* lines with a bike rack that are in no timetable, when they start by one end of the stretch (~4 km) and go towards the
   other (a stop within ~25 km of it, closer than the first): -> [{ line, a, b }], the stops to get on and off */
export function lineBetween(rules, a, b) {
  const best = (m, p) => (m.stops || []).map(([name, lat, lon]) => ({ name, lat, lon, d: Math.hypot(lat - p.lat, (lon - p.lon) * 0.7) })).sort((x, y) => x.d - y.d)[0];
  const at4 = (p) => p.d < 0.04, out = [];
  for (const line of (rules && rules.missing) || []) {
    const x = best(line, a), y = best(line, b);
    if (x && y && x.name !== y.name && ((at4(x) && y.d < 0.25) || (at4(y) && x.d < 0.25))) out.push({ line, a: x, b: y });
  }
  return out;
}
/* the stretch with that line in it: an own ride whose hours the rider writes; ends in the same town are not moved */
export function viaLine(t, i, x) {
  const close = (p, q) => Math.abs(p.lat - q.lat) < 0.03 && Math.abs(p.lon - q.lon) < 0.04;
  const n = viaStations(t, i, x.a, x.b, "own", close), what = x.line.name.replace(/ \(.*/, "");
  return { ...n, pts: n.pts.map((p) => (p.st && !t.pts.includes(p) ? { ...p, st: undefined } : p)), legs: n.legs.map((l) => (l.m === "own" && !l.what && !l.dep ? { ...l, what } : l)) };
}

/* ---------------------------------------------------------------- the trips in the profile (Rick 31/12/2026)
   users/{uid}/trips/{id} = { name, hash, date, days, km, up, moves, savedAt }. The link holds the whole trip, so saving it is
   saving the trip, and opening it again is editing it; the rest is what the list in the profile says. */
export function farthest(t) { const a = t.pts[0], d = (p) => havKm(a.lat, a.lon, p.lat, p.lon); return t.pts.reduce((m, p) => (d(p) > d(m) ? p : m), a); }
const ptName = (p) => p.name || (+p.lat).toFixed(3) + ", " + (+p.lon).toFixed(3);
export function tripTitle(t) { return (ptName(t.pts[0]) + " → " + ptName(farthest(t))).slice(0, 80); }
export function tripDoc(t, ck, name, now = Date.now()) {
  const days = ck ? dayTotals(t, ck) : [], sum = (k) => days.reduce((a, d) => a + (d[k] || 0), 0);
  const moves = t.legs.reduce((a, l, i) => a + (l.m === "own" ? 1 : isTransit(l.m) ? (ck && ck.legs[i] && ck.legs[i].it ? rides(ck.legs[i].it).length : 1) : 0), 0);
  return { name: String(name || "").trim().slice(0, 80) || tripTitle(t), hash: encodeTrip(t), date: t.date, days: tripDays(t, ck), km: Math.round(sum("km") * 10) / 10, up: Math.round(sum("up")), moves, savedAt: now };
}
/* a saved trip to go on with. Its day is gone: the first good day, and the trains are chosen again (moved: said to the rider) */
export function reopenTrip(doc, now = new Date()) {
  const t = decodeTrip(doc && doc.hash); if (!t) return null;
  if (t.date && at(t.date, "23:59") >= +now) return { t, moved: false };
  return { t: { ...t, date: firstDate(now, t.start), legs: t.legs.map((l) => ({ ...l, pick: undefined })) }, moved: true };
}
