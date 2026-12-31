/* the one line of questions to brouter.de (v2/lib/brq.mjs), the terrain heights that stand in for it, the stretches kept on the device */
import { test } from "node:test"; import assert from "node:assert/strict";
import { makeLine, groupStops } from "../v2/lib/brq.mjs";
import { every, zoomFor, alongDem } from "../v2/lib/dem.mjs";
import { toDrop } from "../v2/lib/legstore.mjs";

const clock = () => { let t = 0; const w = []; return { now: () => t, later: (ms) => new Promise((r) => w.push([t + ms, r])), async run(to) { for (;;) { for (let i = 0; i < 20; i++) await null; w.sort((a, b) => a[0] - b[0]); if (!w.length || w[0][0] > to) { t = to; return; } const [x, r] = w.shift(); t = x; r(); } } }; };

test("never more than two at a time, the first stretches first", async () => {
  const c = clock(), line = makeLine({ now: c.now, later: c.later }), seen = []; let on = 0, top = 0;
  const ask = (n) => async () => { seen.push(n); top = Math.max(top, ++on); await c.later(100); on--; return { res: n }; };
  const all = [[3, "c"], [1, "a"], [2, "b"], [1, "a2"], [0, "giro"]].map(([prio, n]) => line(ask(n), { prio })); await c.run(5000);
  assert.deepEqual((await Promise.all(all)).map((x) => x.res), ["c", "a", "b", "a2", "giro"]); assert.equal(top, 2); assert.deepEqual(seen.slice(2), ["giro", "a2", "b"]);
});
test("a refusal stops the whole line, then the same question is asked again and nothing is lost", async () => {
  const c = clock(), waits = [], line = makeLine({ now: c.now, later: c.later, waits: [1000, 4000], onWait: (ms) => waits.push(ms) }); const at = []; let no = 3;
  const ask = (n) => async () => { at.push(c.now()); await c.later(50); return no-- > 0 ? { res: null, err: "Please, retry later!", status: 403 } : { res: n }; };
  const all = [1, 2, 3, 4].map((n) => line(ask(n), { patience: 60000 })); await c.run(60000);
  assert.deepEqual((await Promise.all(all)).map((x) => x.res), [1, 2, 3, 4]);
  assert.equal(at.filter((t) => t < 1000).length, 2, "nobody asks while it waits"); assert.deepEqual(waits.filter((x) => x), [1000, 4000], "two refused together = one wait, then a longer one"); assert.ok(at.filter((t) => t >= 1050 && t < 5050).length <= 1, "one at a time after a refusal");
});
test("who cannot wait gets an answer at once, who is not needed any more is not asked", async () => {
  const c = clock(), line = makeLine({ now: c.now, later: c.later, waits: [20000] }); let n = 0;
  const no = async () => { n++; return { res: null, status: 403, err: "x" }; }, giro = line(no, { patience: 15000 }), old = line(async () => { n += 100; return { res: 1 }; }, { stop: () => true });
  await c.run(100); assert.deepEqual(await giro, { res: null, err: "", busy: true }); await c.run(30000); assert.equal((await old).res, null); assert.equal(n, 1);
  const bad = await line(async () => { throw new Error("offline"); }); assert.deepEqual(bad, { res: null, err: "" });
});
test("the pieces of a long stretch: every cut point stays, no last piece alone", () => {
  const st = Array.from({ length: 12 }, (_, i) => i), g = groupStops(st, 5); assert.deepEqual(g, [[0, 1, 2, 3, 4, 5], [5, 6, 7, 8, 9, 10, 11]]);
  assert.deepEqual(groupStops([0, 1, 2], 5), [[0, 1, 2]]); assert.deepEqual(groupStops([0, 1], 5), [[0, 1]]); assert.deepEqual(groupStops(Array.from({ length: 48 }, (_, i) => i), 5).length, 10);
});
test("heights from the terrain: a hill of 400 m counts once, the noise does not, missing tiles are said", async () => {
  // the pixel colour of a height: the land rises with the longitude up to 11.1, then goes down
  const line = [[46, 11], [46, 11.2]], h = (lon) => 200 + 400 * (1 - Math.abs(lon - 11.1) / 0.1), px = (z, x, y) => { const d = new Uint8ClampedArray(256 * 256 * 4), n = 2 ** z * 256; for (let i = 0; i < 65536; i++) { const lon = (x * 256 + i % 256) / n * 360 - 180, v = h(lon) + (i % 2 ? 2 : -2) + 32768; d[i * 4] = v >> 8; d[i * 4 + 1] = v & 255; } return d; };
  const a = await alongDem(line, 15.4, async (z, x, y) => px(z, x, y)); assert.ok(Math.abs(a.gain - 400) < 25, "gain " + a.gain); assert.ok(a.track.length > 100); assert.ok(Math.abs(a.track[0][2] - 200) < 12); assert.deepEqual(a.track.at(-1).slice(0, 2), [46, 11.2]);
  assert.equal(await alongDem(line, 15.4, async () => null), null); assert.equal(await alongDem([[46, 11]], 0, async () => null), null);
  const e = every(line, 1); assert.ok(e.length === 17 && e[0] === line[0] && e.at(-1) === line[1]); assert.deepEqual([40, 300, 1800].map(zoomFor), [12, 11, 10]);
});
test("what leaves the device: the old ones, then the oldest beyond the limit", () => {
  const now = 1e12, l = [{ k: "a", t: now - 40 * 864e5 }, { k: "b", t: now - 5 }, { k: "c", t: now - 1 }, { k: "d", t: now - 9 }]; assert.deepEqual(toDrop(l, now, 2), ["a", "d"]); assert.deepEqual(toDrop(l.slice(1), now), []);
});
