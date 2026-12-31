#!/usr/bin/env node
/*
 * serve.mjs - zero-dependency static file server for local testing.
 * Serves the repo root (where index.html lives) over plain HTTP so fetch()
 * calls to the *.json data files work (opening index.html via file:// breaks them).
 * Usage: node scripts/serve.mjs [port]   (default port 8000)
 */
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { handleTransit } from "../cf/transit.js";
import { handleLive, sqliteAsD1 } from "../cf/live.js";
import { handleGroup } from "../cf/group.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = parseInt(process.argv[2] || process.env.PORT || "8000", 10);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

let live = null;
const server = createServer(async (req, res) => {
  try {
    let reqPath = decodeURIComponent(req.url.split("?")[0]);
    // /api/transit/*: the Worker's handler (cf/transit.js) runs here too, so the Giro's trains work locally
    // (no cache, no HERE key: Transitous only)
    if (reqPath.startsWith("/api/transit/")) {
      const r = await handleTransit(new Request("http://localhost:" + PORT + req.url), {}, null);
      res.writeHead(r.status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-cache", ...(r.headers.get("X-Down") ? { "X-Down": "1" } : {}) });
      res.end(await r.text());
      return;
    }
    if (/^\/api\/(live|group)\//.test(reqPath)) {   // the Worker's handlers over a database in memory
      if (!live) live = { STATS_DB: sqliteAsD1(new (await import("node:sqlite")).DatabaseSync(":memory:")), LIVE_ORIGINS: ["http://localhost:" + PORT] };
      const body = await new Promise((ok) => { let s = ""; req.on("data", (d) => { s += d; }); req.on("end", () => ok(s)); });
      const r = await (reqPath.startsWith("/api/live/") ? handleLive : handleGroup)(new Request("http://localhost:" + PORT + req.url, { method: req.method, headers: { Origin: req.headers.origin || "" }, body: req.method === "POST" ? body : undefined }), live);
      res.writeHead(r.status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }); res.end(await r.text());
      return;
    }
    if (reqPath.endsWith("/")) reqPath += "index.html";   // like Cloudflare/Pages: /classica/ -> /classica/index.html
    let filePath = path.normalize(path.join(ROOT, reqPath));
    if (!filePath.startsWith(ROOT)) { res.writeHead(403); res.end("Forbidden"); return; }

    let st = await stat(filePath).catch(() => null);
    if (!st && !path.extname(filePath)) { filePath += ".html"; st = await stat(filePath).catch(() => null); }   // like Cloudflare: /installa -> installa.html
    if (!st || !st.isFile()) { res.writeHead(404); res.end("Not found"); return; }

    const body = await readFile(filePath);
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream", "Cache-Control": "no-cache" });
    res.end(body);
  } catch (e) {
    res.writeHead(500);
    res.end("Server error: " + e.message);
  }
});

server.listen(PORT, () => {
  console.log("locaClimb dev server running at http://localhost:" + PORT + "/");
  console.log("Serving " + ROOT + " (Ctrl+C to stop)");
});