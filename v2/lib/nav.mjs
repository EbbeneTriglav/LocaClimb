/* Turn-by-turn navigation along the Giro (Rick 11/11/2026: "come Google Maps, ma per bici").
   BRouter gives the turns with &timode=2: voicehints = [[track index, command, roundabout exit, distance, angle], ...].
   Pure helpers, tested in test/v2-nav.test.mjs; the screen, the GPS and the camera live in app.mjs. */
import { havKm } from "./climb.mjs?v=123";

/* BRouter VoiceHint commands */
const CMD = {
  1: { k: "straight", t: "Continua dritto" }, 2: { k: "left", t: "Gira a sinistra" }, 3: { k: "slight-left", t: "Gira leggermente a sinistra" },
  4: { k: "sharp-left", t: "Gira decisamente a sinistra" }, 5: { k: "right", t: "Gira a destra" }, 6: { k: "slight-right", t: "Gira leggermente a destra" },
  7: { k: "sharp-right", t: "Gira decisamente a destra" }, 8: { k: "keep-left", t: "Tieni la sinistra" }, 9: { k: "keep-right", t: "Tieni la destra" },
  10: { k: "uturn", t: "Fai inversione a U" }, 11: { k: "uturn", t: "Fai inversione a U" }, 12: { k: "uturn", t: "Fai inversione a U" },
  13: { k: "roundabout", t: "Alla rotonda" }, 14: { k: "roundabout", t: "Alla rotonda" },   // 15 = beeline: no road, no hint
  16: { k: "exit-left", t: "Esci a sinistra" }, 17: { k: "exit-right", t: "Esci a destra" }
};

/* voicehints -> maneuvers on the track: { i, k, text, exit, angle } (beeline / off-route / unknown dropped) */
export function maneuvers(hints, n) {
  const out = [];
  for (const h of Array.isArray(hints) ? hints : []) {
    if (!Array.isArray(h) || h.length < 2) continue;
    const i = +h[0], c = CMD[+h[1]];
    if (!c || !(i >= 0) || (n && i >= n)) continue;
    const exit = +h[2] || 0;
    out.push({ i, k: c.k, exit, angle: +h[4] || 0, text: c.k === "roundabout" && exit ? `Alla rotonda prendi la ${exit}ª uscita` : c.t });
  }
  return out.sort((a, b) => a.i - b.i);
}

/* cumulative km along the track */
export function cumKm(t) { const c = [0]; for (let i = 1; i < t.length; i++) c.push(c[i - 1] + havKm(t[i - 1][0], t[i - 1][1], t[i][0], t[i][1])); return c; }

/* metres of climbing left from each point (for "+m che mancano") */
export function gainLeft(t) {
  const g = new Array(t.length).fill(0);
  for (let i = t.length - 2; i >= 0; i--) { const a = t[i][2], b = t[i + 1][2]; g[i] = g[i + 1] + (a != null && b != null && b > a ? b - a : 0); }
  return g;
}

/* project p on segment a-b (flat, metres): { f (0..1), d (m) } */
function proj(p, a, b) {
  const k = Math.cos(p.lat * Math.PI / 180) * 111320, M = 110540;
  const ax = (a[1] - p.lon) * k, ay = (a[0] - p.lat) * M, bx = (b[1] - p.lon) * k, by = (b[0] - p.lat) * M;
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  const f = L > 0 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0;
  return { f, d: Math.hypot(ax + f * dx, ay + f * dy) };
}

/* where the rider is on the route: the nearest segment in a window from the last known one (a loop or an
   out-and-back never jumps to the other side); lost (> 150 m) -> search everything.
   -> { seg, along (km), off (m) } */
export function locate(t, c, p, last = 0) {
  if (!t || t.length < 2 || !p) return null;
  const scan = (from, to) => {
    let best = null;
    for (let i = Math.max(0, from); i < Math.min(t.length - 1, to); i++) {
      const q = proj(p, t[i], t[i + 1]);
      if (!best || q.d < best.off) best = { seg: i, along: c[i] + (c[i + 1] - c[i]) * q.f, off: q.d };
    }
    return best;
  };
  let r = scan(last - 3, last + 400);
  if (!r || r.off > 150) { const all = scan(0, t.length); if (all && (!r || all.off < r.off)) r = all; }
  return r;
}

/* Where the rider is, fix after fix (26/12/2026). The nearest segment alone is wrong where the route passes twice: up a
   pass and back down the same road the position was on the other leg 15-29% of the time (Stelvio, Gavia, Mortirolo, GPS
   +-5 m), and between hairpins it jumped. Now 0-2% with the GPS at +-12 m. So among the segments about as near as the nearest one the choice looks at:
   - how far it is from where the rider was: a little ahead costs nothing, far ahead or behind costs more;
   - the direction the rider moves in: a segment that runs the other way costs more, the longer he rides against it.
   st = { along, ref, hdg, anti, v, t } kept by the caller, {} at the start; p = { lat, lon, acc }; now in ms.
   -> { seg, along (km), off (m) }; st.v = metres per second, from the fixes */
export function follow(st, t, c, p, now = Date.now()) {
  if (!t || t.length < 2 || !p) return null;
  const k = Math.cos(p.lat * Math.PI / 180) * 111320, M = 110540, R = Math.PI / 180;
  let moved = 0;
  if (!st.ref) st.ref = { lat: p.lat, lon: p.lon, t: now };
  else {
    const dx = (p.lon - st.ref.lon) * k, dy = (p.lat - st.ref.lat) * M, d = Math.hypot(dx, dy), dt = (now - st.ref.t) / 1000;
    if (d >= Math.max(20, Math.min(60, (p.acc || 0) * 2))) { moved = d; st.hdg = Math.atan2(dx, dy) / R; if (dt > 0.5) st.v = d / dt; st.ref = { lat: p.lat, lon: p.lon, t: now }; }
    else if (dt > 15) st.v = 0;                                   // standing still: the direction stays the last one
  }
  const from = st.along || 0, near = [];
  let dmin = Infinity;
  for (let i = 0; i < t.length - 1; i++) { const q = proj(p, t[i], t[i + 1]); near.push(q); if (q.d < dmin) dmin = q.d; }
  let best = null;
  for (let i = 0; i < near.length; i++) {
    const q = near[i], along = c[i] + (c[i + 1] - c[i]) * q.f, ahead = (along - from) * 1000;
    if (q.d > dmin + 30 && !(q.d <= 50 && Math.abs(ahead) < 300)) continue;
    let cost = q.d + (ahead >= 0 ? Math.min(120, Math.max(0, ahead - 50) * 0.02) : Math.min(120, Math.max(0, -ahead - 15) * 0.1));
    if (Math.abs(ahead) < 150) cost -= 20;               // where he was a second ago, unless something else is clearly better
    let against = false;
    if (st.hdg != null) {
      const dir = Math.atan2((t[i + 1][1] - t[i][1]) * k, (t[i + 1][0] - t[i][0]) * M) / R;
      against = Math.abs(((st.hdg - dir) % 360 + 540) % 360 - 180) > 110;
      if (against) cost += 10 + Math.min(230, (st.anti || 0) * 0.8);
    }
    if (!best || cost < best.cost) best = { cost, seg: i, along, off: q.d, against };
  }
  if (moved) st.anti = best.against ? (st.anti || 0) + moved : 0;
  st.along = best.along;
  return { seg: best.seg, along: best.along, off: best.off };
}

/* the stops still to reach, in the order of the ride: each one is looked for after the one before it, and the last is
   the end of the route. (A loop ends where it starts: looked for on its own, its end was "already passed", so a new
   route after leaving the line stopped at the stop before and never came back to the start.) */
export function stopsAhead(t, c, stops, along) {
  const out = [], total = c[c.length - 1];
  let from = 0;
  (stops || []).forEach((s, k) => {
    let at = k === stops.length - 1 ? total : null;
    if (at == null) {
      let best = null;
      for (let i = from; i < t.length - 1; i++) {
        const q = proj(s, t[i], t[i + 1]);
        if (!best || q.d < best.d - 5) best = { d: q.d, i, at: c[i] + (c[i + 1] - c[i]) * q.f };
        else if (best.d < 25 && c[i] > best.at + 0.3) break;       // found: the next pass over the same place is another stop
      }
      if (best) { at = best.at; from = best.i; }
    }
    if (at != null && at > along + 0.05) out.push(s);
  });
  return out;
}

/* A ride with its own track (a group, a saved ride, a GPX) is never replaced when the rider is off it: a short way leads back to
   it and the rest stays as it was (Rick 30/12/2026: a kilometre from the start of the group's ride the new route skipped the
   start and went to a point 5 km further on). Where it leads:
   - never been on the track yet: the start; only if the start is far (> 5 km) and the track passes three times closer, the
     nearest point of it;
   - been on it: the nearest point ahead, a little against skipping kilometres (0.15 km of detour for each one skipped)
   -> index on the track */
export function joinAt(t, c, p, { on = false, along = 0, look = 15 } = {}) {
  const d = (i) => havKm(p.lat, p.lon, t[i][0], t[i][1]); let best = 0, cost = Infinity;
  for (let i = 0; i < t.length; i++) { if (on && (c[i] < along || c[i] > along + look)) continue; const x = d(i) + (on ? 0.15 * (c[i] - along) : 0); if (x < cost) { cost = x; best = i; } }
  if (on) return cost < Infinity ? best : t.length - 1;
  return d(0) <= 5 || cost > d(0) / 3 ? 0 : best;
}
/* the way to the track + the track from index i on, turns included */
export function joinLine(way, base, i) {
  const k = way.track.length, track = [...way.track, ...base.track.slice(i)];
  return { track, hints: [...(way.hints || []).filter((h) => h[0] < k - 1), ...(base.hints || []).filter((h) => h[0] >= i).map((h) => [h[0] - i + k, ...h.slice(1)])] };
}
/* turns for a track that has none (a GPX, a ride saved before 31/12/2026): those of a route through points of it, kept only
   where the route runs on the track the same way: 40 m before and 40 m after the turn they are in the same place. A road ridden
   out and back passes the same corner twice, right one way and left the other: what comes before and after tells which of the
   two it is. If more than one fits, the one closest to the kilometre expected (start = where the route begins on the track) */
export function hintsOnTrack(t, c, route, hints, start = 0, near = 0.02) {
  const rc = cumKm(route), out = []; let off = start;
  const at = (l, cum, km) => { let a = 0, b = cum.length - 1; if (km <= 0) return l[0]; if (km >= cum[b]) return l[b]; while (b - a > 1) { const m = (a + b) >> 1; if (cum[m] <= km) a = m; else b = m; } const f = (km - cum[a]) / ((cum[b] - cum[a]) || 1); return [l[a][0] + (l[b][0] - l[a][0]) * f, l[a][1] + (l[b][1] - l[a][1]) * f]; };
  for (const h of hints || []) {
    const q = route[h[0]]; if (!q || (h[1] >= 10 && h[1] <= 12) || h[1] === 15) continue;
    const km = off + rc[h[0]], last = out.length ? out[out.length - 1][0] : -1, all = []; let one = null;
    for (let i = last + 1; i < t.length; i++) { const x = havKm(q[0], q[1], t[i][0], t[i][1]); if (x < near) { if (!one || i > one.i + 6) all.push(one = { i, x, b: i }); else if (x < one.x) { one.b = i; one.x = x; } one.i = i; } }
    const same = (b) => [-0.04, 0.04].every((d) => { const r = at(route, rc, rc[h[0]] + d), u = at(t, c, c[b] + d); return havKm(r[0], r[1], u[0], u[1]) <= 0.025; });
    const got = all.sort((x, y) => Math.abs(c[x.b] - km) - Math.abs(c[y.b] - km)).find((x) => same(x.b)); if (!got) continue;
    const b = got.b;
    off = c[b] - rc[h[0]]; out.push([b, ...h.slice(1)]);
  }
  return out;
}

/* how far off the line the rider surely is: a GPS that knows its place only to 60 m cannot say 70 m off */
export function sureOff(off, acc) { return Math.max(0, off - Math.max(0, (acc || 0) - 15)); }

/* arrival: minutes left with the time model of the ride (min = cumulative minutes at even steps, route.mjs etaMinutes),
   corrected by how the rider really goes (ratio, from pace()). Without a model: at 20 km/h */
export function minutesLeft(min, total, along, ratio = 1) {
  if (!min || min.length < 2 || !(total > 0)) return Math.max(0, total - along) / 20 * 60;
  const x = Math.max(0, Math.min(1, along / total)) * (min.length - 1), i = Math.min(min.length - 2, Math.floor(x));
  return Math.max(0, min[min.length - 1] - (min[i] + (min[i + 1] - min[i]) * (x - i))) * ratio;
}
/* real time / model time over what has been ridden, stops left out; 1 until 5 minutes of the model are done.
   st = { t, left, real, model } kept by the caller */
export function pace(st, left, moving, now) {
  if (st.t != null) {
    const dt = (now - st.t) / 60000, dm = st.left - left;
    if (moving && dt < 1 && dm >= 0 && dm < 5) { st.real = (st.real || 0) + dt; st.model = (st.model || 0) + dm; }
  }
  st.t = now; st.left = left;
  return st.model >= 5 ? Math.max(0.6, Math.min(1.8, (st.real + 8) / (st.model + 8))) : 1;   // +8: the first flat minutes say little about the climb
}

/* when the voice speaks: by time, not by metres. At 60 km/h downhill "50 m" is 3 seconds, on a 10% ramp it is half a
   minute and there may be another road before. v = m/s, null when unknown */
export function cueDist(v) {
  if (v == null || !(v > 0)) return { far: 300, near: 50 };
  const lim = (x, a, b) => Math.round(Math.max(a, Math.min(b, x)));
  return { far: lim(v * 40, 120, 500), near: lim(v * 6, 25, 120) };
}
/* two turns close together: "Gira a destra, poi gira a sinistra", said once before the first */
export function thenLine(text, then, gapM, v, lang = "it") {
  if (!then || gapM > Math.max(40, Math.min(90, (v || 5) * 6))) return text;
  return text + { it: ", poi ", en: ", then ", es: ", luego " }[lang in UNITS ? lang : "it"] + then.charAt(0).toLowerCase() + then.slice(1);
}

/* the next maneuver after the rider (5 m of slack) and the one after it */
export function upcoming(ms, c, along) {
  const i = ms.findIndex((m) => c[m.i] > along + 0.005);
  if (i < 0) return { next: null, then: null, distM: Math.round((c[c.length - 1] - along) * 1000) };
  return { next: ms[i], then: ms[i + 1] || null, distM: Math.round((c[ms[i].i] - along) * 1000) };
}

/* "300 m", "1,2 km"; rounded like a car navigator */
export function fmtDistNav(m, dec = ",") {
  if (m >= 975) return (m / 1000).toFixed(m >= 10000 ? 0 : 1).replace(".", dec) + " km";
  if (m >= 100) return Math.round(m / 50) * 50 + " m";
  return Math.max(0, Math.round(m / 10) * 10) + " m";
}

/* heading of the route a few tens of metres ahead (the camera follows the road, not the GPS jitter) */
export function routeBearing(t, c, along, aheadKm = 0.04) {
  const target = along + aheadKm;
  let j = 0; while (j < c.length - 1 && c[j] < target) j++;
  let i = j; while (i > 0 && c[i] > along - 0.005) i--;
  const a = t[i], b = t[Math.max(j, i + 1)] || t[t.length - 1];
  const r = Math.PI / 180, y = Math.sin((b[1] - a[1]) * r) * Math.cos(b[0] * r);
  const x = Math.cos(a[0] * r) * Math.sin(b[0] * r) - Math.sin(a[0] * r) * Math.cos(b[0] * r) * Math.cos((b[1] - a[1]) * r);
  return (Math.atan2(y, x) / r + 360) % 360;
}

/* off the route: more than offM away on `need` fixes in a row */
/* Reroute pacing (Rick 14/11/2026, by car near San Pellegrino Terme: off the line it re-routed every 3 s, the
   banner always said "Ricalcolo" and the app felt stuck). A new route starts where the rider WAS when it was
   asked for, so at car speed the next fixes are off it again: after a reroute the rider gets some seconds to
   join the new line before the next one, longer if the request failed; the voice says it once in a while. */
export const REROUTE = { calmOk: 10000, calmFail: 15000, sayEvery: 45000 };
export function rerouteDue(st, off, now) {
  if (now < (st.calm || 0)) { st.bad = 0; return false; }
  return offRoute(st, off);
}
export function rerouteDone(st, now, ok) { st.calm = now + (ok ? REROUTE.calmOk : REROUTE.calmFail); st.bad = 0; }
export function sayReroute(st, now) {
  if (st.said != null && now - st.said < REROUTE.sayEvery) return false;
  st.said = now; return true;
}

/* "Naviga" on a climb with more sides (Rick 14/11/2026: to Alino it took San Giovanni Bianco, he wanted San
   Pellegrino): the sides that have a road drawn, in the sheet's order, with the km from the rider to each base
   and the nearest marked. here = null (no GPS) -> no distances. [{ i, side, km, near }] */
export function sidesByDistance(vs, here) {
  const out = (vs || []).map((v, i) => ({ v, i })).filter((x) => x.v.track && x.v.track.length > 1)
    .map(({ v, i }) => ({ i, side: v.side || "", km: here ? +havKm(here.lat, here.lon, v.track[0][0], v.track[0][1]).toFixed(1) : null, near: false }));
  if (here && out.length) out.reduce((a, b) => (b.km < a.km ? b : a)).near = true;
  return out;
}

export function offRoute(state, off, offM = 50, need = 3) {
  state.bad = off > offM ? (state.bad || 0) + 1 : 0;
  return state.bad >= need;
}

/* voice prompts: one "in 300 m, turn right" and one "turn right" per maneuver.
   st = { i, far, near } kept by the caller; -> "far" | "near" | null */
export function voiceCue(st, next, distM, far = 300, near = 50) {
  if (!next) return null;
  // what was said for each maneuver is remembered: a position that goes back a few metres does not say a turn twice
  if (st.i !== next.i) { const was = (st.told ||= {}); if (st.i != null) was[st.i] = [st.far, st.near]; st.i = next.i; [st.far, st.near] = was[next.i] || [false, false]; }
  if (distM <= near && !st.near) { st.near = st.far = true; return "near"; }
  if (distM <= far && distM > near + Math.min(70, near * 1.4) && !st.far) { st.far = true; return "far"; }
  return null;
}

/* distances read aloud: words, not "m"/"km" (speech engines read the symbols badly) */
const UNITS = { it: ["metri", "chilometri", "un chilometro"], en: ["metres", "kilometres", "one kilometre"], es: ["metros", "kilómetros", "un kilómetro"] };
export function spokenDist(m, lang = "it") {
  const u = UNITS[lang] || UNITS.it;
  if (m >= 950 && m < 1050) return u[2];
  if (m >= 1000) return String(Math.round(m / 100) / 10).replace(".", lang === "en" ? "." : ",") + " " + u[1];
  return (m >= 100 ? Math.round(m / 50) * 50 : Math.max(10, Math.round(m / 10) * 10)) + " " + u[0];
}

/* the sentence: the maneuver text is already in the page language */
export function voiceText(text, distM, lang = "it") {
  if (distM == null) return text;
  const d = spokenDist(distM, lang), low = text.charAt(0).toLowerCase() + text.slice(1);
  return lang === "en" ? `In ${d}, ${low}` : lang === "es" ? `En ${d}, ${low}` : `Tra ${d}, ${low}`;
}

/* Screen wake lock (Rick 12/12/2026: after switching the screen off and on, the navigator went quiet).
   The browser drops the lock whenever the page is hidden (screen off, another app) and never gives it back:
   ask again when the page is visible, a ride/navigation is on and no live lock is held. */
export function needsWakeLock(on, hidden, lock) { return !!on && !hidden && (!lock || lock.released === true); }

/* Radio Local (Rick 12/12/2026): more voice than "Radio Corsa" (turns only), to ride without looking at the
   phone. Between turns, never within 400 m of the next one, at most one line per km:
   - "turn" : just past a turn, the next one is > 1.5 km away -> "carry on for X km"
   - "left" : every 5 km, > 2 km left -> "X km left and Y m of climbing"
   st = { m, k5, said } kept by the caller (km values); -> { k, km, gain } | null */
export function localCue(st, along, next, distM, leftKm, gainM) {
  if (!next && distM == null) return null;
  const quiet = distM < 400 || (st.said != null && along - st.said < 1);
  const say = (c) => { st.said = along; return c; };
  const id = next ? next.i : "end";       // after the last turn: "carry on for X km" to the arrival
  if (st.m !== id) { const first = st.m === undefined; st.m = id; if (!first && !quiet && distM > 1500) return say({ k: "turn", km: distM / 1000 }); }
  const k5 = Math.floor(along / 5);
  if (st.k5 === undefined) st.k5 = k5;
  // a turn is near just as the 5 km are up: said after it, not lost
  if (k5 > st.k5 && !quiet) { st.k5 = k5; if (leftKm > 2) return say({ k: "left", km: leftKm, gain: gainM }); }
  return null;
}
/* "Sei sul percorso giusto" (Rick 12-13/12/2026, both radios, bike and foot).
   How often: the rider picks it (OK_CHOICES, minutes) or leaves "auto", which reads the route: many important
   turns -> they already speak, so the line is rare (8 min); long roads with few turns -> more often (4 min);
   Radio Local a quarter more often than Radio Corsa. No annoying repeats: each line said again without a turn
   in between waits twice as long (streak, reset by a turn), and it needs ground covered since the last line
   (1 km by bike, 300 m on foot), so a slow climb does not hear it every few hundred metres. Never within 400 m
   of a turn (the turn speaks soon); the caller also checks the rider is on the track. */
export const OK_CHOICES = ["auto", "3", "5", "10", "off"];
const SMALL_TURN = /^(straight|slight-|keep-)/;
/* important turns per km of route (slight bends and "keep left/right" do not count) */
export function turnsPerKm(ms, totalKm) {
  return totalKm > 0 ? (ms || []).filter((m) => !SMALL_TURN.test(m.k)).length / totalKm : 0;
}
export function reassureEvery(choice, radio, tpk) {
  if (choice === "off") return Infinity;
  if (choice && choice !== "auto" && +choice > 0) return +choice * 60e3;
  const min = tpk >= 1 ? 8 : tpk >= 0.3 ? 6 : 4;
  return (radio === "local" ? min * 0.75 : min) * 60e3;
}
export function reassureDue({ now, last, every, distM, movedKm, foot = false, streak = 0 }) {
  if (!Number.isFinite(every) || !(distM > 400)) return false;
  return now - last >= every * 2 ** Math.min(streak, 3) && movedKm >= (foot ? 0.3 : 1);
}
const LOCAL = {
  it: { turn: (d) => `Ora prosegui per ${d}`, left: (d, g) => `Mancano ${d}` + (g ? ` e ${g} metri di salita` : ""), ok: "Sei sul percorso giusto" },
  en: { turn: (d) => `Now carry on for ${d}`, left: (d, g) => `${d} to go` + (g ? `, ${g} metres of climbing` : ""), ok: "You're on the right route" },
  es: { turn: (d) => `Ahora sigue durante ${d}`, left: (d, g) => `Faltan ${d}` + (g ? ` y ${g} metros de subida` : ""), ok: "Vas por buen camino" }
};
export function localText(c, lang = "it") {
  const L = LOCAL[lang] || LOCAL.it;
  if (c.k === "ok") return L.ok;
  const d = spokenDist(Math.round(c.km * 1000), lang), g = c.gain >= 20 ? Math.round(c.gain / 10) * 10 : 0;
  return c.k === "turn" ? L.turn(d) : L.left(d, g);
}

/* a finger on the map has really moved (not a tap): more than px from where it went down */
export function fingerMoved(down, e, px = 6) { return Math.hypot(e.clientX - down.x, e.clientY - down.y) > px; }
