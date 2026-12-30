/*
 * bike.mjs - the rider's own bike (Rick 29/12/2026): chainrings, cassette and what they mean on a climb.
 * Development = metres the bike travels for each turn of the pedals: it compares a compact with a single ring.
 *
 * On a climb: cadence in the easiest gear, km by km, at the steady power the rider holds for the whole climb (same
 * physics as gears.mjs). Bands agreed with Rick: 60 rpm or more = fine, 48-59 = hard, below 48 = very hard. Hard is not
 * impossible: up to 4 km below 60 rpm are often paid with a higher power for a few minutes, so that case gets its own number.
 *
 * Cogs checked on 29/12/2026 on the makers' pages: Shimano CS-R8101 (11-30, 11-34), CS-HG710 (11-36), CS-M8100 (10-45, 10-51);
 * SRAM XG-1250 (10-30, 10-36), XPLR XG-1271 (10-44), XG-1371 (10-46), Eagle 10-50 / 10-52. The others carry only the two ends.
 */
import { eleAt } from "./climb.mjs?v=113";
import { SETUPS, CRR, RIDER_KG, holdSpeed, speedAt, powerFactor, hardestStretch } from "./gears.mjs?v=113";

export const CASSETTES = {
  "11-28": null, "11-30": [11, 12, 13, 14, 15, 16, 17, 19, 21, 24, 27, 30], "11-32": null,
  "11-34": [11, 12, 13, 14, 15, 17, 19, 21, 24, 27, 30, 34], "11-36": [11, 12, 13, 14, 15, 17, 19, 21, 24, 28, 32, 36],
  "10-28": null, "10-30": [10, 11, 12, 13, 14, 15, 17, 19, 21, 24, 27, 30], "10-33": null,
  "10-36": [10, 11, 12, 13, 15, 17, 19, 21, 24, 28, 32, 36], "10-44": [10, 11, 13, 15, 17, 19, 21, 24, 28, 32, 38, 44],
  "10-45": [10, 12, 14, 16, 18, 21, 24, 28, 32, 36, 40, 45], "10-46": [10, 11, 12, 13, 15, 17, 19, 21, 24, 28, 32, 38, 46],
  "10-50": [10, 12, 14, 16, 18, 21, 24, 28, 32, 36, 42, 50], "10-51": [10, 12, 14, 16, 18, 21, 24, 28, 33, 39, 45, 51],
  "10-52": [10, 12, 14, 16, 18, 21, 24, 28, 32, 36, 42, 52]
};
/* the keys are the ones of SETUPS (wheel and weight come from there) */
export const KINDS = {
  road: { label: "Strada", fronts: ["50/34", "52/36", "53/39", "50/37", "48/35", "46/33"], cas: ["11-28", "11-30", "11-32", "11-34", "11-36", "10-28", "10-30", "10-33", "10-36"] },
  gravel2x: { label: "Gravel, 2 corone", fronts: ["48/31", "46/30", "46/33", "43/30"], cas: ["11-34", "11-36", "10-33", "10-36"] },
  gravel1x: { label: "Monocorona", fronts: ["38", "40", "42", "44", "46"], cas: ["10-44", "10-45", "10-46", "10-50", "10-51", "10-52"] }
};
export const DEFAULT_BIKE = { kind: "road", front: "50/34", cas: "11-30" };
const FIRST = { road: ["50/34", "11-30"], gravel2x: ["48/31", "11-34"], gravel1x: ["40", "10-44"] };
export const RPM_OK = 60, RPM_LOW = 48, PUSH_KM = 4, PUSH_MAX = 1.15;   // in the middle of a climb: at most 15% above the steady power

/* "50/34" -> [50, 34], "40" -> [40]; "11-30" -> [11, 30]; null when it makes no sense (typed by hand under "Altro") */
export function readFront(s) {
  const m = /^\s*(\d{2})(?:\s*[/\-x]\s*(\d{2}))?\s*$/.exec(String(s || "")); if (!m) return null;
  const r = [+m[1], ...(m[2] ? [+m[2]] : [])].sort((a, b) => b - a);
  return r.every((x) => x >= 22 && x <= 62) && r[0] !== r[1] ? r : null;
}
export function readCassette(s) {
  const m = /^\s*(\d{1,2})\s*[/\-x]\s*(\d{2})\s*$/.exec(String(s || "")); if (!m) return null;
  const a = +m[1], b = +m[2]; return a >= 9 && a <= 16 && b >= 19 && b <= 60 && b > a ? [a, b] : null;
}
/* a bike that can be trusted, or null */
export function cleanBike(o) {
  if (!o || !KINDS[o.kind]) return null;
  const f = readFront(o.front), c = readCassette(o.cas);
  if (!f || !c || (o.kind === "gravel1x") !== (f.length === 1)) return null;
  return { kind: o.kind, front: f.join("/"), cas: c.join("-") };
}
export function firstBike(kind) { const [front, cas] = FIRST[kind] || FIRST.road; return { kind: KINDS[kind] ? kind : "road", front, cas }; }

const wheel = (b) => SETUPS[b.kind].wheel;
export function dev(f, r, w) { return +(f / r * w).toFixed(2); }
/* the easiest and the longest gear */
export function gearRange(b) {
  const f = readFront(b.front), c = readCassette(b.cas), w = wheel(b), s = f[f.length - 1];
  return { low: { f: s, r: c[1], dev: dev(s, c[1], w) }, high: { f: f[0], r: c[0], dev: dev(f[0], c[0], w) },
    rings: f.map((x) => ({ f: x, from: dev(x, c[1], w), to: dev(x, c[0], w) })) };
}
/* every cog on the small ring, the easiest first (the two ends when we do not know the cogs in between) */
export function ringLadder(b) {
  const c = readCassette(b.cas), s = readFront(b.front).pop();
  return (CASSETTES[b.cas] || c).slice().reverse().map((r) => ({ f: s, r, dev: dev(s, r, wheel(b)) }));
}

export function band(rpm) { return rpm >= RPM_OK ? "ok" : rpm >= RPM_LOW ? "mid" : "low"; }
/* the climb in one gear: { hard: { g, from, len, rpm }, kms: [{ a, b, g, rpm }], run, push }
   run = km in a row below 60 rpm around the hardest one; push = rpm there with the power of that shorter effort */
export function climbInGear(v, wkg, devM, { kind = "road", unpaved = false, riderKg = RIDER_KG } = {}) {
  const L = +v.distance_km || 0, hard = hardestStretch(v);
  if (!(L > 0) || !hard || !(devM > 0) || !(wkg > 0)) return null;
  const bikeKg = SETUPS[kind].bikeKg, crr = unpaved ? CRR.unpaved : kind === "road" ? CRR.paved : CRR.gravelBike, o = { riderKg, bikeKg, crr };
  const min = L * 1000 / holdSpeed(Math.max(+v.avgGradient || 0, 0.5), L * 1000, wkg, o) / 60;
  const steady = wkg * riderKg * powerFactor(min), rpm = (g, w = steady) => Math.round(speedAt(g, w, riderKg + bikeKg, crr) * 60 / devM);
  const kms = [];
  for (let a = 0; a < L - 0.3 || !kms.length; a++) {
    const b = L - (a + 1) < 0.3 ? L : a + 1, g = (eleAt(v, b) - eleAt(v, a)) / ((b - a) * 10);
    kms.push({ a, b, g: +g.toFixed(1), rpm: rpm(g) }); if (b === L) break;
  }
  const h = { ...hard, rpm: rpm(hard.g) };
  let i = kms.reduce((m, k, n) => (k.g > kms[m].g ? n : m), 0), j = i;
  while (i > 0 && kms[i - 1].rpm < RPM_OK) i--;
  while (j < kms.length - 1 && kms[j + 1].rpm < RPM_OK) j++;
  const run = h.rpm >= RPM_OK ? 0 : +Math.max(kms[j].b - kms[i].a, h.len).toFixed(1);
  const t = run * 1000 / holdSpeed(h.g, run * 1000, wkg, o) / 60;                   // minutes of the hard stretch
  const push = run && run <= PUSH_KM ? rpm(h.g, Math.min(wkg * riderKg * powerFactor(t), steady * PUSH_MAX)) : null;
  return { hard: h, kms, run, push, band: band(h.rpm) };
}

/* what to say: whole sentences, one label each for lib/i18n.mjs. Never "you cannot": how to ride it (Rick 29/12/2026) */
const it = (x, d = 1) => (+x).toFixed(d).replace(/[.,]0$/, "").replace(".", ",");
export function gearWords(x, g, wkg) {
  const at = it(x.hard.from), out = [`Nel chilometro più duro, al ${it(x.hard.g)}%, col ${g.f}×${g.r} fai ${x.hard.rpm} pedalate al minuto.`];
  if (x.band === "ok") return { title: "Giri bene", lines: out };
  if (x.push) out.push(`Il tratto sotto le ${RPM_OK} è lungo ${it(x.run)} km: se ci arrivi fresco e spingi di più, sali a circa ${x.push}.`);
  else out.push(`Sotto le ${RPM_OK} ci resti per ${it(x.run)} km: parti piano e tieni da parte le gambe.`);
  if (x.band === "low") out.push(wkg >= 3 ? (x.hard.from >= 1 ? `Con ${it(wkg)} W/kg ci si riesce, risparmiandosi prima del km ${at}.` : `Con ${it(wkg)} W/kg ci si riesce, ma il pezzo duro arriva subito.`)
    : "Con un rapporto più agile qui ti diverti di più.");
  return { title: x.band === "mid" ? "Dura, ma ci stai" : "Molto dura con questi rapporti", lines: out };
}

/* the gears to compare: the rider's own, the same ring with other cassettes, then what other bikes fit. The longest first */
export function gearLadder(b) {
  const own = gearRange(b).low, out = [{ ...own, own: true, label: "la tua" }], add = (f, r, kind, label) => {
    const d = dev(f, r, SETUPS[kind].wheel);
    if (!out.some((x) => Math.abs(x.dev - d) < 0.03)) out.push({ f, r, dev: d, kind, label });
  };
  const big = b.kind === "gravel1x" ? ["10-44", "10-51"] : ["11-30", "11-34", "11-36"];
  for (const c of big) add(own.f, readCassette(c)[1], b.kind, "cassetta " + c);
  if (b.kind === "road" && own.f > 34) add(34, 34, "road", "compact 50/34");
  if (b.kind === "gravel1x") add(34, 34, "road", "strada 50/34");
  if (b.kind !== "gravel2x") add(30, 36, "gravel2x", "gravel 46/30");
  if (b.kind !== "gravel1x") { add(40, 44, "gravel1x", "monocorona"); add(40, 51, "gravel1x", "monocorona"); }
  return out.sort((x, y) => y.dev - x.dev);
}
