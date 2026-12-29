/*
 * find.mjs - one search box for everything LocaRide knows (Rick 24/12/2026): climbs, recommended rides, events.
 * Places come from Nominatim (app.mjs). Pure, tested in test/v2-find.test.mjs.
 *
 * Words can come in any order and be cut short ("grap mon" finds Monte Grappa); accents and case do not count.
 * A word that names a kind picks the kind instead of being looked for: "giri garda", "eventi giugno".
 */
export const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const words = (s) => fold(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

const KIND = {
  giri: new Set(["giro", "giri", "anello", "anelli", "itinerario", "itinerari", "percorso", "percorsi", "ride", "rides", "loop", "route", "routes", "ruta", "rutas", "vuelta"]),
  eventi: new Set(["evento", "eventi", "gara", "gare", "event", "events", "race", "races", "eventos", "carrera", "carreras"]),
  salite: new Set(["salita", "salite", "climb", "climbs", "subida", "subidas"])
};
const SMALL = new Set("di da del della dello dei degli delle de d il lo la le i gli l el los las in a al alla e ed y and the of to per con su".split(" "));

/* the words to look for in each kind, and the kind the rider named (null = all) */
export function readQuery(q) {
  const all = words(q), real = all.filter((w) => !SMALL.has(w)), ts = real.length ? real : all;
  const kind = Object.keys(KIND).find((k) => ts.some((w) => KIND[k].has(w))) || null;
  const plain = ts.filter((w) => !Object.values(KIND).some((s) => s.has(w)));
  return {
    kind,
    salite: plain, giri: plain,
    eventi: ts.filter((w) => !KIND.eventi.has(w))        // "giro" stays: the Giro d'Italia is an event
  };
}

const LEAD = (n) => n.replace(/^(?:(?:la|il|lo|le|the|el|los|las|i|gli|l) )+/, "");   // "La Stelvio Santini" starts with "stelvio"
/* how well the words match a name (and, less, the words around it): 0 = no match */
function score(ts, name, extra = "") {
  if (!ts.length) return 1;
  const n = " " + name, q = ts.join(" ");
  const starts = (h, w) => h.includes(" " + w);
  if (name === q) return 100;
  if (ts.every((w) => starts(n, w))) return (LEAD(name).startsWith(ts[0]) ? 80 : 60) - Math.min(15, Math.max(0, name.length - q.length) / 4);
  if (ts.every((w) => w.length >= 3 && name.includes(w))) return 35;
  const x = " " + extra;
  return extra && ts.every((w) => starts(n, w) || starts(x, w)) ? 20 : 0;
}
const flat = (s) => words(s).join(" ");
/* in the name word by word, inside its words, only around it: finer differences do not reorder the groups */
const band = (s) => (s >= 45 ? 2 : s >= 30 ? 1 : 0);

const MONTHS = ["gennaio january enero", "febbraio february febrero", "marzo march", "aprile april abril", "maggio may mayo", "giugno june junio",
  "luglio july julio", "agosto august", "settembre september septiembre", "ottobre october octubre", "novembre november noviembre", "dicembre december diciembre"];
const TYPE_WORDS = { granfondo: "granfondo gran fondo marcha cicloturistica", bikeday: "bike day solo bici strada strade chiusa chiuse closed road", chiusura: "strada strade chiusa chiuse closed road", gara: "corsa gara professionisti professionistica pro", randonnee: "randonnee rando brevetto audax", evento: "evento bikepacking ultracycling" };

/* climbs: [{ id, name, difficulty, curated, q }] in memory -> best first. The name is folded once and kept (_f). */
export function findClimbs(ts, climbs, limit = 5) {
  const out = [];
  if (!ts.length) return { list: out, total: 0, top: 0 };
  for (const c of climbs) {
    if (c._f === undefined || c._fn !== c.name) { c._fn = c.name; c._f = flat(c.name); }
    if (!ts.every((w) => c._f.includes(w))) continue;
    const s = score(ts, c._f);
    if (s) out.push({ c, s: s + (c.curated ? 30 : 0) + (c.q ? -10 : (c.difficulty || 0) / 2) });
  }
  out.sort((a, b) => b.s - a.s || String(a.c.name).localeCompare(String(b.c.name)));
  return { list: out.slice(0, limit).map((x) => x.c), total: out.length, top: out.length ? out[0].s : 0 };
}

/* rides: the giri the app shows; over: giro id -> names of the climbs it rides over; season: those in season first */
export function findRides(ts, giri, { over = null, season = "", limit = 3 } = {}) {
  const out = [];
  for (const g of giri || []) {
    const s = score(ts, flat(g.nome), flat([g.regione, g.partenza, ...(g.passaggi || []).map((p) => (typeof p === "string" ? p : p && p.nome) || ""), g.tipo, ...((over && over.get(g.id)) || [])].join(" ")));
    if (s) out.push({ g, s: s + (season && g.calcolo && g.calcolo.stagioni && g.calcolo.stagioni[season] ? 6 : 0) });
  }
  out.sort((a, b) => b.s - a.s || (a.g.calcolo?.km || 0) - (b.g.calcolo?.km || 0));
  return { list: out.slice(0, limit).map((x) => x.g), total: out.length, top: out.length ? out[0].s : 0 };
}

/* events: only those still to come (the caller filters); the nearest date first among equals; nameOf(climb id) */
export function findEvents(ts, evs, { nameOf = null, limit = 3 } = {}) {
  const out = [];
  for (const e of evs || []) {
    const extra = [e.where, TYPE_WORDS[e.type], MONTHS[+e.date.slice(5, 7) - 1], e.date.slice(0, 4), ...((nameOf && (e.climbs || []).map(nameOf)) || [])].filter(Boolean).join(" ");
    const s = score(ts, flat(e.name), flat(extra));
    if (s) out.push({ e, s });
  }
  const fine = (s) => (s >= 63 ? 3 : band(s));       // the name starts with it: before the series that only contains it
  out.sort((a, b) => fine(b.s) - fine(a.s) || a.e.date.localeCompare(b.e.date));
  return { list: out.slice(0, limit).map((x) => x.e), total: out.length, top: out.length ? Math.max(...out.map((x) => x.s)) : 0 };
}

/* the groups to show, the best answer first; the kind the rider named always leads.
   more: the group shown whole ("Mostra tutti") */
export function findAll(q, { climbs = [], giri = [], eventi = [], over = null, season = "", nameOf = null } = {}, more = "") {
  if (fold(q).trim().length < 2) return [];
  const r = readQuery(q), n = (k, few) => (more === k ? 40 : r.kind === k ? few + 3 : few);
  const g = [
    { k: "salite", ...findClimbs(r.salite, climbs, n("salite", 5)), prior: 4 },
    { k: "giri", ...(r.giri.length || r.kind === "giri" ? findRides(r.giri, giri, { over, season, limit: n("giri", 3) }) : { list: [], total: 0, top: 0 }), prior: 2 },
    { k: "eventi", ...(r.eventi.length || r.kind === "eventi" ? findEvents(r.eventi, eventi, { nameOf, limit: n("eventi", 3) }) : { list: [], total: 0, top: 0 }), prior: 0 }
  ];
  return g.filter((x) => x.list.length)
    .sort((a, b) => (b.k === r.kind) - (a.k === r.kind) || band(b.top) - band(a.top) || b.prior - a.prior)
    .map(({ k, list, total }) => ({ k, list, total }));
}

/* a typo on a phone keyboard: the closest known word, one slip in short words, two in long ones; null when none is close */
export function closestWord(w, vocab) {
  if (w.length < 4) return null;
  const max = w.length >= 8 ? 2 : 1;
  let best = null, bd = max + 1;
  for (const v of vocab) {
    if (Math.abs(v.length - w.length) > max || (bd === 1 && v[0] !== w[0])) continue;
    const d = slips(w, v, bd - 1);
    if (d < bd) { bd = d; best = v; if (d === 0) break; }
  }
  return best;
}
/* Levenshtein with two swapped letters counted once, given up past max */
function slips(a, b, max) {
  let p2 = null, p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i]; let lo = i;
    for (let j = 1; j <= b.length; j++) {
      let x = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) x = Math.min(x, p2[j - 2] + 1);
      c.push(x); if (x < lo) lo = x;
    }
    if (lo > max) return max + 1;
    p2 = p; p = c;
  }
  return p[b.length];
}
/* "strelvio" -> "stelvio": the query with its unknown words replaced, or null when nothing better is known */
export function didYouMean(q, vocab) {
  const ts = readQuery(q).eventi, fixed = ts.map((w) => (vocab.has(w) ? w : closestWord(w, vocab) || w));
  return fixed.some((w, i) => w !== ts[i]) ? fixed.join(" ") : null;
}
export function vocabulary(lists) {
  const v = new Set();
  for (const l of lists) for (const n of l) for (const w of words(n)) if (w.length >= 4) v.add(w);
  return v;
}
