/*
 * home.mjs - the start page (Rick 24/12/2026, "Pedala come un local"): pure helpers, tested in test/v2-home.test.mjs.
 * The climb cards come from salite/schede.json, written with the static pages (scripts/build_seo_pages.mjs): the start
 * page can show a climb with its numbers and its profile without opening the region files (1-14 MB each).
 */
import { gradeColor, eleAt } from "./climb.mjs?v=102";

/* the classics everybody asks about; in winter only some of them stay open */
export const FAMOUS = ["stelvio", "osm-853678264", "mortirolo", "zoncolan", "gavia"];
/* each one shows a different thing the box can find: a climb, an event, rides of a region, events of a month */
export const SEARCH_EXAMPLES = { it: ["Stelvio", "Nove Colli", "giri Toscana", "granfondo giugno"], en: ["Stelvio", "Nove Colli", "Sellaronda", "gran fondo June"], es: ["Stelvio", "Nove Colli", "Sellaronda", "marcha junio"] };

const N = 12, A = "0123456789abcdefghijklmnopqrstuvwxyz";
/* generator side: one climb as a short row. r: a side of lib/seo.mjs sideRows (evenly spaced profile);
   heights as 13 base-36 digits, gradients as 12 numbers from their real metres (not from the rounded heights) */
export function cardRow(c, r) {
  const v = { distance_km: r.km, elevationProfile: r.profile }, e = Array.from({ length: N + 1 }, (_, i) => eleAt(v, r.km * i / N));
  const lo = Math.min(...e), span = Math.max(...e) - lo || 1;
  const g = e.slice(1).map((x, i) => Math.round((x - e[i]) / (r.km / N * 10)));
  return [String(c.id), c.name, +c.lat.toFixed(4), +c.lon.toFixed(4), Math.round(r.top), c.difficulty || 0, +r.km.toFixed(1), +r.avg.toFixed(1), r.side,
    e.map((x) => A[Math.round((x - lo) / span * 35)]).join(""), g.join(",")];
}
export function readCards(rows) {
  return (Array.isArray(rows) ? rows : []).filter((x) => Array.isArray(x) && x.length === 11)
    .map(([id, name, lat, lon, elevation, difficulty, km, avg, side, p, g]) => ({ id, name, lat, lon, elevation, difficulty, km, avg, side, p, g }));
}
/* the little profile of a card, w x h, one area per twelfth of the climb */
export function miniProfile(c, w = 80, h = 40) {
  const y = [...String(c.p || "")].map((x) => +(h - 6 - A.indexOf(x) / 35 * (h - 8)).toFixed(1)), g = String(c.g || "").split(",").map(Number);
  if (y.length !== N + 1 || g.length !== N) return "";
  const X = (i) => +(w * i / N).toFixed(1), out = [];
  for (let i = 0; i < N;) {                              // neighbours of the same colour are one shape: no hairlines
    const col = gradeColor(g[i]); let j = i; while (j < N && gradeColor(g[j]) === col) j++;
    out.push(`<path d="M${X(i)} ${h}${Array.from({ length: j - i + 1 }, (_, k) => `L${X(i + k)} ${y[i + k]}`).join("")}L${X(j)} ${h}Z" fill="${col}"/>`);
    i = j;
  }
  return out.join("");
}

/* the climbs worth asking the weather for: near first, a hard one may be a little farther. dist(a, b) in km */
export function nearCards(cards, here, dist, { km = 60, limit = 12, ok = () => true } = {}) {
  const dLat = km / 111, dLon = km / (111 * Math.cos(here.lat * Math.PI / 180));
  return cards.filter((c) => Math.abs(c.lat - here.lat) < dLat && Math.abs(c.lon - here.lon) < dLon)
    .map((c) => ({ ...c, dist: dist(here.lat, here.lon, c.lat, c.lon) }))
    .filter((c) => c.dist <= km && (c.difficulty || 0) >= 2 && ok(c))
    .sort((a, b) => (a.dist / 4 - a.difficulty) - (b.dist / 4 - b.difficulty)).slice(0, limit);
}
/* rows: [{ c, v: dayVerdict, maybe }] -> the three to show; good = all of them have a good window on an open road */
export function bestToday(rows, n = 3) {
  const rank = (r) => (r.v.tone === "good" ? (r.maybe ? 1 : 0) : r.v.tone === "warn" ? 2 : 3);
  const list = rows.filter((r) => r.v.tone !== "na").map((r, i) => ({ ...r, i })).sort((a, b) => rank(a) - rank(b) || a.i - b.i).slice(0, n);
  return { list, good: list.length > 0 && list.every((r) => rank(r) === 0) };
}

/* the last place the rider let us use, kept on the device only, rounded to about a kilometre; forgotten after 60 days */
export function packHere(p, now = Date.now()) { return JSON.stringify({ lat: +(+p.lat).toFixed(2), lon: +(+p.lon).toFixed(2), t: now }); }
export function unpackHere(s, now = Date.now()) {
  try { const p = JSON.parse(s); return p && Number.isFinite(p.lat) && Number.isFinite(p.lon) && now - p.t < 60 * 864e5 ? { lat: p.lat, lon: p.lon } : null; } catch { return null; }
}

/* rides for the start page: in season; near the rider when we know where, otherwise the classics everybody knows */
export function homeRides(picked, here, n = 3) {
  const known = here ? picked : picked.filter((x) => x.g.fonte && x.g.fonte.tipo === "classico");
  return (known.length ? known : picked).slice(0, n);
}
