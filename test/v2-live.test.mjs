// "Posizione in tempo reale": what is encrypted, when it is sent, and what the server keeps (30/12/2026)
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { secret, seal, unseal, liveHash, parseLiveHash, packFix, goodFix, dueToSend, ageOf } from "../v2/lib/live.mjs";
import { handleLive, sqliteAsD1 } from "../cf/live.js";

test("only the key of the link opens the box, and the box says nothing", async () => {
  const key = secret(), fix = packFix({ lat: 46.5285123, lon: 10.4534567, acc: 7.6, speed: 5.55 }, "  Rick ", 1000);
  assert.deepEqual(fix, { la: 46.52851, lo: 10.45346, ac: 8, v: 5.5, n: "Rick", t: 1000 });
  const box = await seal(key, fix);
  assert.ok(!/Rick|46/.test(Buffer.from(box.split(".")[1], "base64url").toString("latin1")));
  assert.deepEqual(await unseal(key, box), fix);
  assert.equal(await unseal(secret(), box), null); assert.equal(await unseal(key, box.slice(0, -2) + "AA"), null); assert.equal(await unseal(key, "x"), null);
  assert.notEqual(await seal(key, fix), box, "the same position never looks the same twice");
  assert.ok(goodFix(fix)); assert.ok(!goodFix({ la: 91, lo: 0, t: 1 })); assert.ok(!goodFix(null));
});
test("the link: 128 bits of name, 128 bits of key, nothing else accepted", () => {
  const a = secret(), b = secret(); assert.match(a, /^[\w-]{22}$/); assert.notEqual(a, b);
  assert.deepEqual(parseLiveHash(liveHash(a, b)), { id: a, key: b });
  for (const h of ["#/live/", "#/live/" + a, "#/live/" + a + "." + b + "x", "#/p/46,10"]) assert.equal(parseLiveHash(h), null, h);
});
test("sending: every 15 s while moving, once a minute standing still", () => {
  const at = (t, d = 0) => ({ la: 46 + d, lo: 10, t });
  assert.ok(dueToSend(null, at(0))); assert.ok(!dueToSend(at(0), at(10000, 0.01)), "too soon");
  assert.ok(dueToSend(at(0), at(15000, 0.001))); assert.ok(!dueToSend(at(0), at(20000, 0.00001)), "one metre is not moving"); assert.ok(dueToSend(at(0), at(60000)));
  assert.deepEqual([5e3, 44e3, 125e3, 7.2e6].map((d) => ageOf(0, d)), [{ n: 0, unit: "now" }, { n: 40, unit: "s" }, { n: 2, unit: "min" }, { n: 2, unit: "h" }]);
});
test("the server: opens, replaces, refuses strangers, forgets on stop and on expiry", async () => {
  const sq = new DatabaseSync(":memory:"), env = { STATS_DB: sqliteAsD1(sq) }, id = secret(), t = secret(), T0 = 1e12;
  const d1 = await seal(secret(), packFix({ lat: 46, lon: 10 })), d2 = await seal(secret(), packFix({ lat: 47, lon: 10 }));
  const post = async (body, now, o = "https://locaride.app", k = id) => { const r = await handleLive(new Request("https://locaride.app/api/live/" + k, { method: "POST", headers: { Origin: o }, body: JSON.stringify(body) }), env, now); return [r.status, await r.json()]; };
  const get = async (now, k = id) => { const r = await handleLive(new Request("https://locaride.app/api/live/" + k), env, now); assert.equal(r.headers.get("Cache-Control"), "no-store"); return [r.status, await r.json()]; };
  assert.equal((await get(T0))[0], 404);
  assert.equal((await post({ t, d: d1 }, T0))[0], 404, "without a duration nothing opens");
  assert.equal((await post({ t, d: d1, h: 24 }, T0))[0], 404, "only 1, 3 or 6 hours");
  assert.deepEqual(await post({ t, d: d1, h: 1 }, T0), [200, { exp: T0 + 36e5 }]);
  assert.deepEqual(await get(T0 + 1), [200, { d: d1, at: T0, exp: T0 + 36e5 }]);
  assert.equal((await post({ t, d: d2 }, T0 + 2000))[0], 429, "at most one every 5 s");
  assert.equal((await post({ t: secret(), d: d2 }, T0 + 9000))[0], 403, "the write token is the rider's");
  assert.equal((await post({ t: secret(), stop: 1 }, T0 + 9000))[0], 403);
  assert.equal((await post({ t, d: d2, h: 6 }, T0 + 15000))[1].exp, T0 + 36e5, "a later message does not lengthen it");
  assert.equal((await get(T0 + 16000))[1].d, d2); assert.equal(sq.prepare("SELECT COUNT(*) AS n FROM live").get().n, 1, "one row, no history");
  assert.ok(!JSON.stringify(sq.prepare("SELECT * FROM live").get()).includes(t), "the token is stored as a hash");
  assert.equal((await get(T0 + 36e5))[0], 404, "over"); assert.equal(sq.prepare("SELECT COUNT(*) AS n FROM live").get().n, 0, "and deleted");
  assert.equal((await post({ t, d: d2 }, T0 + 36e5 + 1))[0], 404);
  const b = secret(); await post({ t, d: d1, h: 3 }, T0, undefined, b); assert.equal((await post({ t, stop: 1 }, T0 + 1000, undefined, b))[0], 200); assert.equal((await get(T0 + 2000, b))[0], 404);
  assert.equal((await post({ t, d: d1, h: 1 }, T0, "https://evil.example"))[0], 403);
  assert.equal((await post({ t, d: "<b>", h: 1 }, T0))[0], 400); assert.equal((await get(T0, "../x"))[0], 400);
  assert.equal((await handleLive(new Request("https://locaride.app/api/live/" + id), {}, T0)).status, 503, "a branch preview has no database");
});
