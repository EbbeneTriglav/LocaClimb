/*
 * install.mjs - "LocaRide sul telefono": which install path this browser offers, and when to suggest it.
 * Pure: the page passes in what it sees (standalone, the captured beforeinstallprompt, user agent).
 *   prompt   Chrome/Edge/Samsung offered the install dialog (beforeinstallprompt): one tap
 *   ios      Safari on iPhone/iPad: no install API, the user adds it from the Share sheet
 *   menu     a Chromium browser that did not offer the dialog (already installed, or not yet eligible):
 *            the browser menu still has "Installa app" / "Apri app"
 *   none     installed and running as an app, or a browser that cannot install
 */
export const SNOOZE_DAYS = 30, MIN_VISITS = 2, SEEN_DAYS = 3;   // "Non ora" = 30 days; left alone until it hides by itself = 3

export function installMode({ standalone = false, prompt = false, ua = "" } = {}) {
  if (standalone) return "none";
  if (prompt) return "prompt";
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && /Mobile\//.test(ua));
  if (ios) return "ios";                                                 // Safari, and Chrome/Edge on iOS 16.4+: Share -> Add to Home Screen
  if (/Chrome\/|Chromium\/|Edg\/|SamsungBrowser\//.test(ua) && !/Firefox\//.test(ua)) return "menu";
  return "none";
}

/* The card shows itself only to someone who came back (visits on >= 2 different days) or who is
   using the app right now (opened a climb), never twice in 30 days after "Non ora". */
export function shouldNudge(mode, st = {}, now = Date.now(), engaged = false) {
  if (mode !== "prompt" && mode !== "ios") return false;
  if (st.snoozedUntil && now < st.snoozedUntil) return false;
  return engaged || (st.days || 0) >= MIN_VISITS;
}

/* one visit per calendar day */
export function countVisit(st = {}, now = Date.now()) {
  const day = new Date(now).toISOString().slice(0, 10);
  return st.last === day ? st : { ...st, last: day, days: (st.days || 0) + 1 };
}

export function snooze(st = {}, now = Date.now(), days = SNOOZE_DAYS) {
  return { ...st, snoozedUntil: now + days * 864e5 };
}

/* Updates without reinstalling (Rick 11/11/2026). The installed app already loads the newest page on every cold
   start (sw.js: network-first, cache:"reload"); the gap is an app left open in the background for days, which
   resumes the old version. On return the page reads the published index.html: a higher ?v= on app.mjs = a new
   release. -> the release number, or null */
export function releaseOf(text) {
  const m = /app\.mjs\?v=(\d+)/.exec(String(text || ""));
  return m ? +m[1] : null;
}
export const UPDATE_AFTER_MS = 20 * 60 * 1000;   // look only after 20 minutes in the background
export function newerRelease(html, current) {
  const v = releaseOf(html), c = releaseOf(current);
  return v != null && c != null && v > c;
}

/* A link of a group opened on a phone (Rick 30/12/2026: from Telegram it did not open the app). Whether a tap on a link opens
   the installed web app is decided by the phone, not by the site: on Android it may stay in the browser or inside Telegram,
   on iPhone it always does. So the page says what helps here:
     app      running as the app, or a computer: nothing to say
     inapp    inside another app (Telegram, Instagram...): first the real browser; ios says which one
     open     Android browser, the app is installed: a button that hands the link to it
     install  Android browser without the app; prompt = one tap
     ios      iPhone browser: installed apps there have their own memory, so the link is pasted in the app */
const INAPP = /Telegram|Instagram|FBAN|FBAV|FB_IAB|Messenger|Threads|musical_ly|BytedanceWebview|TikTok|Snapchat|Pinterest|LinkedInApp|Line\/|; wv\)/i;
export function linkDoor({ ua = "", standalone = false, prompt = false, installed = false, touch = 0, telegram = false } = {}) {
  if (standalone) return { k: "app" };
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1), android = /Android/.test(ua);
  if (!ios && !android) return { k: "app" };
  if (telegram || INAPP.test(ua)) return { k: "inapp", ios };
  if (ios) return { k: "ios", ios };
  return installed ? { k: "open" } : { k: "install", prompt: !!prompt };
}
/* an https address -> the Android address that leaves this window. Without a package the phone offers whoever can open it (the
   installed app); with Chrome's, Chrome. Android cuts at the LAST "#Intent;", so the part of ours after # travels too */
export function androidLink(url, chrome = false) {
  const u = String(url).replace(/^https?:\/\//, "");
  return "intent://" + u + "#Intent;scheme=https;action=android.intent.action.VIEW;" + (chrome ? "package=com.android.chrome;S.browser_fallback_url=" + encodeURIComponent(url) + ";" : "") + "end";
}
/* the group somebody was looking at in the browser, for the app opened from its icon (on Android they share the memory).
   Twelve hours: then the ride is over */
export const DOOR_MS = 12 * 36e5;
export function doorHash(o, now = Date.now()) { return o && now - o.t < DOOR_MS && /^#\/gruppo\/[\w-]{22}\.[\w-]{22}$/.test(o.h) ? o.h : null; }
