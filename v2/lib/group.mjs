/*
 * group.mjs - "Segui il Gruppetto" (Rick 30/12/2026): the friends of one ride on one map, and at what time each of them gets
 * to the next summit. The gruppetto is the group of riders who climb together at their own pace and get to the top anyway.
 * Pure helpers, tested in test/v2-group.test.mjs; encryption is live.mjs, the server is cf/group.js, the screen is app.mjs.
 */
import { havKm } from "./climb.mjs?v=117";
import { cumKm, asSide, etaMinutes } from "./route.mjs?v=117";
import { follow, pace } from "./nav.mjs?v=117";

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
/* what the link carries: a name, the route (or none), the meeting points */
export function groupMeta({ name, track, on, foot = false }) {
  const m = { v: 1, n: String(name || "").trim().slice(0, 40), f: foot ? 1 : 0 };
  if (track && track.length > 1) { m.t = packTrack(track); const t = unpackTrack(m.t), c = cumKm(t); m.p = meetPoints(on, c[c.length - 1]); }
  return m;
}
/* ready for the map and for the clock; null when it is not one of ours. minutes: (side) -> cumulative minutes, the rider's own */
export function readMeta(o, minutes = etaMinutes) {
  if (!o || o.v !== 1 || typeof o.n !== "string") return null;
  const track = typeof o.t === "string" ? unpackTrack(o.t) : [], ok = track.length > 1 && track.every((q) => Math.abs(q[0]) <= 90 && Math.abs(q[1]) <= 180);
  if (!ok) return { name: o.n.slice(0, 40), foot: !!o.f, track: null, meet: [] };
  const cum = cumKm(track), side = asSide(track), km = cum[cum.length - 1];
  return { name: o.n.slice(0, 40), foot: !!o.f, track, cum, km, side, min: side ? minutes(side) : null, meet: (Array.isArray(o.p) ? o.p : []).slice(0, 6).filter((p) => p && p.km >= 0 && p.km <= km + 0.1).map((p) => ({ n: String(p.n || "").slice(0, 60), km: +p.km, end: !!p.end })) };
}

/* minutes of the ride model at a km */
export function modelAt(min, total, km) {
  if (!min || min.length < 2 || !(total > 0)) return km / 20 * 60;
  const x = Math.max(0, Math.min(1, km / total)) * (min.length - 1), i = Math.min(min.length - 2, Math.floor(x));
  return min[i] + (min[i + 1] - min[i]) * (x - i);
}
/* my place on the route and my minutes to every meeting point, by my own legs: the model at my W/kg, corrected by how I am
   really going today (nav.mjs pace). Sent with the position, so nobody has to know the W/kg of the others.
   st = {} kept by the caller. -> { k: km, e: [minutes, -1 = already passed] }, or { k: -1 } off the route */
export function progress(st, meta, p, now) {
  if (!meta || !meta.track) return {};
  const f = follow(st.f || (st.f = {}), meta.track, meta.cum, p, now);
  if (!f || f.off > OFF_M) return { k: -1 };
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
    if (!(f.k >= 0)) { r.state = "off"; return r; }
    const e = f.e && Number.isFinite(f.e[i]) ? f.e[i] : null;
    if (e === -1 || f.k >= p.km - THERE_KM) { r.state = "there"; return r; }
    r.state = "on"; r.km = Math.max(0, p.km - f.k); if (e != null) r.at = f.t + e * 60000;
    return r;
  });
  const my = rows.find((r) => r.me);
  if (my && my.at) for (const r of rows) if (!r.me && r.at) r.gap = Math.round((r.at - my.at) / 60000);
  const rank = { there: 0, on: 1, free: 2, off: 3 };
  return rows.sort((a, b) => rank[a.state] - rank[b.state] || (a.at || Infinity) - (b.at || Infinity) || (a.km ?? 1e9) - (b.km ?? 1e9) || a.no - b.no);
}
export function goodRider(o) { return !!o && Math.abs(o.la) <= 90 && Math.abs(o.lo) <= 180 && Number.isFinite(o.la) && Number.isFinite(o.lo) && Number.isFinite(o.t); }

/* a GPX file -> [[lat, lon, ele]]: the track, else the route. Text only, no DOM: a file is never trusted with more */
export function gpxTrack(text) {
  const pts = (tag) => { const out = [], re = new RegExp(`<${tag}\\b([^>]*?)(?:/>|>([\\s\\S]*?)</${tag}>)`, "g"); let m;
    while ((m = re.exec(text)) && out.length < 200000) { const la = /\blat\s*=\s*["']([-\d.]+)/.exec(m[1]), lo = /\blon\s*=\s*["']([-\d.]+)/.exec(m[1]), el = /<ele>\s*([-\d.]+)/.exec(m[2] || ""); if (la && lo && Math.abs(+la[1]) <= 90 && Math.abs(+lo[1]) <= 180) out.push([+la[1], +lo[1], el ? +el[1] : null]); }
    return out; };
  const t = pts("trkpt"); return t.length > 1 ? t : pts("rtept");
}
