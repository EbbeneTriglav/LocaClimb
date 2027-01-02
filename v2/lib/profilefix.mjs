/*
 * profilefix.mjs - heights the terrain model gets wrong on a climb (16/11/2026, approved by Rick 30/12/2026).
 * Beside a tunnel portal, under a cliff or on a bridge the model reads the mountain, not the road: the profile jumps up
 * and falls back (San Boldo +64% then -39%, Cormet de Roselend 771-961-855 m). The builder already interpolates the
 * points INSIDE tunnels (scripts/lib/structdem.mjs); this cleans what is left when a side is read, so no area has to be
 * rebuilt. Only jumps no road makes are touched: a step of 20% or more with one of 8% or more the other way within
 * three samples. A real wall climbs without falling back (Zoncolan, Angliru) and stays as it is.
 * Pure, tested in test/v2-profilefix.test.mjs.
 */
import { profileDist } from "./climb.mjs?v=134";

const STEEP = 20, BACK = 8, NEAR = 3, LINE = 15;   // %: the jump, the fall back, samples between them, the steepest line put instead
const MIN_M = 15, MAX_PART = 0.4;                   // smaller jumps are ordinary noise; a side wrong for 40% is left as it is, with its "Dati da verificare"

/* heights + the km of each one -> { p: new heights, n: samples changed }; the same array when nothing is wrong */
export function cleanHeights(p, km) {
  const n = p.length;
  if (n < 5 || km.length !== n || p.some((x) => !Number.isFinite(x))) return { p, n: 0 };
  const g = (a, b) => (p[b] - p[a]) / Math.max(1, (km[b] - km[a]) * 1000) * 100, bad = new Array(n - 1).fill(false);
  for (let i = 0; i < n - 1; i++) for (let j = i + 1; j <= Math.min(n - 2, i + NEAR); j++) {
    const a = g(i, i + 1), b = g(j, j + 1);
    if (a * b < 0 && Math.max(Math.abs(a), Math.abs(b)) >= STEEP && Math.min(Math.abs(a), Math.abs(b)) >= BACK
      && Math.max(Math.abs(p[i + 1] - p[i]), Math.abs(p[j + 1] - p[j])) >= MIN_M) for (let k = i; k <= j; k++) bad[k] = true;
  }
  if (!bad.some(Boolean)) return { p, n: 0 };
  const out = p.slice(); let changed = 0, span = 0;
  for (let i = 0; i < n - 1; i++) {
    if (!bad[i]) continue;
    let a = i, b = i; while (b < n - 1 && bad[b]) b++;            // samples a .. b, both ends kept
    while (Math.abs(g(a, b)) > LINE && (a > 0 || b < n - 1)) { if (a > 0) a--; if (Math.abs(g(a, b)) > LINE && b < n - 1) b++; }
    const L = km[b] - km[a]; span += L;
    if (L > 0) for (let k = a + 1; k < b; k++) { const e = Math.round(p[a] + (p[b] - p[a]) * (km[k] - km[a]) / L); if (e !== out[k]) { out[k] = e; changed++; } }
    i = Math.max(i, b - 1);
  }
  return span > (km[n - 1] - km[0]) * MAX_PART ? { p, n: 0 } : { p: out, n: changed };
}
/* a side as the data files have it: heights cleaned in place, the noisy maximum lowered to what the clean profile shows */
export function cleanSide(v) {
  if (!v || v.cleaned || !Array.isArray(v.elevationProfile) || !(+v.distance_km > 0)) return v;
  const km = profileDist(v), r = cleanHeights(v.elevationProfile, km);
  if (!r.n) return v;
  const top = Math.max(...r.p.slice(1).map((e, i) => (e - r.p[i]) / Math.max(1, (km[i + 1] - km[i]) * 1000) * 100));
  v.elevationProfile = r.p; v.cleaned = r.n; if (+v.maxGradient > top) v.maxGradient = +top.toFixed(1);
  return v;
}
