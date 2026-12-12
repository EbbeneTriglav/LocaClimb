// Basemap watchdog (v2/lib/basewatch.mjs, 12/12/2026): on a slow network the map used to stay black for good,
// because the dark fallback replaced the style after 8 s of tiles still loading and never tried the real map again.
import { test } from "node:test";
import assert from "node:assert/strict";
import { watchBasemap } from "../v2/lib/basewatch.mjs";

// a fake MapLibre map: setStyle records the call, fire() emits an event to on/once listeners
function fakeMap() {
  const ls = {};
  const m = {
    styles: [],
    on(ev, f) { (ls[ev] ||= []).push({ f }); return m; },
    once(ev, f) { (ls[ev] ||= []).push({ f, once: true }); return m; },
    setStyle(s) { m.styles.push(s); },
    fire(ev) { const l = ls[ev] || []; ls[ev] = l.filter((x) => !x.once); l.forEach((x) => x.f()); },
  };
  return m;
}
// fake timers: run(ms) advances the clock and fires what is due
function fakeTimers() {
  let now = 0, q = [];
  return {
    setTimeout(f, ms) { q.push({ t: now + ms, f }); },
    run(ms) { const end = now + ms; for (;;) { q.sort((a, b) => a.t - b.t); const n = q[0]; if (!n || n.t > end) break; q.shift(); now = n.t; n.f(); } now = end; },
  };
}
const DARK = { id: "dark" }, REAL = { id: "real" };

test("a slow map whose style arrived is left alone: no dark fallback while the tiles are still loading", () => {
  const m = fakeMap(), t = fakeTimers();
  watchBasemap(m, { style: () => REAL, fallback: DARK, setTimeout: t.setTimeout });
  t.run(2000); m.fire("style.load");          // style in after 2 s, tiles keep loading (no "load" event yet)
  t.run(60000);
  assert.deepEqual(m.styles, []);
});

test("an unreachable style falls back to the dark ground, then the real map is tried again", () => {
  const m = fakeMap(), t = fakeTimers();
  const w = watchBasemap(m, { style: () => REAL, fallback: DARK, setTimeout: t.setTimeout, wait: 8000, retry: 30000 });
  t.run(8000);
  assert.deepEqual(m.styles, [DARK]);
  assert.equal(w.dark(), true);
  m.fire("style.load");                         // the dark style itself loads: it is not the basemap
  t.run(30000);
  assert.deepEqual(m.styles, [DARK, REAL]);    // retried
  m.fire("style.load");                         // this time the real map arrives
  assert.equal(w.dark(), false);
  t.run(300000);
  assert.deepEqual(m.styles, [DARK, REAL]);    // and stays
});

test("still unreachable: dark again, retried again with a longer pause", () => {
  const m = fakeMap(), t = fakeTimers();
  watchBasemap(m, { style: () => REAL, fallback: DARK, setTimeout: t.setTimeout, wait: 8000, retry: 30000 });
  t.run(8000 + 30000 + 8000);                   // fallback, retry, nothing in 8 s
  assert.deepEqual(m.styles, [DARK, REAL, DARK]);
  t.run(30000);
  assert.deepEqual(m.styles, [DARK, REAL, DARK]); // pause doubled: no retry yet at 30 s
  t.run(30000);
  assert.deepEqual(m.styles, [DARK, REAL, DARK, REAL]);
});

test("back online retries at once; a basemap the rider picks counts as the real map", () => {
  const m = fakeMap(), t = fakeTimers();
  const w = watchBasemap(m, { style: () => REAL, fallback: DARK, setTimeout: t.setTimeout, wait: 8000, retry: 30000 });
  t.run(8000);
  w.online();
  assert.deepEqual(m.styles, [DARK, REAL]);
  w.picked();                                   // setBase() of another map while in the fallback
  m.fire("style.load");
  assert.equal(w.dark(), false);
  w.online();
  assert.deepEqual(m.styles, [DARK, REAL]);    // nothing more to do
});
