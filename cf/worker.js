/*
 * LocaRide - Cloudflare Worker (runs only for /__/* and /api/* thanks to run_worker_first).
 *
 * Firebase Auth reverse proxy, "option 3" of Firebase's guide "Best practices for using
 * signInWithRedirect on browsers that block third-party storage".
 * With authDomain = "locaride.app" the auth handler is served from our own origin, so the
 * redirect result is not lost when the browser partitions third-party storage.
 * Everything that is not /__/auth or /__/firebase goes back to the static assets.
 */
import { handleMeteo } from "./meteo.js";
import { handleEvent, handlePixel, handleStats } from "./stats.js";
import { handleTransit } from "./transit.js";
import { handleRoads } from "./roads.js";
import { handleLive } from "./live.js";
import { handleGroup } from "./group.js";

const FIREBASE_HOST = "locaride-ce1ad.firebaseapp.com";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    // a GPX shared to the app before its service worker is there (sw.js takeGpx): the ride builder opens and says to pick the file
    if (url.pathname === "/apri-gpx") return new Response(null, { status: 303, headers: { Location: "/#/giro?gpx" } });
    if (url.pathname === "/api/meteo") return handleMeteo(request, ctx); // weather with fallback + cache (cf/meteo.js)
    if (url.pathname === "/api/ev") return handleEvent(request, env, ctx); // anonymous usage counts (cf/stats.js)
    if (url.pathname === "/api/px") return handlePixel(request, env, ctx); // views of the static pages, no script (cf/stats.js)
    if (url.pathname === "/api/stats") return handleStats(request, env);   // the totals, behind a token
    if (url.pathname === "/api/roads") return handleRoads(request, ctx);   // street and trail names, shared cache (cf/roads.js)
    if (url.pathname.startsWith("/api/live/")) return handleLive(request, env);   // the last position a rider shares, encrypted (cf/live.js)
    if (url.pathname.startsWith("/api/group/")) return handleGroup(request, env);   // the riders of one group, encrypted (cf/group.js)
    if (url.pathname.startsWith("/api/transit/")) return handleTransit(request, env, ctx); // trains for the Giro (cf/transit.js)
    if (url.pathname.startsWith("/__/auth/") || url.pathname.startsWith("/__/firebase/")) {
      const target = new URL(url.pathname + url.search, "https://" + FIREBASE_HOST);
      // keep method, headers, body; do not follow redirects here (the browser must see them)
      return fetch(new Request(target, request), { redirect: "manual" });
    }
    return env.ASSETS.fetch(request);
  }
};
