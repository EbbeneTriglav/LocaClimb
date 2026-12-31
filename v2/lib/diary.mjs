/*
 * diary.mjs - "Le tue salite": the climbs the rider actually did (users/{uid}/climbs, written by
 * the classic app from GPX/FIT/zip imports - js/myclimbs.js). Same origin as the classic app, so
 * the Firebase session is shared: signed in there = signed in here.
 * Uses the firebase "compat" globals loaded by v2/index.html (same versions as the classic app).
 */
const FIREBASE_CONFIG = { apiKey: "AIzaSyB96EFYEWv1fvWdsHScZA_VCJiQcud7sAg", authDomain: "locaride-ce1ad.firebaseapp.com", projectId: "locaride-ce1ad", storageBucket: "locaride-ce1ad.firebasestorage.app", messagingSenderId: "723776991350", appId: "1:723776991350:web:21b21900ab15ada61c2f57" };
let fb = null;
/* App Check (reCAPTCHA Enterprise, key in Google Cloud "Fraud Defense"): proves to Firestore that a request
   comes from this app, not from a script reusing the public API key. Only on the real domain - the key is
   bound to locaride.app (elsewhere it would only fail). Same key in js/state.js (classic app).
   It must be a score-based reCAPTCHA Enterprise key (Cloud "Fraud Defense", no secret key): a classic
   v3 key (with a secret) makes the invisible widget fail and every token request ends in recaptcha-error. */
export const APPCHECK_KEY = "6LexOwwuAAAAAI51qWcpeSN4rLQ15xvEF4hwd-YD";
/* Where Firebase runs (07/11/2026, before making App Check mandatory): half of the Firestore requests came
   without a token - the e2e tests on localhost, local runs, beta.locaride.app, branch previews. Once App Check
   is enforced they would all fail anyway, so:
   - "prod": locaride.app and beta.locaride.app -> Firebase with App Check (the reCAPTCHA key covers the subdomain);
   - "dev": any other host, only if localStorage lr_dev_firebase = "1" -> Firebase with an App Check DEBUG token
     (printed in the console once: register it in Firebase -> App Check -> Gestisci token di debug);
   - "off": any other host by default -> no Firebase at all (no login, no ratings): tests and previews stay
     out of the App Check numbers and never touch the real database. */
export const FB_HOSTS = ["locaride.app", "beta.locaride.app"];
export function fbMode(hostname, devFlag) { return FB_HOSTS.includes(hostname) ? "prod" : devFlag ? "dev" : "off"; }
function devFlag() { try { return globalThis.localStorage?.getItem("lr_dev_firebase") === "1"; } catch { return false; } }
function appCheck(f, mode) {
  if (!f.appCheck) return;
  if (mode === "dev") globalThis.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
  try { f.appCheck().activate(new f.appCheck.ReCaptchaEnterpriseProvider(APPCHECK_KEY), true); } catch { /* already active */ }
}

function init() {
  if (fb) return fb;
  const f = globalThis.firebase, mode = fbMode(globalThis.location?.hostname, devFlag());
  if (!f || mode === "off") return null;
  try { if (!f.apps.length) { f.initializeApp(FIREBASE_CONFIG); appCheck(f, mode); } fb = { auth: f.auth(), db: f.firestore(), f }; } catch { return null; }
  return fb;
}

/* resolves with the current user (or null) once Firebase has restored the session */
export function currentUser() {
  const x = init();
  if (!x) return Promise.resolve(null);
  return new Promise((res) => { const off = x.auth.onAuthStateChanged((u) => { off(); res(u); }); });
}

/* every change of the signed-in user (sign in, sign out, session restored); returns the unsubscribe */
export function onUser(cb) { const x = init(); return x ? x.auth.onAuthStateChanged(cb) : () => {}; }

export async function signIn() {
  const x = init();
  if (!x) throw new Error("Accesso non disponibile");
  const prov = new x.f.auth.GoogleAuthProvider();
  try { return (await x.auth.signInWithPopup(prov)).user; }
  catch (e) {
    if (e && /popup/.test(e.code || "")) { await x.auth.signInWithRedirect(prov); return null; }
    throw e;
  }
}

export async function loadClimbs(uid) {
  const x = init();
  const qs = await x.db.collection("users").doc(uid).collection("climbs").get();
  const out = [];
  qs.forEach((d) => out.push({ ...d.data(), _doc: d.id }));
  return out;
}

/* pure: totals for the header */
export function diaryStats(list) {
  let efforts = 0, top = null, gain = 0;
  for (const d of list) {
    efforts += (d.efforts && d.efforts.length) || (d.dates || []).length;
    if (!top || (d.elevation || 0) > (top.elevation || 0)) top = d;
    gain += ((d.best && d.best.gain) || 0) * ((d.dates || []).length || 1);
  }
  return { climbs: list.length, efforts, top, gain: Math.round(gain) };
}

/* pure: best time of a climb across its sides -> { side, sec, date } | null */
export function bestOf(d) {
  const bt = d && d.bestTime;
  if (!bt) return null;
  let best = null;
  for (const [side, b] of Object.entries(bt)) {
    const t = b.moving || b.sec;
    if (t > 0 && (!best || t < best.sec)) best = { side, sec: t, date: b.date };
  }
  return best;
}

export function dur(sec) {
  sec = Math.round(sec || 0);
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60, p = (x) => String(x).padStart(2, "0");
  return h ? `${h}:${p(m)}:${p(s)}` : `${m}:${p(s)}`;
}

/* community ratings of a climb (ratings/{id}, written by the classic app): averages 1..5 */
export async function loadRatings(id) {
  const x = init();
  if (!x) return null;
  const d = await x.db.collection("ratings").doc(String(id)).get();
  return ratingSummary(d.exists ? d.data() : null);
}
export function ratingSummary(a) {
  const n = (a && a.n) || 0, av = (s) => (n ? (a[s] || 0) / n : 0);
  const axes = [["Emozione", av("eSum")], ["Paesaggio", av("pSum")], ["Traffico", av("tSum")], ["Asfalto", av("aSum")]];
  return { n, overall: n ? axes.reduce((t, x) => t + x[1], 0) / 4 : 0, axes };
}

/* ---------------------------------------------------------------- account (as the classic app) */
export async function signInEmail(email, pw) { const x = init(); if (!x) throw new Error("Accesso non disponibile"); return (await x.auth.signInWithEmailAndPassword(email, pw)).user; }
export async function signUpEmail(email, pw, name) {
  const x = init(); if (!x) throw new Error("Accesso non disponibile");
  const cr = await x.auth.createUserWithEmailAndPassword(email, pw);
  if (name) await cr.user.updateProfile({ displayName: name }).catch(() => {});
  await cr.user.sendEmailVerification().catch(() => {});
  return cr.user;
}
export async function resetPassword(email) { const x = init(); if (!x) throw new Error("Accesso non disponibile"); await x.auth.sendPasswordResetEmail(email); }
export async function signOut() { const x = init(); if (x) await x.auth.signOut(); }
/* Firebase error -> Italian sentence (the codes the classic app handles too) */
export function authError(e) {
  const c = (e && e.code) || "";
  return ({ "auth/invalid-email": "Indirizzo email non valido.", "auth/user-not-found": "Nessun account con questa email.",
    "auth/wrong-password": "Password sbagliata.", "auth/invalid-credential": "Email o password sbagliate.",
    "auth/email-already-in-use": "Esiste già un account con questa email: accedi.", "auth/weak-password": "Password troppo corta: almeno 6 caratteri.",
    "auth/too-many-requests": "Troppi tentativi: riprova tra qualche minuto.", "auth/popup-closed-by-user": "Finestra di accesso chiusa." })[c]
    || (e && e.message) || "Accesso non riuscito.";
}

/* ---------------------------------------------------------------- votes and comments */
export const REV_MAX = 300;
/* same documents and transaction as js/reviews.js: ratings/{id} keeps the sums, votes/{uid} the vote */
export async function submitVote(pid, passName, v, user) {
  const x = init(); if (!x || !user) throw new Error("Accedi per votare");
  const txt = String(v.txt || "").trim().slice(0, REV_MAX);
  const passRef = x.db.collection("ratings").doc(String(pid)), voteRef = passRef.collection("votes").doc(user.uid);
  await x.db.runTransaction(async (tx) => {
    const vs = await tx.get(voteRef), ps = await tx.get(passRef);
    const agg = ps.exists ? ps.data() : { n: 0, eSum: 0, pSum: 0, tSum: 0, aSum: 0 }, old = vs.exists ? vs.data() : null;
    if (old) { agg.eSum -= old.e; agg.pSum -= old.p; agg.tSum -= old.t; agg.aSum -= old.a; agg.n -= 1; }
    agg.eSum += v.e; agg.pSum += v.p; agg.tSum += v.t; agg.aSum += v.a; agg.n += 1;
    tx.set(passRef, agg);
    tx.set(voteRef, { e: v.e, p: v.p, t: v.t, a: v.a, txt, by: user.displayName || "", ts: Date.now() });
  });
  x.db.collection("users").doc(user.uid).collection("reviews").doc(String(pid))
    .set({ passId: String(pid), passName, txt, e: v.e, p: v.p, t: v.t, a: v.a, ts: Date.now() }).catch(() => {});
}
export async function myVote(pid, user) {
  const x = init(); if (!x || !user) return null;
  const d = await x.db.collection("ratings").doc(String(pid)).collection("votes").doc(user.uid).get();
  return d.exists ? d.data() : null;
}
export async function recentComments(pid, n = 5) {
  const x = init(); if (!x) return [];
  const qs = await x.db.collection("ratings").doc(String(pid)).collection("votes").orderBy("ts", "desc").limit(20).get();
  const out = []; qs.forEach((d) => { const o = d.data(); if (o.txt) out.push(o); });
  return out.slice(0, n);
}

/* ---------------------------------------------------------------- reports ("segnala") */
/* Writes reports/{auto}: the classic app's "Segnala informazione" never sent anything.
   Needs the reports block of firestore.rules (published by Rick in the Firebase console). */
export async function sendReport(pid, passName, kind, text, user) {
  const x = init(); if (!x || !user) throw new Error("Accedi per segnalare");
  const t = String(text || "").trim().slice(0, 1000);
  if (t.length < 5) throw new Error("Scrivi cosa non va (almeno qualche parola).");
  await x.db.collection("reports").add({ passId: String(pid), passName: String(passName || ""), kind: String(kind || "altro"), text: t, uid: user.uid, by: user.displayName || user.email || "", ts: Date.now(), status: "new", app: "v2" });
}

/* ---------------------------------------------------------------- saved rides (users/{uid}/routes, as js/myrides.js) */
export async function saveRoute(user, doc) {
  const x = init(); if (!x || !user) throw new Error("Accedi per salvare il giro");
  return (await x.db.collection("users").doc(user.uid).collection("routes").add(doc)).id;
}
export async function listRoutes(uid) {
  const x = init(); if (!x) return [];
  const qs = await x.db.collection("users").doc(uid).collection("routes").orderBy("savedAt", "desc").limit(100).get();
  const out = []; qs.forEach((d) => out.push({ ...d.data(), id: d.id }));
  return out;
}
export async function deleteRoute(uid, id) { const x = init(); if (x) await x.db.collection("users").doc(uid).collection("routes").doc(id).delete(); }

/* ---------------------------------------------------------------- saved trips (users/{uid}/trips: tripDoc in lib/trip.mjs).
   Private like the rides: the rules' users/{uid}/{coll}. With an id the same trip is written again */
const tripsOf = (x, uid) => x.db.collection("users").doc(uid).collection("trips");
export async function saveTrip(user, doc, id = null) {
  const x = init(); if (!x || !user) throw new Error("Accedi per salvare il CicloViaggio");
  if (id) { await tripsOf(x, user.uid).doc(id).set(doc); return id; }
  return (await tripsOf(x, user.uid).add(doc)).id;
}
export async function listTrips(uid) {
  const x = init(); if (!x) return [];
  const qs = await tripsOf(x, uid).orderBy("savedAt", "desc").limit(100).get(), out = [];
  qs.forEach((d) => out.push({ ...d.data(), id: d.id }));
  return out;
}
export async function deleteTrip(uid, id) { const x = init(); if (x) await tripsOf(x, uid).doc(id).delete(); }

/* ---------------------------------------------------------------- climb proposals (as js/contribute.js) */
export async function whoAmI(user) {
  const x = init(); if (!x || !user) return null;
  const d = await x.db.collection("users").doc(user.uid).get().catch(() => null);
  const o = (d && d.exists && d.data()) || {};
  return { uid: user.uid, canPropose: !!o.canPropose, admin: o.role === "admin" };
}
/* the rider's bike (lib/bike.mjs) on users/{uid}: the same on the phone and on the computer */
export async function saveBikeCloud(user, bike) { const x = init(); if (x && user) await x.db.collection("users").doc(user.uid).set({ bike }, { merge: true }); }
export async function loadBikeCloud(user) {
  const x = init(); if (!x || !user) return null;
  const d = await x.db.collection("users").doc(user.uid).get();
  return (d.exists && d.data().bike) || null;
}
export async function sendProposal(doc) { const x = init(); if (!x) throw new Error("Accesso non disponibile"); return (await x.db.collection("proposals").add(doc)).id; }
export async function myProposals(uid) {
  const x = init(); if (!x) return [];
  const qs = await x.db.collection("proposals").where("uid", "==", uid).limit(100).get();
  const out = []; qs.forEach((d) => out.push({ ...d.data(), id: d.id }));
  return out.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}
export async function withdrawProposal(id) { const x = init(); if (x) await x.db.collection("proposals").doc(id).delete(); }
/* approved proposals, readable by anyone (firestore.rules): the app draws them (lib/proposals.mjs) */
export async function approvedProposals() {
  const x = init(); if (!x) return [];
  const qs = await x.db.collection("proposals").where("status", "==", "approved").limit(300).get();
  const out = []; qs.forEach((d) => out.push({ ...d.data(), id: d.id }));
  return out;
}
export async function pendingProposals() {
  const x = init(); if (!x) return [];
  const qs = await x.db.collection("proposals").where("status", "==", "pending").limit(50).get();
  const out = []; qs.forEach((d) => out.push({ ...d.data(), id: d.id }));
  return out.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
}
export async function reviewProposal(id, approve, note, reviewer) {
  const x = init(); if (!x) return;
  await x.db.collection("proposals").doc(id).update(approve ? { status: "approved", reviewedAt: Date.now(), reviewedBy: reviewer.uid }
    : { status: "rejected", reviewNote: String(note || "").slice(0, 300), reviewedAt: Date.now(), reviewedBy: reviewer.uid });
}

/* ---------------------------------------------------------------- the public profile (lib/people.mjs, firestore.rules people) */
export async function getPerson(name) { const x = init(); if (!x) return null; const d = await x.db.collection("people").doc(name).get(); return d.exists ? d.data() : null; }
/* my username, or "" while the profile is private */
export async function myPersonName(user) { const x = init(); if (!x || !user) return ""; const d = await x.db.collection("users").doc(user.uid).get(); return (d.exists && d.data().uname) || ""; }
/* open, change, rename: all or nothing. old = the name before ("" the first time) */
export async function savePerson(user, name, doc, old = "") {
  const x = init(); if (!x || !user) throw new Error("Accedi per aprire il profilo");
  if (name !== old) { const d = await getPerson(name); if (d && d.uid !== user.uid) throw new Error("Questo nome è già preso: provane un altro."); }
  const b = x.db.batch(), P = x.db.collection("people");
  if (old && old !== name) b.delete(P.doc(old));
  b.set(P.doc(name), doc); if (old !== name) b.set(x.db.collection("users").doc(user.uid), { uname: name }, { merge: true });
  await b.commit();
}
/* private again: the document and the public copies of the rides go, the name is free */
export async function closePerson(user, name, rides = []) {
  const x = init(); if (!x || !user || !name) return;
  const b = x.db.batch(); b.delete(x.db.collection("people").doc(name)); b.set(x.db.collection("users").doc(user.uid), { uname: "" }, { merge: true });
  for (const r of rides) b.delete(x.db.collection("shared").doc(r.s));
  await b.commit();
}
export async function shareRide(user, author, doc) { const x = init(); if (!x || !user) throw new Error("Accedi"); return (await x.db.collection("shared").add({ owner: user.uid, author, ...doc, createdAt: Date.now() })).id; }
export async function unshareRide(id) { const x = init(); if (x) await x.db.collection("shared").doc(id).delete(); }
export async function getShared(id) { const x = init(); if (!x) return null; const d = await x.db.collection("shared").doc(id).get(); return d.exists ? d.data() : null; }
export async function approvedOf(uid) {
  const x = init(); if (!x) return [];
  const qs = await x.db.collection("proposals").where("uid", "==", uid).where("status", "==", "approved").limit(100).get();
  const out = []; qs.forEach((d) => out.push({ ...d.data(), id: d.id })); return out;
}
