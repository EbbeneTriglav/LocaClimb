// scripts/discover_next.mjs: the rotation picks never-run regions first, then the oldest.
import { test } from "node:test";
import assert from "node:assert/strict";
import { pickNext, failedRecently, busyRegions, inFocus, due } from "../scripts/discover_next.mjs";
import { DISCOVER_REGIONS } from "../scripts/lib/discover.mjs";

test("only Europe is searched while the far zones are paused (Rick 24/12/2026)", () => {
  const on = Object.keys(DISCOVER_REGIONS).filter((id) => inFocus(id, DISCOVER_REGIONS[id]));
  for (const id of ["er", "lombardia", "italy-sud", "france-paca", "spain-nord", "spain-canarie", "austria", "belgium"]) assert.ok(on.includes(id), id);
  for (const id of ["canada-yukon", "oman-emirati", "usa-colorado", "japan-chubu", "reunion", "antille-francesi", "morocco"]) assert.ok(!on.includes(id), id);
  assert.ok(on.length > 40, `${on.length} zones`);
});

test("never-run regions first (catalogue order), then the oldest", () => {
  const regions = ["er", "liguria", "austria", "slovenia", "norway"];
  const last = { er: 300, liguria: 100, austria: 200, slovenia: 0 };
  assert.deepEqual(pickNext(regions, last, 2), ["slovenia", "norway"]);
  assert.deepEqual(pickNext(regions, { ...last, slovenia: 50, norway: 400 }, 2), ["slovenia", "liguria"]);
  assert.deepEqual(pickNext(regions, {}, 3), ["er", "liguria", "austria"]);
});

// 21/11/2026: usa-kentucky + usa-maine failed at every turn and blocked the whole rotation.
test("a region that failed in the last 3 days goes to the back; a later success clears it", () => {
  const now = Date.parse("2026-11-21T12:00:00Z"), h = (x) => new Date(now - x * 3600e3).toISOString();
  const jobs = [
    { name: "plan", conclusion: "success", completed_at: h(1) },
    { name: "discover (usa-kentucky)", conclusion: "failure", completed_at: h(4) },
    { name: "discover (usa-maine)", conclusion: "failure", completed_at: h(30) },
    { name: "discover (usa-maine)", conclusion: "success", completed_at: h(2) },
    { name: "discover (sweden)", conclusion: "failure", completed_at: h(100) },     // older than 3 days
    { name: "discover (peru)", conclusion: "cancelled", completed_at: h(1) }
  ];
  const failed = failedRecently(jobs, now);
  assert.deepEqual([...failed], ["usa-kentucky"]);
  const regions = ["usa-kentucky", "usa-maine", "sweden", "peru"];
  assert.deepEqual(pickNext(regions, {}, 2, failed), ["usa-maine", "sweden"]);
  assert.deepEqual(pickNext(["usa-kentucky"], {}, 2, failed), ["usa-kentucky"], "alone, a failed region still runs");
});

test("regions of a queued or running osm-discover are not picked again", () => {
  const runs = [
    { status: "in_progress", display_title: "osm-discover usa-kentucky,usa-maine" },
    { status: "queued", display_title: "osm-discover sweden" },
    { status: "completed", display_title: "osm-discover peru,chile" },
    { status: "in_progress", display_title: "OSM discover (salite senza passo)" }
  ];
  const busy = busyRegions(runs);
  assert.deepEqual([...busy].sort(), ["sweden", "usa-kentucky", "usa-maine"]);
  assert.deepEqual(pickNext(["usa-kentucky", "usa-maine", "sweden", "peru", "chile"], {}, 2, new Set(), busy), ["peru", "chile"]);
});

test("a new nation is searched once even if far; a searched zone waits 180 days (Rick 30/12/2026)", () => {
  const now = Date.parse("2026-12-30T00:00:00Z"), ago = (d) => now - d * 864e5, D = DISCOVER_REGIONS;
  assert.ok(due("eritrea", D.eritrea, 0, now), "far, never searched");
  assert.ok(!due("eritrea", D.eritrea, ago(400), now), "far, already searched: paused");
  assert.ok(!due("er", D.er, ago(16), now));
  assert.ok(due("er", D.er, ago(181), now));
});

test("a zone whose thresholds changed after its last search is searched again, once", () => {
  const D = DISCOVER_REGIONS, now = Date.parse("2027-01-02T00:00:00Z");
  assert.ok(due("belgium", D.belgium, Date.parse("2026-12-05T00:00:00Z"), now));
  assert.ok(!due("belgium", D.belgium, Date.parse("2027-01-01T02:00:00Z"), now));
});
