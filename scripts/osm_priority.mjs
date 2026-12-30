/*
 * osm_priority.mjs - the priority queue of osm-rotate.yml (02/11/2026).
 * data/osm_priority.json = { "since": "YYYY-MM-DD", "note": "...", "targets": ["spain-nord", ...] }.
 * A target is still pending while the newest build of it (osm_regions_meta.json builtAt) is older
 * than "since". osm-rotate takes the pending targets first, in order (1 tick in 4 rotates among them,
 * so a failing zone cannot block the queue), then goes back
 * to its normal round of every zone. No state file: each osm-expand run writes builtAt itself.
 * CLI: node scripts/osm_priority.mjs  -> prints the pending targets, space separated.
 *      TARGETS="..." IDX=n FAILED="..." STUCK="..." node scripts/osm_priority.mjs --next  -> the zone osm-rotate builds now.
 */
import { readFileSync } from "node:fs";
import { dataPath } from "./lib/paths.mjs";

export function pendingTargets(queue, meta, known = null) {
  if (!queue || !Array.isArray(queue.targets) || !/^\d{4}-\d{2}-\d{2}$/.test(queue.since || "")) return [];
  const built = {};
  for (const v of Object.values(meta || {})) if (v && v.target && (!built[v.target] || v.builtAt > built[v.target])) built[v.target] = v.builtAt;
  return queue.targets.filter((t, i, a) => a.indexOf(t) === i && (!known || known.includes(t)) && !(built[t] && built[t] >= queue.since));
}

/* The zone osm-rotate builds next (14/11/2026, Rick: "non li vedo girare"). GitHub fires the scheduled runs only
   2-3 times a day of the 9 asked for, so a time-based round never reached half the menu (23 zones never built).
   Order: the priority queue, then the zones never built (in menu order), then the stalest build. One tick in 4
   (idx % 4 === 3) takes another one of the same group, so a zone that keeps failing cannot block the others.
   failed: the zones whose last osm-expand run failed (osm-rotate reads the last 3 days of runs). They go to the end
   of their group: mexico ran out of memory on every tick it got (14/11/2026) and held the head of "never built". */
/* stuck: the zones that failed 2+ times in the last 48 hours (osm-rotate's FAILREP). 17-22/12/2026: brazil-sudeste
   (out of memory in the build) was the last zone of the priority queue, a group of one, so "to the end of its group"
   changed nothing and it took all 25 ticks in 6 days: no other zone was rebuilt. A stuck zone now leaves the
   candidates, except one tick in 4 (idx % 4 === 3) when it is retried; if every zone is stuck, nothing is left out. */
/* maxAgeDays (30/12/2026, Rick: limit the rebuilds of the areas already done): the round of the stalest builds takes only
   zones older than this; nothing to do = null. What changes by hand still rebuilds its zone at once (osm_dirty.mjs). */
export const MAX_AGE_DAYS = 180;
export function nextTarget(targets, queue, meta, idx = 0, failed = [], stuck = [], { maxAgeDays = 0, now = Date.now() } = {}) {
  if (!targets || !targets.length) return null;
  const skip = new Set(idx % 4 === 3 ? [] : stuck || []);
  if (skip.size && targets.some((t) => !skip.has(t))) targets = targets.filter((t) => !skip.has(t));
  const bad = new Set(failed || []);
  const pick = (all, spread) => {
    const list = [...all.filter((t) => !bad.has(t)), ...all.filter((t) => bad.has(t))];
    return idx % 4 === 3 && list.length > 1 ? list[1 + (idx % Math.min(spread, list.length - 1))] : list[0];
  };
  const pending = pendingTargets(queue, meta, targets);
  if (pending.length) return pick(pending, pending.length);
  const built = {};
  for (const v of Object.values(meta || {})) if (v && v.target && (!built[v.target] || v.builtAt > built[v.target])) built[v.target] = v.builtAt;
  const never = targets.filter((t) => !built[t]);
  if (never.length) return pick(never, never.length);
  const limit = new Date(now - maxAgeDays * 864e5).toISOString();
  const stale = targets.filter((t) => !maxAgeDays || built[t] < limit).sort((a, b) => (built[a] < built[b] ? -1 : built[a] > built[b] ? 1 : targets.indexOf(a) - targets.indexOf(b)));
  return stale.length ? pick(stale, 8) : null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const read = (f, d) => { try { return JSON.parse(readFileSync(dataPath(f), "utf8")); } catch { return d; } };
  const known = process.env.TARGETS ? process.env.TARGETS.split(/\s+/).filter(Boolean) : null;
  const failed = (process.env.FAILED || "").split(/\s+/).filter(Boolean);
  const stuck = (process.env.STUCK || "").split(/\s+/).filter(Boolean);
  if (process.argv.includes("--next")) process.stdout.write(nextTarget(known || [], read("osm_priority.json", null), read("osm_regions_meta.json", {}), +(process.env.IDX || 0), failed, stuck, { maxAgeDays: MAX_AGE_DAYS }) || "");
  else process.stdout.write(pendingTargets(read("osm_priority.json", null), read("osm_regions_meta.json", {}), known).join(" "));
}
