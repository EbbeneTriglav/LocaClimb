/*
 * /api/group/<id> - "Segui il Gruppetto" (Rick 30/12/2026): up to 10 riders on one map, for one ride. Same idea as
 * cf/live.js: everything readable (names, positions, the route) is encrypted on the phones with the key of the link, after
 * the #, so nobody on this side can read it.
 *   POST {t, d: box, s: start, h: 6|12}   the organiser opens the group: name + route; it lives until s + h hours
 *   POST {m, k: token, d: box}            a rider's last position replaces the one before; the answer is the whole group,
 *                                         so sending and looking are ONE request
 *   POST {m, k, stop: 1}                  the rider leaves: his row is deleted
 *   POST {t, end: 1}                      the organiser closes the group: everything is deleted
 *   GET  [?all=1]                         the riders (and with ?all=1 the name and the route); 404 when over or never there
 * Positions are taken only from EARLY before the start: a link sent the evening before must not show where people live.
 * Stored: random ids, hashes of the tokens, times, boxes, a slot number 0-9 (the colour). No IP, no account, no history.
 */
import { ID, ORIGINS, json, sha } from "./live.js";
export const MAX_RIDERS = 10, HOURS = [6, 12], EARLY = 36e5, AHEAD = 3 * 864e5;
const BOX = /^[\w-]{16}\.[\w-]{22,900}$/, BIG = /^[\w-]{16}\.[\w-]{22,60000}$/, GAP_MS = 5000, MAX_GROUPS = 500, GONE = 36e5;
const SCHEMA = ["CREATE TABLE IF NOT EXISTS grp (id TEXT PRIMARY KEY, tok TEXT NOT NULL, s INTEGER NOT NULL, exp INTEGER NOT NULL, d TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS grpm (g TEXT NOT NULL, m TEXT NOT NULL, tok TEXT NOT NULL, no INTEGER NOT NULL, at INTEGER NOT NULL, d TEXT NOT NULL, PRIMARY KEY (g, m), UNIQUE (g, no))"];
let ready = false;

export async function handleGroup(request, env, now = Date.now()) {
  const db = env.STATS_DB, url = new URL(request.url), id = url.pathname.slice("/api/group/".length);
  if (!ID.test(id)) return json({ error: "bad id" }, 400);
  if (request.method !== "GET" && request.method !== "POST") return json({ error: "method" }, 405);
  const post = request.method === "POST"; let b = null;
  if (post) {
    if (!(env.LIVE_ORIGINS || ORIGINS).includes(request.headers.get("Origin") || "")) return json({ error: "origin" }, 403);
    const text = await request.text(); if (text.length > 61000) return json({ error: "too large" }, 413);
    try { b = JSON.parse(text); } catch { /* below */ }
    const rider = b && ID.test(b.m || "") && ID.test(b.k || "") && (b.stop || BOX.test(b.d || "")), org = b && ID.test(b.t || "") && (b.end || BIG.test(b.d || ""));
    if (!rider && !org) return json({ error: "bad request" }, 400);
  }
  if (!db) return json({ error: "not available" }, 503);
  if (!ready) { for (const q of SCHEMA) await db.prepare(q).run(); ready = true; }
  const all = !post && url.searchParams.get("all") === "1";
  const g = await db.prepare(`SELECT tok, s, exp${all ? ", d" : ""} FROM grp WHERE id = ?1`).bind(id).first(), over = !!g && g.exp <= now;
  const riders = async () => ((await db.prepare("SELECT m, no, at, d FROM grpm WHERE g = ?1 ORDER BY no").bind(id).all()).results || []).map((r) => ({ m: r.m, no: r.no, at: r.at, d: r.d }));
  const group = async () => json({ s: g.s, exp: g.exp, now, ...(all ? { d: g.d } : {}), riders: await riders() });
  if (over) await sweep(db, now);
  if (!post) return g && !over ? group() : json({ error: "over" }, 404);

  if (b.t) {                                                                              // the organiser
    const tok = await sha(b.t);
    if (g && !over) {
      if (g.tok !== tok) return json({ error: "not yours" }, 403);
      if (!b.end) return json({ s: g.s, exp: g.exp });
      await db.prepare("DELETE FROM grpm WHERE g = ?1").bind(id).run(); await db.prepare("DELETE FROM grp WHERE id = ?1").bind(id).run();
      return json({ ok: 1 });
    }
    if (over || b.end) return json({ error: "over" }, 404);
    if (!HOURS.includes(b.h) || !Number.isFinite(b.s) || b.s > now + AHEAD) return json({ error: "bad request" }, 400);
    await sweep(db, now);
    const n = await db.prepare("SELECT COUNT(*) AS n FROM grp").first(); if (n && n.n >= MAX_GROUPS) return json({ error: "full" }, 503);
    const s = Math.round(Math.max(now, b.s)), exp = s + b.h * 36e5;
    await db.prepare("INSERT INTO grp (id, tok, s, exp, d) VALUES (?1, ?2, ?3, ?4, ?5)").bind(id, tok, s, exp, b.d).run();
    return json({ s, exp });
  }

  if (!g || over) return json({ error: "over" }, 404);                                    // a rider
  const tok = await sha(b.k), me = await db.prepare("SELECT tok, at FROM grpm WHERE g = ?1 AND m = ?2").bind(id, b.m).first();
  if (me && me.tok !== tok) return json({ error: "not yours" }, 403);
  if (b.stop) { await db.prepare("DELETE FROM grpm WHERE g = ?1 AND m = ?2 AND tok = ?3").bind(id, b.m, tok).run(); return json({ ok: 1 }); }
  if (now < g.s - EARLY) return json({ error: "early", s: g.s }, 425);
  if (me) {
    if (now - me.at < GAP_MS) return json({ error: "slow down" }, 429);
    await db.prepare("UPDATE grpm SET at = ?1, d = ?2 WHERE g = ?3 AND m = ?4").bind(now, b.d, id, b.m).run();
    return group();
  }
  let used = (await riders()).map((r) => ({ no: r.no, at: r.at, m: r.m }));
  if (used.length >= MAX_RIDERS) {                                                         // a phone silent for an hour leaves its place
    const old = used.filter((r) => now - r.at > GONE).sort((x, y) => x.at - y.at)[0]; if (!old) return json({ error: "full" }, 409);
    await db.prepare("DELETE FROM grpm WHERE g = ?1 AND m = ?2").bind(id, old.m).run(); used = used.filter((r) => r !== old);
  }
  const no = Array.from({ length: MAX_RIDERS }, (_, i) => i).find((i) => !used.some((r) => r.no === i));
  try { await db.prepare("INSERT INTO grpm (g, m, tok, no, at, d) VALUES (?1, ?2, ?3, ?4, ?5, ?6)").bind(id, b.m, tok, no, now, b.d).run(); }
  catch { return json({ error: "again" }, 429); }                                         // two riders took the same place together: the phone asks again
  return group();
}
async function sweep(db, now) {
  await db.prepare("DELETE FROM grpm WHERE g IN (SELECT id FROM grp WHERE exp <= ?1)").bind(now).run();
  await db.prepare("DELETE FROM grp WHERE exp <= ?1").bind(now).run();
}
