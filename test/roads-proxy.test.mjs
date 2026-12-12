// /api/roads (cf/roads.js): street and trail names through our Worker, Origin-locked, coordinates only, cached
import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanPoints, roadsKey, handleRoads } from "../cf/roads.js";

const req = (body, { method = "POST", origin = "https://locaride.app" } = {}) =>
  new Request("https://locaride.app/api/roads", { method, headers: origin ? { Origin: origin } : {}, body: method === "POST" ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined });

test("roads: only 1-80 real coordinates are accepted, rounded to 5 decimals", () => {
  assert.deepEqual(cleanPoints({ points: [[46.0000049, "10.123456"]] }), [[46, 10.12346]]);
  assert.equal(cleanPoints({ points: [] }), null);
  assert.equal(cleanPoints({ points: Array(81).fill([46, 10]) }), null);
  assert.equal(cleanPoints({ points: [[46, "x"]] }), null);
  assert.equal(cleanPoints({ points: [[99, 10]] }), null);
  assert.equal(cleanPoints({ query: "[out:json];node;out;" }), null, "no free Overpass queries");
});

test("roads: same route, same cache key; another route, another key", async () => {
  const a = await roadsKey([[46, 10]]);
  assert.equal(a, await roadsKey([[46, 10]]));
  assert.notEqual(a, await roadsKey([[46, 10.00001]]));
  assert.match(a, /^https:\/\/locaride\.app\/api\/roads\?h=[0-9a-f]{64}$/);
});

test("roads: method, origin and body are checked before any upstream call", async () => {
  let called = 0;
  const f = async () => { called++; return { ok: true, text: async () => "{}" }; };
  assert.equal((await handleRoads(req(null, { method: "GET" }), null, f)).status, 405);
  assert.equal((await handleRoads(req({ points: [[46, 10]] }, { origin: "https://evil.example" }), null, f)).status, 403);
  assert.equal((await handleRoads(req({ points: [[46, 10]] }, { origin: null }), null, f)).status, 403);
  assert.equal((await handleRoads(req("x".repeat(9000)), null, f)).status, 413);
  assert.equal((await handleRoads(req("not json"), null, f)).status, 400);
  assert.equal(called, 0);
});

test("roads: the Worker builds the query itself and answers JSON; all mirrors busy -> 502", async () => {
  const bodies = [];
  const els = [{ type: "way", tags: { name: "Via Roma" }, geometry: [] }];
  const ok = async (url, o) => { bodies.push(decodeURIComponent(o.body)); return { ok: true, text: async () => JSON.stringify({ elements: els }) }; };
  const r = await handleRoads(req({ points: [[46, 10]] }, { origin: "https://beta.locaride.app" }), null, ok);
  assert.equal(r.status, 200);
  assert.deepEqual((await r.json()).elements, els);
  assert.match(r.headers.get("Cache-Control"), /max-age=2592000/);
  assert.match(bodies[0], /^data=\[out:json\]\[timeout:25\];\(way\(around:15,46\.00000,10\.00000\)/, "our own query, from the coordinates");
  const busy = async () => ({ ok: false, text: async () => "# 502 at capacity" });
  assert.equal((await handleRoads(req({ points: [[46, 10]] }), null, busy)).status, 502);
});
