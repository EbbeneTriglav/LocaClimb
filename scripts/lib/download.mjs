/*
 * download.mjs - fetch an OSM extract with mirrors and retries (16/11/2026).
 * The osm-expand / discover runs for usa-maine, usa-new-hampshire, usa-vermont and usa-west-virginia
 * failed with "download exhausted" in ~4 minutes: Geofabrik "fetch failed" (transient network error)
 * x4, and the osm.fr mirror answered 404 x6 because it has no US extracts - the retries were spent on
 * a mirror that can never work. Now: a mirror that answers 404/410 is dropped, the waits grow to
 * ~10 minutes in total, the log says the network cause, and requests carry a User-Agent.
 */
export const UA = "LocaRide-osm/1.0 (+https://locaride.app)";
export const WAITS = [15, 30, 60, 120, 180, 240, 300, 300];   // seconds between attempts (~20 min, 07/12/2026)

/* Geofabrik answers https://.../x-latest.osm.pbf with 301/307 to http://.../x-<date>.osm.pbf. On the GitHub
   runners colombia and usa-south-dakota failed every run with ECONNREFUSED on that hop while peru, same
   layout and same run, went through (06/12/2026). Follow the redirects here and stay on https. */
export async function fetchFollow(url, fetchImpl, headers, max = 6) {
  let cur = url;
  for (let i = 0; i < max; i++) {
    const r = await fetchImpl(cur, { redirect: "manual", headers });
    const loc = r && r.status >= 300 && r.status < 400 && r.headers && r.headers.get && r.headers.get("location");
    if (!loc) return r;
    const nx = new URL(loc, cur);
    if (nx.protocol === "http:" && /(^|\.)geofabrik\.de$/.test(nx.hostname)) nx.protocol = "https:";
    cur = nx.href;
  }
  throw new Error("too many redirects: " + url);
}

/* Geofabrik's current layout (seen 21/11/2026): every extract sits in its own folder,
   <parent>/<id>/<id>-latest.osm.pbf. The old <parent>/<id>-latest.osm.pbf answers 301 to a broken path
   (".../france/alsace/..." without "europe/") and then 404: france-est, the US states and the Italian
   macro-regions all failed or fell back to osm.fr (whose mixed snapshots then broke osmium export). */
export function geofabrikFolder(url) {
  const m = String(url).match(/^(https:\/\/download\.geofabrik\.de\/(?:.+\/)?)([^/]+)-latest\.osm\.pbf$/);
  if (!m) return null;
  const [, dir, id] = m;
  if (dir.endsWith("/" + id + "/")) return null;   // already in the new layout
  return dir + id + "/" + id + "-latest.osm.pbf";
}

/* Extracts that osm.fr cuts differently (30/12/2026). Geofabrik refused the runner for 20 minutes (ECONNREFUSED) and the
   Italian macro-regions had no mirror: "er" and "toscana-sud" failed. osm.fr has the whole of Italy (2.6 GB): the same roads
   and more. ONLY for a build that clips its zone (clip: true): without a bbox the whole country would enter the graph (Italy's
   refresh is already at the limit of its memory) and the south would be written twice. Cyprus and the Canary Islands are not on osm.fr. */
const OSM_FR = [[/^europe\/italy\/(nord-ovest|nord-est|centro|sud|isole)$/, "europe/italy"]];

/* the URL in Geofabrik's current layout first, then the URL as given, then the osm.fr mirror paths */
export function mirrors(url, clip = false) {
  const nu = geofabrikFolder(url), out = nu ? [nu, url] : [url], m = String(url).match(/geofabrik\.de\/(.+?)-latest\.osm\.pbf$/);
  const whole = m && OSM_FR.find(([re]) => re.test(m[1]));
  if (whole) { if (clip) out.push("https://download.openstreetmap.fr/extracts/" + whole[1] + ".osm.pbf"); }
  else if (m) {
    out.push("https://download.openstreetmap.fr/extracts/" + m[1] + ".osm.pbf");
    const u = "https://download.openstreetmap.fr/extracts/" + m[1].replace(/-/g, "_") + ".osm.pbf";
    if (!out.includes(u)) out.push(u);
  }
  return out;
}

/* pure: an extract already inside a country file downloaded for another part of the same build (used: the URLs that served) */
export function covered(url, used) {
  const own = new Set(mirrors(url)), big = mirrors(url, true).filter((u) => !own.has(u));
  return big.some((u) => (used || []).includes(u));
}

/* "fetch failed" hides the real reason in e.cause (ECONNRESET, UND_ERR_CONNECT_TIMEOUT, ...) */
export function why(e) {
  const c = e && e.cause;
  return (e && e.message || String(e)) + (c ? " (" + (c.code || c.message || c) + ")" : "");
}

/* fetches until one candidate answers 2xx; save(response) writes the body. Injected fetch/sleep/log for tests. */
export async function fetchWithRetry(url, save, { fetchImpl = fetch, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), log = console.warn, waits = WAITS, clip = false, jitter = process.env.CI ? 45 : 0 } = {}) {
  let cands = mirrors(url, clip);
  if (jitter > 0) await sleep(Math.floor(Math.random() * jitter * 1000));   // parallel jobs of one run do not all knock at once
  for (let attempt = 0; attempt <= waits.length && cands.length; attempt++) {
    const u = cands[attempt % cands.length];
    try {
      const r = await fetchFollow(u, fetchImpl, { "User-Agent": UA });
      if (r.status === 404 || r.status === 410) { log("  ! " + u + ": HTTP " + r.status + ", mirror dropped"); cands = cands.filter((x) => x !== u); attempt--; continue; }
      if (!r.ok) throw new Error("HTTP " + r.status);
      await save(r);
      return u;
    } catch (e) {
      if (attempt >= waits.length) break;
      log("  ! " + u + " failed: " + why(e) + ", retry in " + waits[attempt] + "s");
      await sleep(waits[attempt] * 1000);
    }
  }
  throw new Error("download exhausted: " + url);
}

/* pure: the URLs that served the parts of one build -> true when they may hold different versions of the
   same object. Geofabrik writes all its extracts from one daily planet: the same node has the same version
   in every part and "osmium merge" keeps it once. A mirror (osm.fr) or a cached part may come from another
   day: merge then keeps BOTH versions and the next "osmium extract" stops with "Node ID twice in input"
   (confine-fr-es, 24/11 and 27/11/2026, Geofabrik refusing connections). One part never needs it. */
export function mixedDumps(used) {
  const u = (used || []);
  return u.length > 1 && u.some((x) => !/^https:\/\/download\.geofabrik\.de\//.test(String(x || "")));
}
