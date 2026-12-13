/*
 * /api/roads - street and trail names for Radio Local (13/12/2026).
 * The public Overpass mirrors are often busy; a phone on a mountain road has little patience and no shared memory.
 * Here: the same query (built HERE from coordinates only: this is no open Overpass proxy), every mirror with 25 s,
 * the answer cached 30 days per route (same route = same turns = same key), so riders after the first get it at once.
 * POST {"points":[[lat,lon],...]} (1-80 points) from locaride.app / beta.locaride.app only.
 */
import { fetchRoads } from "../v2/lib/radiolocal.mjs";

const ORIGINS = ["https://locaride.app", "https://beta.locaride.app"];
const TTL = 30 * 24 * 3600;

/* the points, checked and rounded (5 decimals, ~1 m), or null */
export function cleanPoints(body) {
  const ps = body && body.points;
  if (!Array.isArray(ps) || ps.length < 1 || ps.length > 80) return null;
  const out = [];
  for (const p of ps) {
    if (!Array.isArray(p) || p.length !== 2) return null;
    const [lat, lon] = p.map(Number);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 85 || Math.abs(lon) > 180) return null;
    out.push([+lat.toFixed(5), +lon.toFixed(5)]);
  }
  return out;
}

/* cache key: a GET URL from a hash of the points (the Cache API keys on GET requests) */
export async function roadsKey(points) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(points)));
  const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return "https://locaride.app/api/roads?h=" + hex;
}

export async function handleRoads(request, ctx, fetchFn = fetch) {
  if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405 });
  if (!ORIGINS.includes(request.headers.get("Origin") || "")) return new Response("Forbidden", { status: 403 });
  const text = await request.text();
  if (text.length > 8192) return new Response("Too Large", { status: 413 });
  let pts = null;
  try { pts = cleanPoints(JSON.parse(text)); } catch { /* not JSON */ }
  if (!pts) return new Response("Bad Request", { status: 400 });
  const key = await roadsKey(pts), cache = globalThis.caches ? caches.default : null;
  const hit = cache && await cache.match(key);
  if (hit) return hit;
  const elements = await fetchRoads(pts.map(([lat, lon]) => ({ lat, lon })), { fetchFn, timeoutMs: 25000, proxy: null });
  if (!elements) return new Response(JSON.stringify({ error: "overpass busy" }), { status: 502, headers: { "Content-Type": "application/json" } });
  const res = new Response(JSON.stringify({ elements }), { headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${TTL}` } });
  if (cache && ctx) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}
