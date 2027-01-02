/*
 * place.mjs - a point of the map to send to someone (Rick 29/12/2026, "stile Google Maps": right click or a long press):
 * its address (#/p/46.37540,10.50345), its name from the map's own tiles, its height, and the picture with contour
 * lines, north and scale. The point lives in the link only: nothing is saved anywhere. Tested in test/v2-place.test.mjs.
 */
import { drawLogo } from "./logo.mjs?v=136";
import { roadAt } from "./radiolocal.mjs?v=136";

const ok = (la, lo) => Number.isFinite(la) && Number.isFinite(lo) && Math.abs(la) <= 85 && Math.abs(lo) <= 180;
/* five decimals = about a metre */
export function coordText(lat, lon) { return (+lat).toFixed(5) + ", " + (+lon).toFixed(5); }
export function placeHash(lat, lon) { return "#/p/" + coordText(lat, lon).replace(" ", ""); }
/* a link that can be trusted, or null */
export function parsePlaceHash(h) {
  const m = /^#\/p\/(-?\d{1,2}(?:\.\d{1,8})?),(?:%20)?(-?\d{1,3}(?:\.\d{1,8})?)(?:[?&].*)?$/i.exec(String(h || "").replace(/%2C/i, ","));
  return m && ok(+m[1], +m[2]) ? { lat: +m[1], lon: +m[2] } : null;
}

/* the road under the point, from the vector tiles already on the screen (GeoJSON lines with name / ref): "Via Roma", "SS300" or "" */
export function roadName(p, features, maxM = 30) {
  const els = [];
  for (const f of features || []) {
    const t = f.properties || {}, g = f.geometry || {}, name = t.name || t.ref;
    if (name) for (const l of g.type === "LineString" ? [g.coordinates] : g.type === "MultiLineString" ? g.coordinates : []) els.push({ tags: { name: String(name) }, geometry: l.map((q) => ({ lat: q[1], lon: q[0] })) });
  }
  const r = roadAt(p, els, maxM);
  return r ? r.name : "";
}

/* the town of a point (OpenStreetMap Nominatim, asked once per tap): the name a rider would say, not the whole address */
export function reverseUrl(p, lang = "it") { return "https://nominatim.openstreetmap.org/reverse?" + new URLSearchParams({ lat: (+p.lat).toFixed(5), lon: (+p.lon).toFixed(5), format: "jsonv2", zoom: "14", "accept-language": lang }); }
export function townOf(j) { const a = (j && j.address) || {}; return String(a.village || a.town || a.city || a.hamlet || a.municipality || a.suburb || a.county || "").slice(0, 60); }

/* height: which pixel of which Terrarium tile, and what its colour says */
export function heightPixel(lat, lon, z = 13) {
  const n = 2 ** z * 256, r = lat * Math.PI / 180, X = Math.floor((lon + 180) / 360 * n), Y = Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n);
  return { z, x: X >> 8, y: Y >> 8, px: X & 255, py: Y & 255 };
}
export function heightOf(r, g, b) { return Math.round(r * 256 + g + b / 256 - 32768); }

/* the picture: the map (north up, so the scale is true), the pin in the middle, what and where.
   o: { bg, title, sub, note, scale: { px, text }, credit } - px already in pixels of the picture */
export const PLACE = 1080;
export function drawPlace(c, o) {
  const W = PLACE, INK = "#0B0F14", LIME = "#C8F560";
  const card = (x, y, w, h, r) => { c.fillStyle = "#fff"; c.shadowColor = "rgba(11,15,20,.28)"; c.shadowBlur = 24; c.shadowOffsetY = 6; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); c.shadowColor = "transparent"; };
  c.fillStyle = "#E9EDE4"; c.fillRect(0, 0, W, W);
  if (o.bg) c.drawImage(o.bg, 0, 0, W, W);
  // pin: its point is the centre
  c.save(); c.translate(W / 2, W / 2); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-18, -44, -46, -58, -46, -92); c.arc(0, -92, 46, Math.PI, 0); c.bezierCurveTo(46, -58, 18, -44, 0, 0); c.closePath();
  c.fillStyle = LIME; c.strokeStyle = INK; c.lineWidth = 7; c.lineJoin = "round"; c.shadowColor = "rgba(0,0,0,.4)"; c.shadowBlur = 16; c.fill(); c.shadowColor = "transparent"; c.stroke();
  c.beginPath(); c.arc(0, -92, 17, 0, 7); c.fillStyle = INK; c.fill(); c.restore();
  // what and where
  c.textAlign = "left"; c.textBaseline = "alphabetic";
  let s = 60; do { c.font = `italic 800 ${s}px "Barlow Condensed", Barlow, sans-serif`; s -= 2; } while (c.measureText(o.title.toUpperCase()).width > W - 260 && s > 30);
  const tw = c.measureText(o.title.toUpperCase()).width, tf = c.font; c.font = "600 34px Barlow, sans-serif";
  const lines = [o.sub, o.note].filter(Boolean), w = Math.min(W - 80, Math.max(tw, ...lines.map((l) => c.measureText(l).width)) + 72), h = 104 + lines.length * 46;
  card(40, 40, w, h, 28); c.fillStyle = INK; c.font = tf; c.fillText(o.title.toUpperCase(), 76, 110);
  c.font = "600 34px Barlow, sans-serif"; lines.forEach((l, i) => { c.fillStyle = i ? "#4A5663" : INK; c.fillText(l, 76, 160 + i * 46, W - 160); });
  // north
  card(W - 136, h + 64, 96, 130, 48); c.textAlign = "center"; c.fillStyle = INK; c.font = "700 34px Barlow, sans-serif"; c.fillText("N", W - 88, h + 108);
  const tri = (d, col) => { c.beginPath(); c.moveTo(W - 88, h + 146 + d * 28); c.lineTo(W - 102, h + 146); c.lineTo(W - 74, h + 146); c.closePath(); c.fillStyle = col; c.fill(); }; tri(-1, "#E5484D"); tri(1, "#8794A3");
  // scale
  if (o.scale) { card(40, W - 150, o.scale.px + 56, 84, 20); c.textAlign = "left"; c.fillStyle = INK; c.font = "600 32px Barlow, sans-serif"; c.fillText(o.scale.text, 68, W - 108); c.fillRect(68, W - 94, o.scale.px, 12); c.fillStyle = "#fff"; c.fillRect(68 + o.scale.px / 2, W - 91, o.scale.px / 2 - 3, 6); }
  drawLogo(c, W - 128, W - 150, 88);
  c.textAlign = "right"; c.font = "500 20px Barlow, sans-serif"; const cw = c.measureText(o.credit).width; c.fillStyle = "rgba(255,255,255,.86)"; c.fillRect(W - cw - 24, W - 34, cw + 24, 34); c.fillStyle = "#3A4653"; c.fillText(o.credit, W - 12, W - 10);
}
