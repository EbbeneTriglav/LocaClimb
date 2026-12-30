/*
 * Firestore rules check, on the official emulator (NOT part of "node --test test/*.test.mjs":
 * it needs Java and the Firestore emulator).
 *
 *   npm i --no-save firebase-tools@13 @firebase/rules-unit-testing@3 firebase@10
 *   npx firebase emulators:exec --only firestore --project demo-locaride "node test/firestore-rules.emu.mjs"
 *
 * with a firebase.json like {"firestore":{"rules":"firestore.rules"},"emulators":{"firestore":{"port":8085}}}.
 * Every case must print "ok"; exit code 1 otherwise.
 */
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import { doc, setDoc, getDoc, getDocs, writeBatch, addDoc, collection, updateDoc, deleteDoc, runTransaction } from "firebase/firestore";
const env = await initializeTestEnvironment({ projectId: "demo-locaride", firestore: { rules: readFileSync(new URL("../firestore.rules", import.meta.url), "utf8"), host: "127.0.0.1", port: 8085 } });
await env.withSecurityRulesDisabled(async (c) => { const db = c.firestore(); await setDoc(doc(db, "users/rick"), { role: "admin" }); await setDoc(doc(db, "users/tester"), { canPropose: true }); await setDoc(doc(db, "reports/r1"), { passId: "x", status: "new", uid: "anna" }); });
const anna = env.authenticatedContext("anna", { email_verified: true }).firestore();
const unver = env.authenticatedContext("bob", { email_verified: false }).firestore();
const rick = env.authenticatedContext("rick", { email_verified: true }).firestore();
const tester = env.authenticatedContext("tester", { email_verified: true }).firestore();
const anon = env.unauthenticatedContext().firestore();
const rep = (uid, extra = {}) => ({ passId: "mortirolo", passName: "Passo del Mortirolo", kind: "tracciato", text: "Da Mazzo passa da Grosio", uid, by: "Anna", ts: Date.now(), status: "new", app: "v2", ...extra });
let ok = 0, ko = 0;
const t = async (name, p) => { try { await p; ok++; console.log("ok  ", name); } catch (e) { ko++; console.log("FAIL", name, String(e).slice(0, 120)); } };
// reports
await t("report: v2 payload by signed-in user", assertSucceeds(addDoc(collection(anna, "reports"), rep("anna"))));
await t("report: also unverified email user", assertSucceeds(addDoc(collection(unver, "reports"), rep("bob"))));
await t("report: anonymous refused", assertFails(addDoc(collection(anon, "reports"), rep("anna"))));
await t("report: in someone else's name refused", assertFails(addDoc(collection(anna, "reports"), rep("rick"))));
await t("report: born closed refused", assertFails(addDoc(collection(anna, "reports"), rep("anna", { status: "done" }))));
await t("report: text too short refused", assertFails(addDoc(collection(anna, "reports"), rep("anna", { text: "no" }))));
await t("report: text too long refused", assertFails(addDoc(collection(anna, "reports"), rep("anna", { text: "x".repeat(1001) }))));
await t("report: extra field refused", assertFails(addDoc(collection(anna, "reports"), rep("anna", { role: "admin" }))));
await t("report: author cannot read", assertFails(getDoc(doc(anna, "reports/r1"))));
await t("report: author cannot edit", assertFails(updateDoc(doc(anna, "reports/r1"), { status: "done" })));
await t("report: admin reads", assertSucceeds(getDoc(doc(rick, "reports/r1"))));
await t("report: admin closes", assertSucceeds(updateDoc(doc(rick, "reports/r1"), { status: "done" })));
await t("report: admin deletes", assertSucceeds(deleteDoc(doc(rick, "reports/r1"))));
// unchanged parts still behave
await t("users: cannot make himself admin", assertFails(setDoc(doc(anna, "users/anna"), { role: "admin" })));
await t("users: own profile ok (create)", assertSucceeds(setDoc(doc(anna, "users/anna"), { name: "Anna" })));
await t("users: cannot add role later", assertFails(updateDoc(doc(anna, "users/anna"), { role: "admin" })));
await t("users: cannot add canPropose later", assertFails(setDoc(doc(anna, "users/anna"), { name: "Anna", canPropose: true })));
await t("users: profile update ok", assertSucceeds(updateDoc(doc(anna, "users/anna"), { name: "Anna B." })));
await t("users: own climbs ok", assertSucceeds(setDoc(doc(anna, "users/anna/climbs/stelvio"), { n: 1 })));
await t("users: own reviews ok", assertSucceeds(setDoc(doc(anna, "users/anna/reviews/stelvio"), { txt: "bella" })));
await t("users: others' subcollections refused", assertFails(getDoc(doc(anna, "users/rick/climbs/x"))));
await t("users: others' data refused", assertFails(getDoc(doc(anna, "users/rick"))));
// ratings: the vote and the sums in one transaction, as js/reviews.js and v2/lib/diary.mjs do
const vote = (db, uid, v) => runTransaction(db, async (tx) => {
  const pr = doc(db, "ratings/stelvio"), vr = doc(db, "ratings/stelvio/votes/" + uid);
  const vs = await tx.get(vr), ps = await tx.get(pr);
  const agg = ps.exists() ? ps.data() : { n: 0, eSum: 0, pSum: 0, tSum: 0, aSum: 0 }, old = vs.exists() ? vs.data() : null;
  if (old) { agg.eSum -= old.e; agg.pSum -= old.p; agg.tSum -= old.t; agg.aSum -= old.a; agg.n -= 1; }
  agg.eSum += v.e; agg.pSum += v.p; agg.tSum += v.t; agg.aSum += v.a; agg.n += 1;
  tx.set(pr, agg); tx.set(vr, { ...v, txt: v.txt || "", by: "Anna", ts: Date.now() });
});
await t("ratings: verified vote + sums in a transaction ok", assertSucceeds(vote(anna, "anna", { e: 5, p: 4, t: 3, a: 5 })));
await t("ratings: changing one's vote ok", assertSucceeds(vote(anna, "anna", { e: 4, p: 4, t: 3, a: 5 })));
await t("ratings: a second voter ok", assertSucceeds(vote(rick, "rick", { e: 2, p: 2, t: 2, a: 2 })));
await t("ratings: sums now n=2", (async () => { const d = (await getDoc(doc(anon, "ratings/stelvio"))).data(); if (d.n !== 2 || d.eSum !== 6) throw new Error(JSON.stringify(d)); })());
await t("ratings: rewriting the sums alone refused", assertFails(setDoc(doc(anna, "ratings/stelvio"), { n: 100, eSum: 500, pSum: 500, tSum: 500, aSum: 500 })));
await t("ratings: deleting the sums refused", assertFails(deleteDoc(doc(anna, "ratings/stelvio"))));
await t("ratings: score out of 1..5 refused", assertFails(vote(anna, "anna", { e: 9, p: 4, t: 3, a: 5 })));
await t("ratings: comment over 300 chars refused", assertFails(vote(anna, "anna", { e: 4, p: 4, t: 3, a: 5, txt: "x".repeat(301) })));
await t("ratings: extra field in a vote refused", assertFails(setDoc(doc(anna, "ratings/x/votes/anna"), { e: 1, p: 1, t: 1, a: 1, role: "admin" })));
await t("ratings: unverified vote refused", assertFails(setDoc(doc(unver, "ratings/stelvio/votes/bob"), { e: 5, p: 5, t: 5, a: 5 })));
await t("ratings: someone else's vote refused", assertFails(setDoc(doc(anna, "ratings/stelvio/votes/rick"), { e: 1, p: 1, t: 1, a: 1 })));
await t("ratings: public read", assertSucceeds(getDoc(doc(anon, "ratings/stelvio"))));
await t("proposals: tester pending ok", assertSucceeds(setDoc(doc(tester, "proposals/p1"), { uid: "tester", status: "pending", name: "Salita test", flat: [1, 2], km: 5 })));
await t("proposals: not a tester refused", assertFails(setDoc(doc(anna, "proposals/p2"), { uid: "anna", status: "pending", name: "Salita test", flat: [1, 2], km: 5 })));
await t("shared: public read", assertSucceeds(getDoc(doc(anon, "shared/x"))));
const ride = (o) => ({ owner: "anna", author: "Anna", name: "Giro del lago", stops: [], track: "abc", distKm: 40, ascent: 900, createdAt: 1, ...o });
await t("shared: verified owner creates", assertSucceeds(setDoc(doc(anna, "shared/s1"), ride())));
await t("shared: someone else's name refused", assertFails(setDoc(doc(anna, "shared/s2"), ride({ owner: "rick" }))));
await t("shared: extra field refused", assertFails(setDoc(doc(anna, "shared/s3"), ride({ html: "<script>" }))));
await t("shared: giant name refused", assertFails(setDoc(doc(anna, "shared/s4"), ride({ name: "x".repeat(121) }))));
await t("shared: giving it away refused", assertFails(updateDoc(doc(anna, "shared/s1"), { owner: "rick" })));
await t("shared: owner deletes", assertSucceeds(deleteDoc(doc(anna, "shared/s1"))));
await t("proposals: approve by tester refused", assertFails(updateDoc(doc(tester, "proposals/p1"), { status: "approved" })));
await t("proposals: admin approves", assertSucceeds(updateDoc(doc(rick, "proposals/p1"), { status: "approved" })));
await t("proposals: approved is public", assertSucceeds(getDoc(doc(anon, "proposals/p1"))));
// people: the public profile (30/12/2026)
const carl = env.authenticatedContext("carl", { email_verified: true }).firestore();
const card = (uid, o = {}) => ({ uid, t: 1, props: true, ...o });
const open = (db, uid, name, old = "", o = {}) => { const b = writeBatch(db); if (old) b.delete(doc(db, "people/" + old)); b.set(doc(db, "people/" + name), card(uid, o)); b.set(doc(db, "users/" + uid), { uname: name }, { merge: true }); return b.commit(); };
await t("people: opened with its username", assertSucceeds(open(anna, "anna", "anna.b")));
await t("people: anybody reads one", assertSucceeds(getDoc(doc(anon, "people/anna.b"))));
await t("people: nobody downloads the list", assertFails(getDocs(collection(anna, "people"))));
await t("people: a taken name refused", assertFails(open(carl, "carl", "anna.b")));
await t("people: without the name on users refused", assertFails(setDoc(doc(carl, "people/carl"), card("carl"))));
await t("people: unverified email refused", assertFails(open(unver, "bob", "bob.b")));
await t("people: reserved name refused", assertFails(open(carl, "carl", "admin")));
await t("people: bad name refused", assertFails(open(carl, "carl", "Carl B")));
await t("people: extra field refused", assertFails(open(carl, "carl", "carl.b", "", { email: "c@b.it" })));
await t("people: giant list refused", assertFails(open(carl, "carl", "carl.b", "", { done: "x".repeat(24001) })));
await t("people: in someone else's name refused", assertFails(open(carl, "rick", "carl.b")));
await t("people: a second name keeping the first refused", assertFails(open(anna, "anna", "anna.c")));
await t("people: dropping the name but not the profile refused", assertFails(updateDoc(doc(anna, "users/anna"), { uname: "" })));
await t("people: deleting the account document but not the profile refused", assertFails(deleteDoc(doc(anna, "users/anna"))));
await t("people: the other fields of users still free", assertSucceeds(updateDoc(doc(anna, "users/anna"), { bike: { kind: "road" } })));
await t("people: owner changes what is shown", assertSucceeds(setDoc(doc(anna, "people/anna.b"), card("anna", { props: false, area: "Bergamo" }))));
await t("people: someone else changes it refused", assertFails(setDoc(doc(carl, "people/anna.b"), card("carl"))));
await t("people: someone else deletes it refused", assertFails(deleteDoc(doc(carl, "people/anna.b"))));
await t("people: renamed in one write", assertSucceeds(open(anna, "anna", "anna.c", "anna.b")));
await t("people: the old name is free", assertSucceeds(open(carl, "carl", "anna.b")));
await t("people: the admin takes one down", assertSucceeds(deleteDoc(doc(rick, "people/anna.b"))));
await t("people: and its owner can pick another", assertSucceeds(open(carl, "carl", "carl.c")));
await t("people: private again", assertSucceeds((async () => { const b = writeBatch(anna); b.delete(doc(anna, "people/anna.c")); b.set(doc(anna, "users/anna"), { uname: "" }, { merge: true }); await b.commit(); })()));
await t("people: then the account document goes", assertSucceeds(deleteDoc(doc(anna, "users/anna"))));
await t("people: still no way to be admin", assertFails(setDoc(doc(anna, "users/anna"), { uname: "", role: "admin" })));
await env.cleanup();
console.log(`\n${ok} ok, ${ko} failed`);
process.exit(ko ? 1 : 0);
