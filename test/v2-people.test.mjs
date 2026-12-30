// the public profile: v2/lib/people.mjs and its rules (Rick 30/12/2026)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NAME_RE, RESERVED, MAX, cleanName, nameProblem, personHash, parsePersonHash, personDoc, packClimbs, readPerson, trimRide } from "../v2/lib/people.mjs";
import { havKm } from "../v2/lib/climb.mjs";
const rules = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");

test("usernames: what is typed, what is refused, the same limits as the database", () => {
  for (const [a, b] of [["@Rick", "rick"], ["Sara Bianchi", "sara.bianchi"], ["Joël_92!", "joel_92"], ["", ""]]) assert.equal(cleanName(a), b);
  for (const n of ["ab", ".rick", "x".repeat(21), "Rick", "a/b", "a@b.it", ""]) assert.ok(nameProblem(n), n);
  assert.ok(nameProblem("admin")); assert.equal(nameProblem("rick-86"), "");
  assert.equal(parsePersonHash(personHash("rick.86")), "rick.86"); assert.equal(parsePersonHash("#/u/@Rick"), "rick");
  for (const h of ["#/u/", "#/u/<b>", "#/u/%E0%A4%A", "#/s/rick", "#/u/a/b"]) assert.equal(parsePersonHash(h), null, h);
  assert.ok(rules.includes(NAME_RE.source), "the pattern in firestore.rules"); assert.deepEqual(/!\(n in \[([^\]]*)\]/.exec(rules)[1].replace(/'/g, "").split(", "), RESERVED);
  for (const k of ["area", "done", "rides", "bike"]) assert.ok(rules.includes(`textOk(d, '${k}', ${MAX[k]})`), k);
});
test("only what is switched on leaves the phone, and never a time, a date or an email", () => {
  const climbs = [{ passId: "stelvio", name: "Passo dello Stelvio", lastAt: "2026-07-01", efforts: [{ sec: 5400, date: "2026-07-01" }] }, { passId: "gavia", name: "Passo Gavia", dates: ["2026-08-01"] }, { passId: "gavia", name: "Passo Gavia" }];
  assert.deepEqual(personDoc({ uid: "u1", climbs, bike: "50/34, 11-34", now: 5 }), { uid: "u1", t: 5, props: false });
  const d = personDoc({ uid: "u1", area: "  Valle   Brembana ", on: { props: true, done: true, bike: true }, climbs, bike: "50/34, 11-34", rides: [{ s: "abc123def", n: "Giro", km: 41.6, up: 903.2, r: "r1", date: "2026" }], now: 5 });
  assert.equal(d.area, "Valle Brembana"); assert.deepEqual(JSON.parse(d.done), [["stelvio", "Passo dello Stelvio"], ["gavia", "Passo Gavia"]].sort((a, b) => a[1].localeCompare(b[1], "it")));
  assert.ok(!/2026|5400|sec|date|@/.test(JSON.stringify(d))); assert.deepEqual(Object.keys(d).sort(), ["area", "bike", "done", "props", "rides", "t", "uid"]);
  const many = Array.from({ length: 3000 }, (_, i) => ({ passId: "osm-" + i, name: "Salita numero " + i })); assert.ok(packClimbs(many).length <= MAX.done); assert.ok(JSON.parse(packClimbs(many)).length > 400);
  const p = readPerson("rick", d); assert.equal(p.done.length, 2); assert.equal(p.rides[0].km, 42); assert.ok(p.props && p.hasDone);
});
test("a strange document does no harm", () => {
  assert.equal(readPerson("x", null), null); assert.equal(readPerson("x", { t: 1 }), null);
  const p = readPerson("x", { uid: "u", area: 5, props: "yes", done: "{", rides: '[{"s":"<img>","n":"a"},{"s":"abcdef1","n":"ok","km":"x"},null]', bike: ["a"] });
  assert.deepEqual([p.area, p.props, p.done, p.bike, p.rides.length, p.rides[0].km], ["", false, [], "", 1, 0]);
});
test("a public ride does not start or end at home", () => {
  const line = (n, f) => Array.from({ length: n }, (_, i) => f(i)), out = line(400, (i) => [46 + i * 0.0005, 10, 500]);
  const far = (t, h) => Math.min(...t.map((q) => havKm(q[0], q[1], h[0], h[1]))), one = trimRide(out, [0, 1]);
  assert.ok(far(one.track, out[0]) >= 0.8 && far(one.track, out[399]) >= 1.5); assert.ok(one.km > 18 && one.km < 20.5);
  const loop = line(361, (i) => [46 + 0.05 * Math.sin(i * Math.PI / 180), 10 + 0.07 * (1 - Math.cos(i * Math.PI / 180)), 500]); assert.ok(far(trimRide(loop, [0.5, 0.2]).track, loop[0]) >= 0.8);
  const eight = [...loop, ...line(361, (i) => [46 - 0.08 * Math.sin(i * Math.PI / 180), 10 - 0.1 * (1 - Math.cos(i * Math.PI / 180)), 500])]; assert.ok(far(trimRide(eight, [0, 0]).track, loop[0]) >= 0.8, "home halfway too");
  assert.equal(trimRide(line(50, (i) => [46 + i * 0.0005, 10, 0])), null, "too short"); assert.equal(trimRide([]), null);
});
