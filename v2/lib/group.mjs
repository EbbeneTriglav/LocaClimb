/*
 * group.mjs - "Segui il Gruppetto" (Rick 30/12/2026): the friends of one ride on one map, and at what time each of them gets
 * to the next summit. The gruppetto is the group of riders who climb together at their own pace and get to the top anyway.
 * Pure helpers, tested in test/v2-group.test.mjs; encryption is live.mjs, the server is cf/group.js, the screen is app.mjs.
 */
import { havKm } from "./climb.mjs?v=130";
import { cumKm, asSide, etaMinutes } from "./route.mjs?v=130";
import { follow, pace, spokenDist } from "./nav.mjs?v=130";

export const MAX_RIDERS = 10, HOURS = [6, 12], EARLY = 36e5, TICK_MS = 15000, OLD_MS = 150000, OFF_M = 300, THERE_KM = 0.15;
/* ten colours that read on the dark and on the light map, with dark letters on them */
export const COLORS = ["#C8F560", "#F28C38", "#4FC3F7", "#F48FB1", "#FFD54F", "#80E0A7", "#B39DFF", "#FF8A80", "#7FE3E0", "#D7CCC8"];

export function groupHash(id, key) { return "#/gruppo/" + id + "." + key; }
export function parseGroupHash(h) { const m = /^#\/gruppo\/([\w-]{22})\.([\w-]{22})$/.exec(String(h || "")); return m ? { id: m[1], key: m[2] } : null; }

/* the route in few characters: differences of [lat, lon, metres], five bits at a time (Google's polyline, three numbers) */
const bits = (v) => { let u = v < 0 ? -2 * v - 1 : 2 * v, s = ""; while (u >= 32) { s += String.fromCharCode((32 | (u & 31)) + 63); u = Math.floor(u / 32); } return s + String.fromCharCode(u + 63); };
export function packTrack(track, max = 2500) {
  const n = Math.min(track.length, max), k = (track.length - 1) / Math.max(1, n - 1), pts = Array.from({ length: n }, (_, i) => track[Math.round(i * k)]);
  let a = 0, b = 0, c = 0, s = "";
  for (const q of pts) { const x = Math.round(q[0] * 1e5), y = Math.round(q[1] * 1e5), z = q[2] == null ? c : Math.round(q[2]); s += bits(x - a) + bits(y - b) + bits(z - c); a = x; b = y; c = z; }
  return s;
}
export function unpackTrack(s) {
  const out = [], v = [0, 0, 0]; let i = 0;
  while (i < s.length) {
    for (let k = 0; k < 3; k++) { let u = 0, m = 1, ch; do { ch = s.charCodeAt(i++) - 63; if (!(ch >= 0)) return out; u += (ch & 31) * m; m *= 32; } while (ch >= 32); v[k] += u % 2 ? -(u + 1) / 2 : u / 2; }
    out.push([v[0] / 1e5, v[1] / 1e5, v[2]]);
  }
  return out;
}

/* where the group waits: the hardest climbs of the ride (at most five, in riding order) and the finish.
   on = [{ c: climb, km }] as route.mjs climbsOnRoute gives them; a climb passed twice or right after another counts once */
export function meetPoints(on, km, max = 5) {
  const far = []; for (const x of [...(on || [])].sort((a, b) => (b.c.difficulty || 0) - (a.c.difficulty || 0) || (b.c.elevation || 0) - (a.c.elevation || 0))) {
    if (far.length < max && x.km > 1 && x.km < km - 1 && !far.some((y) => Math.abs(y.km - x.km) < 2)) far.push(x);
  }
  const last = (on || []).find((x) => x.km >= km - 1);
  return [...far.sort((a, b) => a.km - b.km).map((x) => ({ n: x.c.name, km: +x.km.toFixed(2) })), { n: last ? last.c.name : "", km: +km.toFixed(2), end: 1 }];
}
/* the turns of a route drawn in the Giro (BRouter voicehints: [index, command, exit, metres, angle]) on the shorter track, so
   the Radio of a friend says them too; a GPX file has none. All or nothing: the server takes 61 KB */
function packHints(hints, len, max = 2500) {
  const k = (Math.min(len, max) - 1) / Math.max(1, len - 1);
  return (hints || []).slice(0, 600).filter((h) => Array.isArray(h) && h[0] >= 0 && h[0] < len).map((h) => [Math.round(h[0] * k), h[1] | 0, h[2] | 0, 0, Math.round(h[4] || 0)]);
}
/* what the link carries: a name, the route (or none), the meeting points */
export function groupMeta({ name, track, on, foot = false, hints = [] }) {
  const m = { v: 1, n: String(name || "").trim().slice(0, 40), f: foot ? 1 : 0 };
  if (track && track.length > 1) { m.t = packTrack(track); const h = packHints(hints, track.length); if (h.length && m.t.length + JSON.stringify(h).length < 42000) m.h = h; const t = unpackTrack(m.t), c = cumKm(t); m.p = meetPoints(on, c[c.length - 1]); }
  return m;
}
/* ready for the map and for the clock; null when it is not one of ours. minutes: (side) -> cumulative minutes, the rider's own */
export function readMeta(o, minutes = etaMinutes) {
  if (!o || o.v !== 1 || typeof o.n !== "string") return null;
  const track = typeof o.t === "string" ? unpackTrack(o.t) : [], ok = track.length > 1 && track.every((q) => Math.abs(q[0]) <= 90 && Math.abs(q[1]) <= 180);
  if (!ok) return { name: o.n.slice(0, 40), foot: !!o.f, track: null, meet: [] };
  const cum = cumKm(track), side = asSide(track), km = cum[cum.length - 1];
  return { name: o.n.slice(0, 40), foot: !!o.f, track, hints: (Array.isArray(o.h) ? o.h : []).slice(0, 600).filter((h) => Array.isArray(h) && h.length === 5 && h.every(Number.isFinite) && h[0] >= 0 && h[0] < track.length), cum, km, side, min: side ? minutes(side) : null, meet: (Array.isArray(o.p) ? o.p : []).slice(0, 6).filter((p) => p && p.km >= 0 && p.km <= km + 0.1).map((p) => ({ n: String(p.n || "").slice(0, 60), km: +p.km, end: !!p.end })) };
}

/* minutes of the ride model at a km */
export function modelAt(min, total, km) {
  if (!min || min.length < 2 || !(total > 0)) return km / 20 * 60;
  const x = Math.max(0, Math.min(1, km / total)) * (min.length - 1), i = Math.min(min.length - 2, Math.floor(x));
  return min[i] + (min[i + 1] - min[i]) * (x - i);
}
/* my place on the route and my minutes to every meeting point, by my own legs: the model at my W/kg, corrected by how I am
   really going today (nav.mjs pace). Sent with the position, so nobody has to know the W/kg of the others.
   st = {} kept by the caller. -> { k: km, e: [minutes, -1 = already passed] }, or { k: -1 } off the route, with w: 1 if I have never been on it: on my way
   to the start, not lost */
export function progress(st, meta, p, now) {
  if (!meta || !meta.track) return {};
  const f = follow(st.f || (st.f = {}), meta.track, meta.cum, p, now);
  if (!f || f.off > OFF_M) return st.on ? { k: -1 } : { k: -1, w: 1 };
  st.on = 1;
  const here = modelAt(meta.min, meta.km, f.along), r = pace(st.p || (st.p = {}), modelAt(meta.min, meta.km, meta.km) - here, (p.speed || 0) > 0.8, now);
  return { k: +f.along.toFixed(2), e: meta.meet.map((m) => (m.km <= f.along + THERE_KM ? -1 : Math.max(0, Math.round((modelAt(meta.min, meta.km, m.km) - here) * r)))) };
}

/* the next place to wait for each other: the first one somebody still has to reach (the riders heard from lately; if all are
   silent, all of them). Off the route or without news he does not hold the others back */
export function nextMeet(fixes, meet, now) {
  const on = fixes.filter((f) => f.k >= 0), live = on.filter((f) => now - f.t <= OLD_MS), who = live.length ? live : on;
  const i = meet.findIndex((m, j) => who.some((f) => !f.e || f.e[j] !== -1));
  return !meet.length ? -1 : !who.length ? 0 : i < 0 ? meet.length - 1 : i;
}
/* one line per rider for the card. fixes: [{ m, no, la, lo, t, n, k, e }]
   -> [{ m, no, n, state: there | on | off | free, old, km, at (ms), gap (minutes from mine) }], who arrives first on top */
export function groupRows(fixes, meta, i, now, mine = "", here = null) {
  const p = meta && meta.meet[i];
  const rows = fixes.map((f) => {
    const r = { m: f.m, no: f.no, n: f.n, t: f.t, me: f.m === mine, old: now - f.t > OLD_MS, state: "free", km: null, at: null, gap: null };
    if (!p) { if (here && !r.me) r.km = havKm(here.lat, here.lon, f.la, f.lo); return r; }
    if (!(f.k >= 0)) { r.state = f.w ? "start" : "off"; return r; }
    const e = f.e && Number.isFinite(f.e[i]) ? f.e[i] : null;
    if (e === -1 || f.k >= p.km - THERE_KM) { r.state = "there"; return r; }
    r.state = "on"; r.km = Math.max(0, p.km - f.k); if (e != null) r.at = f.t + e * 60000;
    return r;
  });
  const my = rows.find((r) => r.me);
  if (my && my.at) for (const r of rows) if (!r.me && r.at) r.gap = Math.round((r.at - my.at) / 60000);
  const rank = { there: 0, on: 1, free: 2, start: 3, off: 4 };
  return rows.sort((a, b) => rank[a.state] - rank[b.state] || (a.at || Infinity) - (b.at || Infinity) || (a.km ?? 1e9) - (b.km ?? 1e9) || a.no - b.no);
}
/* where a friend is seen from me, for the strip over the map (Rick 31/12/2026): one state and at most one distance.
   f, my: fixes ({ la, lo, t, k, w }), my may be null -> { k: old | off | start | with | ahead | behind | far | free, km } */
export function mateSpot(f, my, now) {
  if (now - f.t > OLD_MS) return { k: "old", km: null };
  if (f.k === -1) return { k: f.w ? "start" : "off", km: null };
  if (!my) return { k: "free", km: null };
  const crow = havKm(my.la, my.lo, f.la, f.lo);
  if (crow <= 0.1) return { k: "with", km: null };
  if (!(f.k >= 0) || !(my.k >= 0)) return { k: "far", km: crow };
  const d = f.k - my.k;
  return Math.abs(d) <= 0.1 ? { k: "with", km: null } : { k: d > 0 ? "ahead" : "behind", km: Math.abs(d) };
}
/* names that would sit on each other on the map (friends riding together, or the whole ride in view): each one is moved
   up or down until it is free. boxes: [{ x, y, w, h }] around their points, taken: places nobody may cover (my arrow).
   -> the shift in px of each box, in the same order; a name that is free does not move */
export function spread(boxes, taken = [], gap = 3) {
  const put = taken.slice(), out = boxes.map(() => 0);
  const hits = (b) => put.find((q) => Math.abs(q.x - b.x) * 2 < q.w + b.w && Math.abs(q.y - b.y) * 2 < q.h + b.h + gap);
  boxes.map((b, i) => [b, i]).sort((a, b) => a[0].y - b[0].y || a[1] - b[1]).forEach(([b, i]) => {
    const step = b.h + gap; let dy = 0;
    for (let n = 1; n < 40 && hits({ ...b, y: b.y + dy }); n++) dy = (n % 2 ? 1 : -1) * Math.ceil(n / 2) * step;
    out[i] = dy; put.push({ ...b, y: b.y + dy });
  });
  return out;
}
/* ------------------------------------------------------------------ Radio Gruppetto (Rick 30/12/2026)
   With the phone in the pocket nobody looks at the map. This radio says where the friends are: first of all who has stopped,
   who is off the route, of whom there is no news; then who is at the top, and when I get there who is missing and for how
   long; every few minutes (every) where everybody is. The turns are a tick of the navigator. Nothing about who is faster.
   Lines keep a distance from each other (GAP by weight), never near a turn (quiet), and nothing at the start about what
   already happened. A line kept back is not lost: the state is compared again at the next fix.
   st = {} kept by the caller. o = { list, meta, mine, me: my own fresh { k, e, la, lo, t }, now, heard: when the server last
   answered, every: ms, quiet } -> { k: me | off | still | mute | nosig | back | moves | all | top | where, ... } or null;
   the words are groupWords */
export const WHERE_CHOICES = ["5", "10", "20", "off"];
const STILL_MS = 180000, LOST_MS = 45000, MUTE_MS = 600000, NOSIG_MS = 180000, AWAY_KM = 0.3, GAP = [0, 15000, 45000, 45000, 45000, 120000];
/* where he is, seen from me: along the route when both are on it, else as the crow flies. min: the gap in minutes, as the team
   radio says it: how long who is behind takes, at his own pace, to get where the one ahead is now */
function seen(f, my, meta) {
  if (!my) return null;
  if (!(f.k >= 0) || !(my.k >= 0)) return { far: havKm(my.la, my.lo, f.la, f.lo), off: f.k === -1 && !f.w };
  const d = f.k - my.k, z = d > 0 ? my : f, i = meta.meet.findIndex((m, j) => z.e && z.e[j] > 0 && m.km - z.k >= Math.abs(d));
  return { d, min: i < 0 ? null : Math.round(z.e[i] * Math.abs(d) / (meta.meet[i].km - z.k)) };
}
export function groupCue(st, { list, meta, mine, me = null, now, heard = now, every = 600000, quiet = false }) {
  if (!meta || !meta.track || !meta.meet.length) return null;
  const fx = list.map((f) => (f.m === mine && me ? { ...f, ...me } : f)), my = fx.find((f) => f.m === mine);
  const first = !st.top, top = st.top || (st.top = {}), was = st.was || (st.was = {}), n = meta.meet.length, ev = [];
  const done = (f, j) => f.k >= 0 && ((f.e && f.e[j] === -1) || f.k >= meta.meet[j].km - THERE_KM);
  const i = nextMeet(fx, meta.meet, now), mates = fx.filter((f) => f.m !== mine);
  const say = () => {
    const x = ev.sort((a, b) => a.p - b.p)[0];
    if (!x || quiet || now - st.said < GAP[x.p]) return null;
    x.ok(); st.said = now; return { ...x.c, now };
  };
  if (first) { st.said = -Infinity; st.where = Number.isFinite(every) ? now - every + 60000 : now; }       // the first round of positions after a minute: it works
  if (now - heard > NOSIG_MS) {                                             // it is my phone that has no signal: the others are not lost
    if (!st.nosig) ev.push({ p: 1, c: { k: "nosig" }, ok: () => { st.nosig = true; } });
    return say();
  }
  st.nosig = false;
  for (const f of mates) {
    if (f.w) { delete was[f.m]; continue; }                                 // still on the way to the start: neither lost nor stopped
    const r = was[f.m], off = f.k === -1, one = { n: f.n, see: seen(f, my, meta) };
    if (!r) { was[f.m] = { la: f.la, lo: f.lo, t: f.t, off, offT: f.t, told: first && off ? "off" : "", mute: first && now - f.t > MUTE_MS }; continue; }
    if (now - f.t > OLD_MS) { if (now - f.t > MUTE_MS && !r.mute) ev.push({ p: 1, c: { k: "mute", ...one, min: Math.round((now - f.t) / 60000) }, ok: () => { r.mute = true; } }); continue; }
    r.mute = false;
    const moved = havKm(r.la, r.lo, f.la, f.lo) > 0.06, away = !my || havKm(my.la, my.lo, f.la, f.lo) > AWAY_KM;
    const waits = !off && meta.meet.some((m) => Math.abs(m.km - f.k) < 0.4);
    if (off !== r.off) { r.off = off; r.offT = f.t; }
    if (moved) { r.la = f.la; r.lo = f.lo; r.t = f.t; }
    // told once for each stop and each time off the route, and only of who is not here with me or waiting at a meeting point
    if (off && r.told !== "off" && f.t - r.offT >= LOST_MS && away) ev.push({ p: 1, c: { k: "off", ...one }, ok: () => { r.told = "off"; } });
    else if (!off && r.told === "off") ev.push({ p: 2, c: { k: "back", ...one }, ok: () => { r.told = ""; } });
    else if (!r.told && !moved && away && !waits && f.t - r.t >= STILL_MS) ev.push({ p: 1, c: { k: "still", ...one, min: Math.round((f.t - r.t) / 60000) }, ok: () => { r.told = "still"; } });
    else if (r.told === "still" && moved) { r.told = ""; r.go = true; }
    if (r.go) ev.push({ p: 2, c: { k: "moves", ...one }, ok: () => { r.go = false; } });
  }
  // every meeting point: who rides ahead may be at the second top while the last one is still on the first climb
  for (let j = 0; j < n; j++) {
    const t = top[j] || (top[j] = { by: {}, all: false, me: false }), pt = { name: meta.meet[j].n, end: j === n - 1, tops: n > 2 };
    const up = fx.filter((f) => done(f, j)), miss = fx.filter((f) => !done(f, j)), mute = miss.filter((f) => now - f.t > OLD_MS || !(f.k >= 0));
    const wait = miss.filter((f) => !mute.includes(f)).map((f) => ({ n: f.n, at: f.e && f.e[j] >= 0 ? f.t + f.e[j] * 60000 : null })).sort((a, b) => (a.at || 9e15) - (b.at || 9e15));
    if (first) { for (const f of up) t.by[f.m] = 1; t.me = !!my && done(my, j); t.all = !miss.length; continue; }
    if (fx.length < 2) { t.me = t.me || done(my || fx[0], j); continue; }
    const fresh = up.filter((f) => f.m !== mine && !t.by[f.m]), all = () => { for (const f of up) t.by[f.m] = 1; };
    if (my && done(my, j) && !t.me && my.k > meta.meet[j].km + 1) t.me = true;      // passed a while ago (voice off, no signal): old news
    if (my && done(my, j) && !t.me) ev.push({ p: 0, c: miss.length ? { k: "me", ...pt, wait, mute: mute.map((f) => f.n) } : { k: "all", ...pt }, ok: () => { t.me = true; t.all = !miss.length; all(); st.where = now; } });
    else if (!miss.length && !t.all) ev.push({ p: 3, c: { k: "all", ...pt }, ok: () => { t.all = true; all(); } });
    else if (fresh.length && miss.length) ev.push({ p: 4, c: { k: "top", ...pt, n: fresh.map((f) => f.n) }, ok: all });
  }
  if (first) return null;
  if (my && Number.isFinite(every) && now - st.where >= every) {
    const l = mates.filter((f) => now - f.t <= OLD_MS).map((f) => ({ n: f.n, see: seen(f, my, meta) })), km = (x) => x.see.far ?? x.see.d;
    const near = l.length > 0 && l.every((x) => Math.abs(km(x)) <= AWAY_KM);
    if (!near) st.near = false;
    if (l.length && !(near && st.near)) ev.push({ p: 5, c: { k: "where", near, l: l.sort((a, b) => km(b) - km(a)) }, ok: () => { st.where = now; st.near = near; } });
  }
  return say();
}
const SAY = {
  it: { and: " e ", at: (e) => (e ? "all'arrivo" : "in cima"), top: (n, m, p) => `${n} ${m ? "sono" : "è"} ${p}`, many: (n) => `In ${n}`, all: (p) => `Tutti ${p}`, me: (p) => `Sei ${p}.`, one: (n) => `Manca ${n}`, more: (n) => `Mancano in ${n}`, last: "l'ultimo", in: (m) => (m < 2 ? "tra un minuto" : `tra ${m} minuti`),
    ahead: (d) => `${d} davanti`, behind: (d) => `${d} dietro`, here: "con te", far: (d) => `a ${d} da te`, min: (m) => (m < 2 ? "un minuto" : `${m} minuti`), lost: "fuori traccia", rest: "Gli altri in mezzo", near: "Siete tutti insieme",
    still: (n, m) => `${n} non si muove da ${m} minuti`, off: (n) => `${n} è fuori traccia`, mute: (n, m) => `Nessuna notizia da ${n}` + (m ? ` da ${m} minuti` : ""), nosig: "Qui non c'è segnale: non vedo il gruppetto", back: (n) => `${n} è di nuovo sulla traccia`, moves: (n) => `${n} si muove di nuovo` },
  en: { and: " and ", at: (e) => (e ? "at the finish" : "at the top"), top: (n, m, p) => `${n} ${m ? "are" : "is"} ${p}`, many: (n) => `${n} riders`, all: (p) => `Everybody is ${p}`, me: (p) => `You're ${p}.`, one: (n) => `Still to come: ${n}`, more: (n) => `${n} still to come`, last: "the last one", in: (m) => (m < 2 ? "in a minute" : `in ${m} minutes`),
    ahead: (d) => `${d} ahead`, behind: (d) => `${d} behind`, here: "with you", far: (d) => `${d} from you`, min: (m) => (m < 2 ? "a minute" : `${m} minutes`), lost: "off the route", rest: "The others in between", near: "You're all together",
    still: (n, m) => `${n} hasn't moved for ${m} minutes`, off: (n) => `${n} is off the route`, mute: (n, m) => `No news from ${n}` + (m ? ` for ${m} minutes` : ""), nosig: "No signal here: I can't see the group", back: (n) => `${n} is back on the route`, moves: (n) => `${n} is moving again` },
  es: { and: " y ", at: (e) => (e ? "en la llegada" : "arriba"), top: (n, m, p) => `${n} ${m ? "están" : "está"} ${p}`, many: (n) => `${n} del grupo`, all: (p) => `Ya estáis todos ${p}`, me: (p) => `Estás ${p}.`, one: (n) => `Falta ${n}`, more: (n) => `Faltan ${n}`, last: "el último", in: (m) => (m < 2 ? "en un minuto" : `en ${m} minutos`),
    ahead: (d) => `${d} por delante`, behind: (d) => `${d} por detrás`, here: "contigo", far: (d) => `a ${d} de ti`, min: (m) => (m < 2 ? "un minuto" : `${m} minutos`), lost: "fuera de la ruta", rest: "Los demás en medio", near: "Vais todos juntos",
    still: (n, m) => `${n} lleva ${m} minutos sin moverse`, off: (n) => `${n} está fuera de la ruta`, mute: (n, m) => `Sin noticias de ${n}` + (m ? ` desde hace ${m} minutos` : ""), nosig: "Aquí no hay señal: no veo al grupo", back: (n) => `${n} ha vuelto a la ruta`, moves: (n) => `${n} vuelve a moverse` }
};
/* the words for groupCue; a long list of names is a number, and of many riders only the two ends are said */
export function groupWords(c, lang = "it") {
  const L = SAY[lang] || SAY.it, p = L.at(c.end && !c.name), mins = (at) => L.in(Math.max(1, Math.round((at - c.now) / 60000)));
  const names = (n) => (n.length > 3 ? L.many(n.length) : n.length > 1 ? n.slice(0, -1).join(", ") + L.and + n[n.length - 1] : n[0]);
  const dist = (km) => spokenDist(km >= 5 ? Math.round(km) * 1000 : km * 1000, lang);
  const here = (s) => s.far == null && Math.abs(s.d) < 0.15;
  const at = (s, min = false) => (s.far != null ? (min && s.off ? L.lost + ", " : "") + L.far(dist(s.far)) : here(s) ? L.here : (s.d > 0 ? L.ahead : L.behind)(min && s.min ? L.min(s.min) : dist(Math.abs(s.d))));
  const tail = (s) => (s ? ", " + at(s) : "");
  if (c.k === "nosig") return L.nosig;
  if (c.k === "still") return L.still(c.n, c.min) + tail(c.see);
  if (c.k === "off") return L.off(c.n) + tail(c.see);
  if (c.k === "mute") return L.mute(c.n, c.min);
  if (c.k === "back" || c.k === "moves") return L[c.k](c.n);
  if (c.k === "top") return L.top(names(c.n), c.n.length > 1, p) + (c.tops && !c.end && c.name ? ", " + c.name : "");
  if (c.k === "all") return L.all(p);
  if (c.k === "where") {
    if (c.near) return L.near;
    if (c.l.length > 3) return [c.l[0], c.l[c.l.length - 1]].map((x) => x.n + " " + at(x.see, true)).join(". ") + ". " + L.rest;
    const by = c.l.filter((x) => here(x.see)), out = c.l.filter((x) => !here(x.see)).map((x) => x.n + " " + at(x.see, true));
    return [...out, ...(by.length ? [names(by.map((x) => x.n)) + " " + L.here] : [])].join(". ");
  }
  const w = c.wait, z = w[w.length - 1], out = [L.me(p)];
  if (w.length === 1) out.push(L.one(z.n) + (z.at ? ", " + mins(z.at) : "") + ".");
  if (w.length > 1) out.push(L.more(w.length) + (z.at ? `, ${L.last} ${mins(z.at)}` : "") + ".");
  if (c.mute.length) out.push(L.mute(names(c.mute)) + ".");
  return out.join(" ");
}
/* the places a new line has to pass through when the rider leaves the group's track: without them it would cut straight to the finish */
export function viaStops(track, cum, every = 5, max = 20) {
  const km = cum[cum.length - 1], n = Math.min(max, Math.max(1, Math.round(km / every))), out = [{ lat: track[0][0], lon: track[0][1] }];
  for (let k = 1, i = 0; k <= n; k++) { while (i < cum.length - 1 && cum[i] < km * k / n) i++; out.push({ lat: track[i][0], lon: track[i][1] }); }
  return out;
}
export function goodRider(o) { return !!o && Math.abs(o.la) <= 90 && Math.abs(o.lo) <= 180 && Number.isFinite(o.la) && Number.isFinite(o.lo) && Number.isFinite(o.t); }

/* a GPX file -> [[lat, lon, ele]]: the track, else the route. Text only, no DOM: a file is never trusted with more */
export function gpxTrack(text) {
  const pts = (tag) => { const out = [], re = new RegExp(`<${tag}\\b([^>]*?)(?:/>|>([\\s\\S]*?)</${tag}>)`, "g"); let m;
    while ((m = re.exec(text)) && out.length < 200000) { const la = /\blat\s*=\s*["']([-\d.]+)/.exec(m[1]), lo = /\blon\s*=\s*["']([-\d.]+)/.exec(m[1]), el = /<ele>\s*([-\d.]+)/.exec(m[2] || ""); if (la && lo && Math.abs(+la[1]) <= 90 && Math.abs(+lo[1]) <= 180) out.push([+la[1], +lo[1], el ? +el[1] : null]); }
    return out; };
  const t = pts("trkpt"); return t.length > 1 ? t : pts("rtept");
}
