/*
 * legstore.mjs - the ridden stretches of a CicloViaggio kept on the device (IndexedDB), so that a trip opened again, or the page
 * loaded again, has its roads at once and asks brouter.de nothing. Only here, never sent anywhere. Everything fails quietly:
 * without storage (private mode) the stretch is simply asked again.
 */
const DB = "lr_legs", ST = "legs";
export const KEEP = 60, KEEP_DAYS = 30;
/* what goes away: older than KEEP_DAYS, then the oldest beyond KEEP. list = [{ k, t }] -> the keys */
export function toDrop(list, now = Date.now(), keep = KEEP, days = KEEP_DAYS) {
  const old = (x) => now - x.t > days * 864e5, ok = list.filter((x) => !old(x)).sort((a, b) => b.t - a.t);
  return [...list.filter(old), ...ok.slice(keep)].map((x) => x.k);
}
let db = null;
const open = () => db || (db = new Promise((ok) => {
  try {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(ST, { keyPath: "k" }).createIndex("t", "t");
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); }; r.onerror = r.onblocked = () => ok(null);
  } catch { ok(null); }
}));
const wrap = (rq) => new Promise((ok) => { rq.onsuccess = () => ok(rq.result); rq.onerror = () => ok(null); });
export async function getLeg(k) {
  try { const d = await open(); if (!d) return null; const x = await wrap(d.transaction(ST).objectStore(ST).get(k)); return x && Date.now() - x.t < KEEP_DAYS * 864e5 ? x.v : null; } catch { return null; }
}
export async function putLeg(k, v) {
  try {
    const d = await open(); if (!d) return;
    const s = d.transaction(ST, "readwrite").objectStore(ST); s.put({ k, t: Date.now(), v });
    const list = []; const c = s.index("t").openKeyCursor();
    c.onsuccess = () => { const x = c.result; if (x) { list.push({ k: x.primaryKey, t: x.key }); x.continue(); } else for (const y of toDrop(list)) s.delete(y); };
  } catch { /* no room or no storage */ }
}
