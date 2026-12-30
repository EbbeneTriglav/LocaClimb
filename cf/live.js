/*
 * /api/live/<id> - "Posizione in tempo reale" (30/12/2026). The last position of a rider who chose to share it, encrypted on
 * the phone (v2/lib/live.mjs): the key is in the link after the # and never comes here, so nobody on this side can read it.
 *   POST {t: write token, d: box, h: hours}   first time: opens the sharing (1, 3 or 6 hours)
 *   POST {t, d}                               a new position replaces the old one (no history)
 *   POST {t, stop: 1}                         the row is deleted
 *   GET                                       {d, at, exp}, or 404 when stopped, over or never there
 * Stored: random id, hash of the write token, expiry, time, box. No IP, no user agent, no account. Same D1 database as the
 * anonymous counts (binding STATS_DB), its own table; without the binding (branch previews) it answers 503.
 */
export const ORIGINS = ["https://locaride.app", "https://beta.locaride.app"], ID = /^[\w-]{22}$/;   // cf/group.js uses these too
const BOX = /^[\w-]{16}\.[\w-]{22,700}$/, HOURS = [1, 3, 6], GAP_MS = 5000, MAX_ROWS = 5000;
const SCHEMA = "CREATE TABLE IF NOT EXISTS live (id TEXT PRIMARY KEY, tok TEXT NOT NULL, exp INTEGER NOT NULL, at INTEGER NOT NULL, d TEXT NOT NULL)";
let ready = false;

export const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
export async function sha(s) { return [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join(""); }

export async function handleLive(request, env, now = Date.now()) {
  const db = env.STATS_DB, id = new URL(request.url).pathname.slice("/api/live/".length);
  if (!ID.test(id)) return json({ error: "bad id" }, 400);
  if (request.method !== "GET" && request.method !== "POST") return json({ error: "method" }, 405);
  const post = request.method === "POST"; let b = null;
  if (post) {
    if (!(env.LIVE_ORIGINS || ORIGINS).includes(request.headers.get("Origin") || "")) return json({ error: "origin" }, 403);
    const text = await request.text(); if (text.length > 1200) return json({ error: "too large" }, 413);
    try { b = JSON.parse(text); } catch { /* below */ }
    if (!b || !ID.test(b.t || "") || (!b.stop && !BOX.test(b.d || ""))) return json({ error: "bad request" }, 400);
  }
  if (!db) return json({ error: "not available" }, 503);
  if (!ready) { await db.prepare(SCHEMA).run(); ready = true; }
  const row = await db.prepare("SELECT tok, exp, at, d FROM live WHERE id = ?1").bind(id).first();
  const over = row && row.exp <= now;
  if (over) await db.prepare("DELETE FROM live WHERE exp <= ?1").bind(now).run();
  if (!post) return row && !over ? json({ d: row.d, at: row.at, exp: row.exp }) : json({ error: "over" }, 404);
  const tok = await sha(b.t);
  if (row && row.tok !== tok) return json({ error: "not yours" }, 403);
  if (b.stop) { await db.prepare("DELETE FROM live WHERE id = ?1 AND tok = ?2").bind(id, tok).run(); return json({ ok: 1 }); }
  if (row && !over) {
    if (now - row.at < GAP_MS) return json({ error: "slow down" }, 429);
    await db.prepare("UPDATE live SET at = ?1, d = ?2 WHERE id = ?3").bind(now, b.d, id).run();
    return json({ exp: row.exp });
  }
  if (over || !HOURS.includes(b.h)) return json({ error: "over" }, 404);                 // a finished sharing never starts again by itself
  await db.prepare("DELETE FROM live WHERE exp <= ?1").bind(now).run();                   // every new sharing sweeps the finished ones
  const n = await db.prepare("SELECT COUNT(*) AS n FROM live").first();
  if (n && n.n >= MAX_ROWS) return json({ error: "full" }, 503);
  const exp = now + b.h * 36e5;
  await db.prepare("INSERT INTO live (id, tok, exp, at, d) VALUES (?1, ?2, ?3, ?4, ?5)").bind(id, tok, exp, now, b.d).run();
  return json({ exp });
}
/* D1's shape over node:sqlite: the tests and scripts/serve.mjs run the same SQL */
export function sqliteAsD1(sq) {
  const st = (sql, args = []) => ({ bind: (...a) => st(sql, a), first: async () => sq.prepare(sql).get(...args) || null, run: async () => sq.prepare(sql).run(...args), all: async () => ({ results: sq.prepare(sql).all(...args) }) });
  return { prepare: (sql) => st(sql) };
}
