/*
 * people.mjs - the public profile, only if the rider wants one (Rick 30/12/2026).
 * Private until it is opened; then one switch per item. people/{username} holds ONLY what is switched on: nothing hidden is
 * sent and nothing has to be hidden by the page. Never in it: email, times, dates, W/kg, positions. Going back to private
 * deletes it. It is not for seeing who is faster. Pure helpers, tested in test/v2-people.test.mjs; the database is diary.mjs,
 * who may write what is firestore.rules (people), the screen is app.mjs.
 */
import { havKm } from "./climb.mjs?v=127";

/* the same pattern and the same reserved words as firestore.rules nameOk() (a test compares them) */
export const NAME_RE = /^[a-z0-9][a-z0-9._-]{2,19}$/;
export const RESERVED = ["admin", "administrator", "locaride", "locaclimb", "support", "supporto", "staff", "official", "ufficiale", "privacy", "security", "sicurezza", "moderator", "anonimo", "null", "undefined"];
export const MAX = { area: 40, done: 24000, rides: 6000, bike: 80, nRides: 20 };

/* what somebody types -> a username, or "" */
export function cleanName(s) { return String(s || "").trim().replace(/^@/, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, ".").replace(/[^a-z0-9._-]/g, "").slice(0, 20); }
export function nameProblem(n) { return !NAME_RE.test(n) ? "Da 3 a 20 caratteri: lettere, numeri, punto, trattino." : RESERVED.includes(n) ? "Questo nome non si può usare." : ""; }
export function personHash(n) { return "#/u/" + n; }
export function parsePersonHash(h) { const m = /^#\/u\/@?([^/?&#]+)$/.exec(String(h || "")); if (!m) return null; let n; try { n = decodeURIComponent(m[1]).toLowerCase(); } catch { return null; } return NAME_RE.test(n) ? n : null; }

/* the document: only the switched-on items. on = { props, done, bike } ; climbs = loadClimbs(); rides = [{ s, n, km, up, r }] */
export function personDoc({ uid, area = "", on = {}, climbs = [], bike = "", rides = [], now }) {
  const d = { uid, t: now, props: !!on.props }, a = String(area || "").trim().replace(/\s+/g, " ").slice(0, MAX.area);
  if (a) d.area = a;
  if (on.done) d.done = packClimbs(climbs);
  if (on.bike && bike) d.bike = String(bike).slice(0, MAX.bike);
  if (rides.length) d.rides = JSON.stringify(rides.slice(0, MAX.nRides).map((r) => ({ s: r.s, n: String(r.n || "Giro").slice(0, 60), km: Math.round(+r.km || 0), up: Math.round(+r.up || 0), r: r.r })));
  return d;
}
/* the climbs done: id and name only, in alphabetical order (the order must not tell which was the last one) */
export function packClimbs(climbs) {
  const l = [...new Map((climbs || []).filter((c) => c && c.passId && c.name).map((c) => [String(c.passId), String(c.name).slice(0, 80)]))].sort((a, b) => a[1].localeCompare(b[1], "it") || (a[0] < b[0] ? -1 : 1));
  while (l.length && JSON.stringify(l).length > MAX.done) l.length = Math.floor(l.length * 0.9);
  return JSON.stringify(l);
}
const list = (s, ok) => { try { const a = JSON.parse(s); return Array.isArray(a) ? a.filter(ok) : []; } catch { return []; } };
/* a document read from the database -> what the page shows; whatever is not as expected is left out */
export function readPerson(name, d) {
  if (!d || typeof d.uid !== "string") return null;
  const str = (x, n) => (typeof x === "string" ? x.slice(0, n) : "");
  return { name, uid: d.uid, area: str(d.area, MAX.area), props: d.props === true, bike: str(d.bike, MAX.bike), hasDone: typeof d.done === "string",
    done: list(str(d.done, MAX.done), (c) => Array.isArray(c) && typeof c[0] === "string" && typeof c[1] === "string").map((c) => ({ id: c[0], name: c[1] })),
    rides: list(str(d.rides, MAX.rides), (r) => r && /^[\w-]{6,40}$/.test(r.s) && typeof r.n === "string").slice(0, MAX.nRides).map((r) => ({ s: r.s, n: r.n.slice(0, 60), km: +r.km || 0, up: +r.up || 0, r: typeof r.r === "string" ? r.r : "" })) };
}

/* a ride for everybody: without the first and the last stretch, because they tell where one lives. The cut is not a round
   number (rnd: 0..1 for each end), so the two ends do not draw a circle around the house; a point passed again near the start
   or the finish later in the ride goes too. null when little is left */
export function trimRide(track, rnd = [Math.random(), Math.random()]) {
  if (!track || track.length < 3) return null;
  const a = track[0], b = track[track.length - 1], ra = 0.8 + 0.7 * rnd[0], rb = 0.8 + 0.7 * rnd[1], home = havKm(a[0], a[1], b[0], b[1]) < 1.5;
  const near = (q) => havKm(a[0], a[1], q[0], q[1]) < ra || havKm(b[0], b[1], q[0], q[1]) < rb;
  let i = 0, j = track.length - 1;
  while (i < j && near(track[i])) i++;
  while (j > i && near(track[j])) j--;
  let t = track.slice(i, j + 1);
  if (home) { let best = [0, 0], s = 0; for (let k = 0; k <= t.length; k++) if (k === t.length || near(t[k])) { if (k - s > best[1] - best[0]) best = [s, k]; s = k + 1; } t = t.slice(best[0], best[1]); }   // passes home halfway: the longer part
  let km = 0; for (let k = 1; k < t.length; k++) km += havKm(t[k - 1][0], t[k - 1][1], t[k][0], t[k][1]);
  return t.length > 2 && km >= 3 ? { track: t, km } : null;
}
