/*
 * live.mjs - "Posizione in tempo reale" (Rick 30/12/2026): the rider sends a link, whoever opens it sees them on the map.
 * The position is encrypted on the phone (AES-GCM) and the key is only in the link, after the #, so it never reaches our
 * server: cf/live.js keeps one unreadable box, the last one, until the rider stops or the time chosen is over.
 * Pure (Web Crypto only), tested in test/v2-live.test.mjs.
 */
export const HOURS = [1, 3, 6];
export const SEND_MS = 15000, BEAT_MS = 60000, MOVE_M = 10, POLL_MS = 15000, OLD_MS = 150000;

const b64 = (u) => btoa(String.fromCharCode(...u)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const un64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
/* 128 random bits, 22 characters */
export function secret() { return b64(crypto.getRandomValues(new Uint8Array(16))); }
const aes = (key, use) => crypto.subtle.importKey("raw", un64(key), "AES-GCM", false, [use]);
export async function seal(key, o) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), box = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aes(key, "encrypt"), new TextEncoder().encode(JSON.stringify(o))));
  return b64(iv) + "." + b64(box);
}
/* null when the key is not the right one or the box was touched */
export async function unseal(key, s) {
  try { const [iv, box] = String(s).split("."); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: un64(iv) }, await aes(key, "decrypt"), un64(box)))); } catch { return null; }
}

/* #/live/<id>.<key> */
export function liveHash(id, key) { return "#/live/" + id + "." + key; }
export function parseLiveHash(h) { const m = /^#\/live\/([\w-]{22})\.([\w-]{22})$/.exec(String(h || "")); return m ? { id: m[1], key: m[2] } : null; }

/* what leaves the phone: five decimals (a metre), nothing else about it */
export function packFix(p, name = "", now = Date.now()) {
  return { la: +(+p.lat).toFixed(5), lo: +(+p.lon).toFixed(5), ac: Math.round(p.acc || 0), v: p.speed > 0 ? +(+p.speed).toFixed(1) : 0, n: String(name || "").trim().slice(0, 24), t: now };
}
export function goodFix(o) { return !!o && Math.abs(o.la) <= 90 && Math.abs(o.lo) <= 180 && Number.isFinite(o.la) && Number.isFinite(o.lo) && Number.isFinite(o.t); }

const metres = (a, b) => { const r = Math.PI / 180, k = Math.cos(a.la * r); return Math.hypot((a.la - b.la) * 110540, (a.lo - b.lo) * 111320 * k); };
/* moving: every 15 s; standing still: once a minute, so the others know the phone is alive */
export function dueToSend(last, now) { return !last || now.t - last.t >= BEAT_MS || (now.t - last.t >= SEND_MS && metres(last, now) >= MOVE_M); }

/* seconds since the last position -> { n, unit } for the words of the page; under 20 s it is "now" */
export function ageOf(t, now = Date.now()) {
  const s = Math.max(0, Math.round((now - t) / 1000));
  return s < 20 ? { n: 0, unit: "now" } : s < 90 ? { n: Math.round(s / 10) * 10, unit: "s" } : s < 5400 ? { n: Math.round(s / 60), unit: "min" } : { n: Math.round(s / 3600), unit: "h" };
}
