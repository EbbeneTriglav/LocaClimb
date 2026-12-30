// back to the track instead of a new route (Rick 30/12/2026, his test at Bormio): v2/lib/nav.mjs joinAt, joinLine, hintsOnTrack
import { test } from "node:test";
import assert from "node:assert/strict";
import { cumKm, joinAt, joinLine, hintsOnTrack, maneuvers } from "../v2/lib/nav.mjs";
import { rideDoc, readHints, decodeTrack } from "../v2/lib/route.mjs";
import { linkDoor, androidLink, doorHash, DOOR_MS } from "../v2/lib/install.mjs";
import { readFileSync } from "node:fs";
// a loop of 40 km: 10 km north, 10 east, 10 south, 10 west
const D = 10 / 111.2, E = D / Math.cos(46 * Math.PI / 180), side = (n, f) => Array.from({ length: n }, (_, i) => f(i / n));
const loop = [...side(100, (x) => [46 + D * x, 10, 500]), ...side(100, (x) => [46 + D, 10 + E * x, 600]), ...side(100, (x) => [46 + D * (1 - x), 10 + E, 700]), ...side(101, (x) => [46, 10 + E * (1 - x), 600]).slice(0, 101), [46, 10, 500]], c = cumKm(loop);
const at = (lat, lon) => ({ lat, lon });

test("near the start but not on it: to the start, not 5 km further on", () => {
  assert.equal(joinAt(loop, c, at(46.004, 9.985)), 0); assert.equal(joinAt(loop, c, at(46, 10 + E * 0.12)), 0, "next to the last kilometre of the loop: still the start");
  const i = joinAt(loop, c, at(46 + D + 0.01, 10 + E)); assert.ok(Math.abs(c[i] - 20) < 1, "far from the start, next to km 20: from there " + c[i]);
});
test("off the track halfway: the nearest point ahead, never behind", () => {
  const i = joinAt(loop, c, at(46 + D * 0.5, 10.01), { on: true, along: 5 }); assert.ok(c[i] >= 5 && c[i] < 5.3);
  assert.ok(c[joinAt(loop, c, at(46 + D * 0.2, 10.001), { on: true, along: 5 })] >= 5); assert.equal(joinAt(loop, c, at(46, 10), { on: true, along: c[c.length - 1] + 1 }), loop.length - 1);
});
test("the way, then the track as it was, with the turns of both", () => {
  const way = { track: [[46.01, 9.98, 400], [46.005, 9.99, 420], [46, 10, 500]], hints: [[1, 2, 0, 5, -90], [2, 5, 0, 0, 90]] }, base = { track: loop, hints: [[50, 5, 0, 0, 90], [100, 5, 0, 0, 90]] };
  const a = joinLine(way, base, 0), b = joinLine(way, base, 60);
  assert.equal(a.track.length, 3 + loop.length); assert.deepEqual(a.hints.map((h) => h[0]), [1, 53, 103]); assert.deepEqual(a.track[103], loop[100]); assert.deepEqual(b.hints.map((h) => h[0]), [1, 43]); assert.deepEqual(b.track[43], loop[100]);
});
test("turns for a track that has none: at their own kilometre, only where the route is on the track", () => {
  const route = loop.slice(0, 200), hints = [[30, 11, 0, 0, 180], [100, 5, 0, 0, 90]]; assert.deepEqual(hintsOnTrack(loop, c, route, hints).map((h) => h.slice(0, 2)), [[100, 5]], "no U-turns");
  assert.deepEqual(hintsOnTrack(loop, c, loop.slice(150, 260), [[50, 5, 0, 0, 90]], c[150]).map((h) => h[0]), [200], "a route that starts at km 15");
  const other = [...loop.slice(0, 60), ...side(60, (x) => [loop[60][0], 10 - E * 0.3 * x, 500])]; assert.deepEqual(hintsOnTrack(loop, c, other, [[60, 2, 0, 0, -90]]), [], "the route leaves the track there");
  // 5 km north, right for 3 km, back the same way: the corner is a right turn going and a left one coming back
  const go = [...side(50, (x) => [46 + D * 0.5 * x, 10]), ...side(30, (x) => [46 + D * 0.5, 10 + E * 0.3 * x]), [46 + D * 0.5, 10 + E * 0.3]], trip = [...go, ...go.slice(0, -1).reverse()], tc = cumKm(trip), back = trip.length - 1 - 50;
  assert.deepEqual(hintsOnTrack(trip, tc, trip, [[back, 2, 0, 0, -90]]).map((h) => h.slice(0, 2)), [[back, 2]], "not on the way out"); assert.deepEqual(hintsOnTrack(trip, tc, trip, [[50, 5, 0, 0, 90], [back, 2, 0, 0, -90]]).map((h) => h[0]), [50, back]);
});
test("a saved ride keeps its turns", () => {
  const d = rideDoc("x", [], loop, 40, 900, 1, [[100, 5, 0, 33, 90.4], [200, 13, 2, 0, -12]]), t = decodeTrack(d.track), h = readHints(d.hints, t.length);
  assert.equal(typeof d.hints, "string"); assert.deepEqual(h, [[100, 5, 0, 0, 90], [200, 13, 2, 0, -12]]); assert.equal(maneuvers(h, t.length)[1].exit, 2);
  assert.ok(!("hints" in rideDoc("x", [], loop, 40, 900, 1))); assert.deepEqual(readHints(undefined, 9), []); assert.deepEqual(readHints("a,b;9,1,1,1;1,2,0,5", 9), [[1, 2, 0, 0, 5]]);
  const long = Array.from({ length: 20000 }, (_, i) => [45 + i * 1e-4, 10, 100]), dl = rideDoc("x", [], long, 200, 0, 1, [[10000, 2, 0, 0, 5]]), tl = decodeTrack(dl.track), hl = readHints(dl.hints, tl.length); assert.ok(Math.abs(tl[hl[0][0]][0] - long[10000][0]) < 1e-3);
});
test("a group link on a phone: which way into the app", () => {
  const A = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36", I = "Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 Version/19.1 Mobile Safari/604.1";
  assert.deepEqual(linkDoor({ ua: A, standalone: true }), { k: "app" }); assert.deepEqual(linkDoor({ ua: "Mozilla/5.0 (Windows NT 10.0) Chrome/143" }), { k: "app" });
  assert.equal(linkDoor({ ua: A }).k, "install"); assert.equal(linkDoor({ ua: A, prompt: true }).prompt, true); assert.equal(linkDoor({ ua: A, installed: true }).k, "open");
  assert.deepEqual([linkDoor({ ua: A + " Telegram-Android/12.1" }).k, linkDoor({ ua: A, telegram: true }).k, linkDoor({ ua: I + " Instagram 400" }).ios, linkDoor({ ua: I }).k], ["inapp", "inapp", true, "ios"]);
  const u = "https://locaride.app/#/gruppo/abc.def", x = androidLink(u), y = androidLink(u, true); assert.equal(x, "intent://locaride.app/#/gruppo/abc.def#Intent;scheme=https;action=android.intent.action.VIEW;end"); assert.match(y, /package=com\.android\.chrome;S\.browser_fallback_url=https%3A%2F%2Flocaride\.app%2F%23%2Fgruppo%2Fabc\.def;end$/);
  const h = "#/gruppo/" + "a".repeat(22) + "." + "b".repeat(22); assert.equal(doorHash({ h, t: 1000 }, 2000), h); assert.equal(doorHash({ h, t: 0 }, DOOR_MS + 1), null); assert.equal(doorHash({ h: "#/s/x", t: 0 }, 1), null); assert.equal(doorHash(null), null);
  const m = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8")); assert.equal(m.related_applications[0].platform, "webapp"); assert.equal(m.prefer_related_applications, false);
});
