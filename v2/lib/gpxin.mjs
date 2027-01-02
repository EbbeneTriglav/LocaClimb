/*
 * gpxin.mjs - a GPX file opened as a ride (Rick 02/01/2027: "like Garmin Connect"). Text only, no DOM: a file from outside is never
 * trusted with more. The line stays the file's own, it is not routed again. Pure, tested in test/v2-gpxin.test.mjs.
 */
import { havKm } from "./climb.mjs?v=136";
import { cumKm, trackKm, fitTrack } from "./route.mjs?v=136";
import { gpxTrack } from "./group.mjs?v=136";

export const MAX_FILE = 25e6, MAX_PTS = 12000, NEAR_KM = 1;
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const clean = (s) => String(s || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&(amp|lt|gt|quot|apos);/g, (_, k) => ENT[k]).replace(/&#(\d{1,6});/g, (_, n) => String.fromCodePoint(Math.min(+n, 0x10ffff))).replace(/\s+/g, " ").trim().slice(0, 80);
const nameIn = (s) => clean((/<name>([\s\S]*?)<\/name>/.exec(s) || [])[1]);
/* the points where the recorder stood still say nothing */
const moving = (t) => t.filter((q, i) => !i || q[0] !== t[i - 1][0] || q[1] !== t[i - 1][1]);

/* text -> [{ name, track: [[lat, lon, ele | null]], km }], longest first when there is a choice. The tracks of one file that start
   where the one before ends (a ride saved in pieces) are one ride; the others are separate rides, for the rider to choose */
export function gpxRides(text, file = "") {
  const src = String(text || ""), head = src.split(/<(?:trk|rte|wpt)\b/)[0], fallback = nameIn(head) || clean(file.replace(/\.[a-z0-9]+$/i, "").replace(/[_]+/g, " "));
  const parts = (src.match(/<trk\b[\s\S]*?<\/trk>/g) || src.match(/<rte\b[\s\S]*?<\/rte>/g) || []).map((b) => ({ name: nameIn(b.split(/<(?:trkseg|rtept)\b/)[0]), track: moving(gpxTrack(b)) })).filter((p) => p.track.length > 1);
  const rides = [];
  for (const p of parts) {
    const l = rides[rides.length - 1], z = l && l.track[l.track.length - 1];
    if (z && havKm(z[0], z[1], p.track[0][0], p.track[0][1]) <= NEAR_KM) { l.track = l.track.concat(p.track); l.joined = true; } else rides.push({ ...p });
  }
  return rides.map((r) => ({ name: (r.joined && fallback) || r.name || fallback || "Giro", track: fitTrack(r.track, MAX_PTS), km: trackKm(r.track) })).filter((r) => r.km > 0.05);
}
/* the activity the recorder wrote (<type>: Garmin in words, Strava also as a number) -> a key of SPORTS, "" when it says nothing */
export function sportIn(text) {
  const t = clean((/<trk\b[\s\S]*?<type>([\s\S]*?)<\/type>/.exec(String(text || "").slice(0, 200000)) || [])[1]).toLowerCase().replace(/[\s-]+/g, "_");
  if (!t) return "";
  return /gravel|mountain_bik|mtb|cyclocross/.test(t) ? "gravel" : /hik|trek|mountaineering|^4$/.test(t) ? "escursione" : /walk|^10$/.test(t) ? "cammino" : /run|^9$/.test(t) ? "corsa" : /cycl|bik|ride|^1$/.test(t) ? "bici" : "";
}
/* most points carry a height: the file's own are used */
export function hasHeights(track) { return track.filter((q) => q[2] != null).length >= track.length / 2 && track.some((q) => q[2]); }
/* the heights of the terrain (dem.mjs alongDem, evenly spaced along the same line) on the file's own points */
export function withHeights(track, dem) {
  const c = cumKm(track), d = cumKm(dem), k = (d[d.length - 1] || 1) / (c[c.length - 1] || 1); let j = 0;
  return track.map((q, i) => { const x = c[i] * k; while (j < d.length - 2 && d[j + 1] < x) j++; const s = d[j + 1] - d[j], u = s > 0 ? Math.min(1, Math.max(0, (x - d[j]) / s)) : 0; return [q[0], q[1], Math.round(dem[j][2] + (dem[j + 1][2] - dem[j][2]) * u)]; });
}
