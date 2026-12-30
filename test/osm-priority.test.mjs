import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pendingTargets, nextTarget } from "../scripts/osm_priority.mjs";

const meta = { "a.json": { target: "spain-nord", builtAt: "2026-10-31" }, "b.json": { target: "spain-sud", builtAt: "2026-11-04" }, "c.json": { target: "france-alps", builtAt: "2026-11-03" } };
test("a target is pending until it is rebuilt on or after 'since'", () => {
  assert.deepEqual(pendingTargets({ since: "2026-11-03", targets: ["spain-nord", "spain-sud", "france-alps", "slovenia"] }, meta), ["spain-nord", "slovenia"]);
});
test("unknown targets are skipped when the menu is given; no queue -> nothing", () => {
  assert.deepEqual(pendingTargets({ since: "2026-11-03", targets: ["spain-nord", "nowhere"] }, meta, ["spain-nord"]), ["spain-nord"]);
  assert.deepEqual(pendingTargets(null, meta), []);
  assert.deepEqual(pendingTargets({ since: "ieri", targets: ["spain-nord"] }, meta), []);
});
test("every target of data/osm_priority.json exists in the osm-expand menu", () => {
  const q = JSON.parse(readFileSync(new URL("../data/osm_priority.json", import.meta.url), "utf8"));
  const menu = [...readFileSync(new URL("../.github/workflows/osm-expand.yml", import.meta.url), "utf8").matchAll(/^ {10}- ([a-z][a-z0-9-]+)/gm)].map((m) => m[1]);
  for (const t of q.targets) assert.ok(menu.includes(t), t);
});

test("next target (Rick 14/11/2026: zones never built or months old): priority queue, then never built, then the stalest", () => {
  const T = ["spain-nord", "spain-sud", "france-alps", "slovenia", "iceland", "taiwan"];
  const m = { "a.json": { target: "spain-nord", builtAt: "2026-11-10" }, "b.json": { target: "spain-sud", builtAt: "2026-09-01" },
    "c.json": { target: "france-alps", builtAt: "2026-11-12" }, "d.json": { target: "slovenia", builtAt: "2026-08-23" } };
  const q = { since: "2026-11-11", targets: ["spain-nord", "france-alps"] };
  assert.equal(nextTarget(T, q, m, 0), "spain-nord", "the priority queue first");
  assert.equal(nextTarget(T, null, m, 0), "iceland", "then the zones never built, in menu order");
  assert.equal(nextTarget(T, null, m, 3), "taiwan", "one tick in 4 rotates among them: a zone that keeps failing cannot block the rest");
  const all = { ...m, "e.json": { target: "iceland", builtAt: "2026-11-01" }, "f.json": { target: "taiwan", builtAt: "2026-10-01" } };
  assert.equal(nextTarget(T, null, all, 0), "slovenia", "then the stalest build");
  assert.equal(nextTarget(T, null, all, 4), "slovenia");
  assert.notEqual(nextTarget(T, null, all, 7), "slovenia", "and one tick in 4 one of the next stalest");
  assert.equal(nextTarget([], null, all, 0), null);
});

test("a zone whose last build failed goes to the end of its group (mexico OOM, 14/11/2026)", () => {
  const T = ["mexico-nord", "iceland", "taiwan", "slovenia"];
  const m = { "d.json": { target: "slovenia", builtAt: "2026-08-23" } };
  assert.equal(nextTarget(T, null, m, 0), "mexico-nord");
  assert.equal(nextTarget(T, null, m, 0, ["mexico-nord"]), "iceland", "the failed one waits");
  assert.equal(nextTarget(T, null, m, 0, ["mexico-nord", "iceland", "taiwan"]), "mexico-nord", "all failed: menu order again");
  const q = { since: "2026-11-11", targets: ["taiwan", "iceland"] };
  assert.equal(nextTarget(T, q, m, 0, ["taiwan"]), "iceland", "the priority queue too");
  const all = { ...m, "a.json": { target: "mexico-nord", builtAt: "2026-11-01" }, "b.json": { target: "iceland", builtAt: "2026-11-10" }, "c.json": { target: "taiwan", builtAt: "2026-11-12" } };
  assert.equal(nextTarget(T, null, all, 0, ["slovenia"]), "mexico-nord", "and the stalest builds");
});

test("a zone that keeps failing is skipped except one tick in 4 (brazil-sudeste, 17-22/12/2026: 25 ticks, nothing else built)", () => {
  const T = ["slovenia", "iceland", "brazil-sudeste"];
  const m = { "a.json": { target: "slovenia", builtAt: "2026-12-01" }, "b.json": { target: "iceland", builtAt: "2026-11-20" } };
  const q = { since: "2026-11-03", targets: ["slovenia", "brazil-sudeste"] };
  assert.equal(nextTarget(T, q, m, 0, ["brazil-sudeste"]), "brazil-sudeste", "without the stuck list: the last zone of the queue takes every tick");
  assert.equal(nextTarget(T, q, m, 0, ["brazil-sudeste"], ["brazil-sudeste"]), "iceland", "stuck: the round goes on with the stalest build");
  assert.equal(nextTarget(T, q, m, 4, ["brazil-sudeste"], ["brazil-sudeste"]), "iceland");
  assert.equal(nextTarget(T, q, m, 3, ["brazil-sudeste"], ["brazil-sudeste"]), "brazil-sudeste", "one tick in 4 retries it");
  assert.equal(nextTarget(["brazil-sudeste"], q, m, 0, ["brazil-sudeste"], ["brazil-sudeste"]), "brazil-sudeste", "every zone stuck: nothing is left out");
});

test("zones already built are left alone for 180 days; new ones and the queue still go (Rick 30/12/2026)", () => {
  const now = Date.parse("2026-12-30T00:00:00Z"), T = ["slovenia", "iceland", "eritrea"], o = { maxAgeDays: 180, now };
  const m = { "a.json": { target: "slovenia", builtAt: "2026-08-01" }, "b.json": { target: "iceland", builtAt: "2026-12-20" } };
  assert.equal(nextTarget(T, null, m, 0, [], [], o), "eritrea", "never built");
  const all = { ...m, "c.json": { target: "eritrea", builtAt: "2026-12-29" } };
  for (const i of [0, 3, 7]) assert.equal(nextTarget(T, null, all, i, [], [], o), null, "all recent: nothing to do");
  assert.equal(nextTarget(T, { since: "2026-12-30", targets: ["iceland"] }, all, 0, [], [], o), "iceland", "the queue asks for it");
  assert.equal(nextTarget(T, null, { ...all, "a.json": { target: "slovenia", builtAt: "2026-05-01" } }, 0, [], [], o), "slovenia", "older than 180 days");
  const rot = readFileSync(new URL("../.github/workflows/osm-rotate.yml", import.meta.url), "utf8");
  assert.match(rot, /if \[ -z "\$T" \]; then [^\n]*exit 0; fi/, "nothing to do is not an error");
});
