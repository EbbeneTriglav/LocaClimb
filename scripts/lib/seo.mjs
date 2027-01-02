/*
 * seo.mjs - the static pages Google can index: one page per climb (/salite/<slug>/), an index of
 * all of them (/salite/ + one page per initial), sitemap.xml and robots.txt.
 * Why: the app lives at locaride.app/#/s/<id> and Google does not index what comes after the "#"
 * ("Don't use fragments to change the content of a page", Google URL structure guidelines).
 * Pure functions (tested in test/seo-pages.test.mjs); scripts/build_seo_pages.mjs reads the data and
 * writes the files. Pages are plain HTML + one shared stylesheet (/salite/salite.css), no script
 * (only the JSON-LD data block): the app is one tap away.
 */
import { fiets } from "../../v2/lib/difficulty.mjs";
import { implausible, eleAt, hardKm, slugify } from "../../v2/lib/climb.mjs";
export { slugify };

export const SITE = "https://locaride.app";

/* "Passo dello Stelvio / Stilfser Joch" -> "passo-dello-stelvio-stilfser-joch" */

/* one slug per climb, stable: the name; same name -> name + top height; still the same -> + id.
   Climbs are taken in a fixed order (curated first, then by id) so a new climb never steals a slug. */
export function assignSlugs(climbs) {
  const order = climbs.slice().sort((a, b) => (b.curated ? 1 : 0) - (a.curated ? 1 : 0) || String(a.id).localeCompare(String(b.id)));
  const used = new Set(), out = new Map();
  for (const c of order) {
    const base = slugify(c.name);
    let s = base;
    if (used.has(s) && c.elevation) s = `${base}-${Math.round(c.elevation)}`;
    if (used.has(s)) s = `${base}-${slugify(String(c.id))}`;
    used.add(s); out.set(c, s);
  }
  return out;
}

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
const it1 = (x) => (Math.round(x * 10) / 10).toFixed(1).replace(".", ",").replace(/,0$/, "");
/* "Da Bormio" -> "da Bormio" inside a sentence; the place name keeps its capital */
const lowerDa = (s) => String(s).replace(/^(Da|Dal|Dalla|Dallo|Dai|Dagli|Dalle)\b/, (m) => m.toLowerCase());
/* "al 7,6%" but "all'8,2%" and "all'11%" */
const alPct = (x) => (/^(8|11)(,|$)/.test(it1(x)) ? "all'" : "al ") + it1(x) + "%";
const intIt = (x) => Math.round(x).toLocaleString("it-IT");

/* the side's profile evenly spaced over its km. The data samples follow the track points, which are
   dense on hairpins: read as evenly spaced they moved the steep parts (Stelvio: 14% before Gomagoi).
   Same rule as the app (v2/lib/climb.mjs profileDist), so it needs the whole track. */
export function evenProfile(v, n = 60) {
  const p = Array.isArray(v.elevationProfile) ? v.elevationProfile.filter((x) => Number.isFinite(+x)).map(Number) : [];
  const km = +v.distance_km;
  if (p.length < 5 || !(km > 0)) return p;
  const w = { ...v, elevationProfile: p };
  return Array.from({ length: n + 1 }, (_, i) => Math.round(eleAt(w, km * i / n)));
}

/* the side summaries a page shows: plausible numbers only (the sides the app marks "Dati da
   verificare" stay out), hardest first: by the FIETS index, the scale behind every difficulty in the app. By plain
   gain the long gentle side won (Zoncolan "da Sutrio", Gavia "da Bormio": 652 pages named the wrong one, 25/12/2026) */
export function sideRows(versanti) {
  const rows = [];
  for (const v of versanti || []) {
    const km = +v.distance_km, a = +v.startElevation, b = +v.endElevation;
    if (!(km > 0.3) || !(b > a) || implausible(v)) continue;
    const avg = +v.avgGradient > 0 ? +v.avgGradient : (b - a) / (km * 10);
    rows.push({ side: String(v.side || "").trim() || "Versante", km, gain: b - a, start: a, top: b, avg,
      hard: null, profile: evenProfile(v), ...(v.shut ? { shut: v.shut } : {}), ...(v.rough ? { rough: v.rough } : {}) });
    const r = rows.at(-1); r.hard = hardKm({ distance_km: km, elevationProfile: r.profile });
  }
  const hardness = (r) => fiets(r.km, r.gain, r.top);
  rows.sort((x, y) => hardness(y) - hardness(x) || y.gain - x.gain || y.km - x.km);
  const seen = new Set();   // two files can bring the same side twice under the same label
  return rows.filter((r) => { const k = r.side.toLowerCase() + "|" + Math.round(r.km); if (seen.has(k)) return false; seen.add(k); return true; });
}

/* the climb's profile, drawn: elevation over distance, no script */
export function profileSvg(r) {
  const p = r.profile.length >= 2 ? r.profile : [r.start, r.top];
  const W = 640, H = 160, lo = Math.min(...p), hi = Math.max(...p), span = Math.max(hi - lo, 50);
  const X = (i) => 40 + i / (p.length - 1) * (W - 56), Y = (e) => H - 24 - (e - lo) / span * (H - 48);
  const line = p.map((e, i) => `${X(i).toFixed(1)},${Y(e).toFixed(1)}`).join(" ");
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`Profilo ${r.side}: da ${intIt(r.start)} a ${intIt(r.top)} m in ${it1(r.km)} km`)}">`
    + `<polygon points="40,${H - 24} ${line} ${W - 16},${H - 24}" fill="#c6f135" fill-opacity=".18"/>`
    + `<polyline points="${line}" fill="none" stroke="#c6f135" stroke-width="2.5" stroke-linejoin="round"/>`
    + `<text x="40" y="${H - 6}" class="t">0 km</text><text x="${W - 16}" y="${H - 6}" class="t" text-anchor="end">${esc(it1(r.km))} km</text>`
    + `<text x="34" y="${(Y(lo) + 4).toFixed(1)}" class="t" text-anchor="end">${intIt(lo)}</text><text x="34" y="${(Y(hi) + 4).toFixed(1)}" class="t" text-anchor="end">${intIt(hi)}</text></svg>`;
}

/* the same profile as a picture of its own (1200x630): Google Images lists files, not drawings inside
   the page. Only presentation attributes and system fonts: an SVG used as an image loads nothing else. */
const SLOPE = [[3, "#7BC47F"], [6, "#F2C14E"], [9, "#F28C38"], [12, "#E5484D"], [Infinity, "#A23FB5"]];
export function profileImage(name, r) {
  const p = r.profile, n = p.length - 1, L = 100, R = 1160, T = 190, B = 540;
  const lo = Math.min(...p), hi = Math.max(...p), span = Math.max(hi - lo, 50);
  const at = (km) => { const x = Math.min(km / r.km, 1) * n, i = Math.min(Math.floor(x), n - 1); return p[i] + (p[i + 1] - p[i]) * (x - i); };
  const X = (km) => L + km / r.km * (R - L), Y = (e) => B - 50 - (e - lo) / span * (B - 50 - T), f1 = (v) => String(Math.round(v));
  const step = r.km <= 5 ? 0.5 : r.km <= 16 ? 1 : r.km <= 32 ? 2 : 5, font = `font-family="Arial,Helvetica,sans-serif"`;
  let bars = "";
  for (let i = 0; i * step < r.km - 0.05; i++) {
    const a = i * step, b = Math.min(a + step, r.km), g = (at(b) - at(a)) / ((b - a) * 10);
    const top = Array.from({ length: 7 }, (_, j) => a + (b - a) * j / 6).map((d) => `${f1(X(d))},${f1(Y(at(d)))}`).join(" ");
    bars += `<polygon points="${f1(X(a))},${B} ${top} ${f1(X(b))},${B}" fill="${SLOPE.find((s) => g < s[0])[1]}" stroke="#fff" stroke-width="2"/>`;
    if (X(b) - X(a) > 36) bars += `<text x="${f1((X(a) + X(b)) / 2)}" y="${B - 16}" font-size="20" font-weight="700" fill="#10151B" text-anchor="middle">${it1(g)}</text>`;
    bars += `<text x="${f1(X(a))}" y="${B + 28}" font-size="18" fill="#5B6672" text-anchor="middle">${it1(a)}</text>`;
  }
  const line = Array.from({ length: 91 }, (_, j) => r.km * j / 90).map((d) => `${f1(X(d))},${f1(Y(at(d)))}`).join(" ");
  const fit = (s, max) => Math.min(max, Math.floor(1060 / (Math.max(s.length, 1) * 0.6)));
  const sub = `${r.side} · ${it1(r.km)} km · +${intIt(r.gain)} m · media ${it1(r.avg)}%`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630" ${font}><title>${esc(sideAlt(name, r))}</title>`
    + `<rect width="1200" height="630" fill="#F4F6F1"/><rect width="1200" height="12" fill="#C6F135"/>`
    + `<text x="60" y="84" font-size="${fit(name, 54)}" font-weight="700" fill="#10151B">${esc(name)}</text>`
    + `<text x="60" y="128" font-size="${fit(sub, 28)}" fill="#3A444F">${esc(sub)}</text>`
    + bars + `<polyline points="${line}" fill="none" stroke="#10151B" stroke-width="4" stroke-linejoin="round"/>`
    + `<text x="${L - 12}" y="${f1(Y(p[0]) + 6)}" font-size="20" fill="#10151B" text-anchor="end">${intIt(p[0])} m</text>`
    + `<text x="${R}" y="${f1(Y(p[n]) - 14)}" font-size="22" font-weight="700" fill="#10151B" text-anchor="end">${intIt(p[n])} m</text>`
    + `<text x="60" y="608" font-size="18" fill="#5B6672">Pendenza media di ogni tratto, in %. Distanze in km. Strade © OpenStreetMap</text>`
    + `<text x="1160" y="608" font-size="22" font-weight="700" fill="#10151B" text-anchor="end">locaride.app</text></svg>\n`;
}
const sideAlt = (name, r) => `Altimetria ${name} ${lowerDa(r.side)}: ${it1(r.km)} km, ${intIt(r.gain)} m di dislivello, pendenza media ${it1(r.avg)}%`;

/* which sides get a picture: all of them on the famous (curated) climbs, the first one elsewhere
   (Cloudflare publishes at most 20,000 files). One entry per row, null = drawn in the page as before */
export function sideImages(c, slug, rows) {
  const used = new Set();
  return rows.map((r, i) => {
    if (r.profile.length < 5 || (i > 0 && !c.curated)) return null;
    let file = `altimetria-${slug}-${slugify(r.side)}`.slice(0, 120).replace(/-+$/, "");
    if (used.has(file)) file += `-${i + 1}`;
    used.add(file);
    return { file: file + ".svg", url: `/salite/${slug}/${file}.svg`, alt: sideAlt(c.name, r), svg: () => profileImage(c.name, r) };
  });
}

export const CSS = `@font-face{font-family:BC;src:url(/fonts/barlow/barlow-condensed-latin-800-italic.woff2) format("woff2");font-weight:800;font-style:italic;font-display:swap}
@font-face{font-family:BC;src:url(/fonts/barlow/barlow-condensed-latin-ext-800-italic.woff2) format("woff2");font-weight:800;font-style:italic;font-display:swap;unicode-range:U+0100-024F,U+1E00-1EFF}
*{box-sizing:border-box}body{margin:0;background:#0d1014;color:#e8edf2;font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
a{color:#c6f135}header,main,footer{max-width:760px;margin:0 auto;padding:0 16px}
header{display:flex;justify-content:space-between;align-items:center;padding-top:16px;padding-bottom:8px}
.top a{margin-left:14px}.logo{display:inline-flex;align-items:center;font:800 italic 26px BC,sans-serif;color:#e8edf2;text-decoration:none}.logo:before{content:"";width:30px;height:30px;background:url(/logo.svg) center/contain no-repeat;margin-right:9px}
.crumbs{font-size:14px;color:#8a9aad}.kick{font-weight:600;font-size:14px;letter-spacing:.06em;text-transform:uppercase;color:#a9b4c0;margin:24px 0 0}
h1{font:800 italic 46px/1 BC,sans-serif;text-transform:uppercase;margin:8px 0 12px}h2{font:800 italic 28px BC,sans-serif;text-transform:uppercase;margin:32px 0 8px}
h3{margin:20px 0 4px;font-size:18px}.lead{font-size:18px;color:#c9d2dc}
.cta{display:block;text-align:center;background:#c6f135;color:#0d1014;font:800 italic 22px BC,sans-serif;text-transform:uppercase;text-decoration:none;padding:14px;border-radius:28px;margin:20px 0}
table{width:100%;border-collapse:collapse;font-size:15px}th,td{text-align:left;padding:8px 6px;border-bottom:1px solid #232a33}th{color:#8a9aad;font-weight:600}th+th{text-align:right}.txt th{text-align:left}
td.n{text-align:right;white-space:nowrap}svg,main img{width:100%;height:auto;display:block;background:#11161c;border-radius:12px}.t{fill:#8a9aad;font-size:12px}
main~footer .px{width:1px;height:1px;opacity:0}ul.list{list-style:none;padding:0;columns:2;column-gap:24px}ul.list li{break-inside:avoid;padding:4px 0}ul.say{padding-left:20px}ul.say li{margin:6px 0}table.k4 th,table.k4 td{padding-left:3px;padding-right:3px}table.k4 th{font-size:13px}small{color:#8a9aad}
footer{color:#8a9aad;font-size:13px;padding-top:24px;padding-bottom:40px}@media(max-width:520px){h1{font-size:36px}ul.list{columns:1}}`;

/* these pages run no script: a 1x1 image counts their views (cf/stats.js handlePixel) */
function pixel(canonical) {
  const p = (canonical.match(/\/((?:salite|giri|eventi)\/[a-z0-9-]+)\/$/) || [])[1];
  return p ? `<img class="px" src="/api/px?p=${p}" width="1" height="1" alt="">` : "";
}

/* css, nav: what only some pages add (the events: a sheet of their own and the link to the other events) */
export function shell({ title, description, canonical, body, jsonld, css = "", nav = "", script = "", image = "" }) {
  return `<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="LocaRide">
<meta property="og:locale" content="it_IT">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${SITE}${esc(image || "/icon-512.png")}">${image ? '\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta name="twitter:card" content="summary_large_image">' : ""}
<meta name="theme-color" content="#0d1014">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, "\\u003c")}</script>\n` : ""}<link rel="stylesheet" href="/salite/salite.css">${css ? `
<link rel="stylesheet" href="${css}">` : ""}
</head>
<body>
<header><a class="logo" href="/">LocaRide</a><nav class="top"><a href="/salite/">Salite</a> <a href="/giri/">Giri</a>${nav}</nav></header>
<main>
${body}
</main>
<footer>Dati delle strade © <a href="https://www.openstreetmap.org/copyright">contributori di OpenStreetMap</a> (ODbL). Quote da modelli del terreno, numeri calcolati da LocaRide: possono differire dai cartelli. <a href="/privacy">Privacy</a>${pixel(canonical)}</footer>
${script ? `<script src="${esc(script)}" defer></script>\n` : ""}</body>
</html>
`;
}

/* the climb in the app, on the side the page talks about */
const appLink = (c, r) => `/#/s/${encodeURIComponent(c.id)}${r && r.side !== "Versante" ? `?da=${encodeURIComponent(r.side)}` : ""}`;

/* the average gradient of each km, from the same evenly spaced profile as the picture; last = the piece left over */
export function kmGrades(r) {
  const n = r.profile.length - 1; if (n < 4) return [];
  const at = (km) => { const x = Math.min(n, km / r.km * n), i = Math.floor(x), j = Math.min(n, i + 1); return r.profile[i] + (r.profile[j] - r.profile[i]) * (x - i); };
  const out = [];
  for (let k = 0; r.km - k > 0.15; k++) { const b = Math.min(k + 1, r.km); out.push({ to: b, pct: (at(b) - at(k)) / ((b - k) * 10) }); }
  return out;
}
/* the table heads of a climb with many sides: "Da Mazzo di Valtellina" -> "Mazzo", unless two would read the same */
export function shortSides(sides) {
  const short = sides.map((x) => x.replace(/^Da(l|lla|llo|ll'|i|gli|lle)? ?/, "").split(" ")[0]);
  return new Set(short).size === sides.length && short.every((x) => x.length > 2) ? short : sides;
}
/* km by km, one column per side; from three sides on, short heads and the last piece on its own line, to fit a phone */
function kmTableHtml(rows) {
  const cols = rows.map(kmGrades), n = Math.max(0, ...cols.map((x) => x.length));
  if (!n) return "";
  const tight = rows.length > 2, heads = tight ? shortSides(rows.map((r) => r.side)) : rows.map((r) => r.side);
  const cell = (x) => (x ? `${esc(it1(x.pct))}%${x.to % 1 > 0.01 ? (tight ? `<br><small>fino a ${esc(it1(x.to))}</small>` : ` <small>(fino al km ${esc(it1(x.to))})</small>`) : ""}` : "");
  return `<h2>Pendenza km per km</h2>
<table${rows.length > 3 ? ' class="k4"' : ""}><thead><tr><th>Km</th>${heads.map((x) => `<th>${esc(x)}</th>`).join("")}</tr></thead><tbody>
${Array.from({ length: n }, (_, i) => `<tr><td>${i + 1}</td>${cols.map((x) => `<td class="n">${cell(x[i])}</td>`).join("")}</tr>`).join("\n")}
</tbody></table>`;
}
/* the written part of a famous climb (data/climb_stories.json, checked by hand): advice, the Giro, sources.
   giro.first: the race passes over the top, so the table names the first rider up there, not the stage winner */
function storyHtml(st, winter) {
  const p = (list) => (list || []).map((x) => `<p>${esc(x)}</p>`).join("\n");
  const sec = (x) => `<h2>${esc(x.h)}</h2>\n${p(x.p)}${x.list ? `<ul class="say">${x.list.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : ""}${x.small ? `<p><small>${esc(x.small)}</small></p>` : ""}`;
  const g = st.giro, side = g && g.wins.every((w) => w[2]), stage = g && g.wins.every((w) => w[1]);   // a column only when every row has it
  return [(st.sections || []).map(sec).join("\n"),
    winter ? `<h2>Chiusura invernale</h2>\n<p>${esc(winter)}</p>\n<p><small>Le date cambiano con la neve: controlla prima di partire.</small></p>` : "",
    g ? `<h2>${esc(g.h || "Al Giro d'Italia")}</h2>\n${p(g.p)}
<table class="txt"><thead><tr><th>Anno</th>${stage ? "<th>Tappa</th>" : ""}${side ? "<th>Versante</th>" : ""}<th>${g.first ? "Primo in cima" : "Vincitore"}</th></tr></thead><tbody>
${g.wins.map(([y, t, from, who]) => `<tr><td>${esc(y)}</td>${stage ? `<td>${esc(t)}</td>` : ""}${side ? `<td>${esc(from)}</td>` : ""}<td>${esc(who)}</td></tr>`).join("\n")}
</tbody></table>` : "",
    st.sources ? `<p><small>Fonti: ${st.sources.map(([n, u]) => `<a href="${esc(u)}" rel="nofollow">${esc(n)}</a>`).join(", ")}. Verificato il ${esc(st.checked.split("-").reverse().map(Number).join("/"))}.</small></p>` : ""].filter(Boolean).join("\n");
}

/* a side whose road is closed (shut in data/far_climbs.json): said before the numbers */
const MONTHS = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
export function shutHtml(r) {
  const x = r.shut, when = x.reopens && `${MONTHS[+x.reopens.slice(5) - 1]} ${x.reopens.slice(0, 4)}`;
  return `<p><strong>${esc(r.side)}: strada chiusa per OpenStreetMap.</strong> ${x.why ? `Motivo: ${esc(x.why)}${x.source ? ` (<a href="${esc(x.source)}" rel="nofollow">fonte</a>)` : ""}. ` : ""}${when ? `Prima riapertura prevista: ${esc(when)}. ` : ""}Verifica prima di partire, o chiedi a chi è del posto. <small>Verificato il ${esc(x.checked.split("-").reverse().map(Number).join("/"))}.</small></p>`;
}

/* a side whose last part is not paved (rough in data/far_climbs.json) */
export function roughHtml(r) {
  const x = r.rough;
  return `<p><strong>${esc(r.side)}: gli ultimi ${esc(it1(r.km - x.from))} km sono sterrati</strong>${x.source ? ` (<a href="${esc(x.source)}" rel="nofollow">fonte</a>)` : ""}. ${x.plan ? esc(x.plan) + " " : ""}Per ora meglio la gravel o gomme larghe. <small>Verificato il ${esc(x.checked.split("-").reverse().map(Number).join("/"))}.</small></p>`;
}

/* one climb's page. c: the climb (name, id, lat, lon, elevation, difficulty, cat, country);
   rows: sideRows(); near: [{name, slug, km}] other pages close by; story: its entry in climb_stories.json, winter: the closure note;
   note: a sentence for a climb the reader must know something about (FAMOUS in build_seo_pages.mjs) */
export function climbPage(c, slug, rows, near = [], famous = [], story = null, winter = "", note = "") {
  const url = `${SITE}/salite/${slug}/`, main = rows[0];
  const images = sideImages(c, slug, rows);
  const sidesTxt = rows.length === 1 ? "un versante" : `${rows.length} versanti`;
  const aka = (story && story.aka) || "";   // the name people search for (Madonna del Ghisallo): the address and the h1 keep ours
  const title = main && story ? `${aka || c.name} in bici: ${story.title} | LocaRide` : main ? `${c.name} in bici: ${lowerDa(main.side)} ${it1(main.km)} km ${alPct(main.avg)} | LocaRide` : `${c.name} in bici | LocaRide`;
  const description = main && story
    ? `${aka ? `${aka} (${c.name})` : c.name} in bici: ${rows.slice(0, 2).map((r) => `${lowerDa(r.side)} ${it1(r.km)} km ${alPct(r.avg)}`).join(", ")}. ${story.promise}`
    : main ? `${c.name}${c.elevation ? ` (${intIt(c.elevation)} m)` : ""} in bici: ${sidesTxt}. ${main.side} ${it1(main.km)} km, +${intIt(main.gain)} m, ${it1(main.avg)}% di media. Profilo, meteo in cima e GPX su LocaRide.`
    : `${c.name} in bici: profilo, meteo in cima e GPX su LocaRide.`;
  const kick = [c.difficulty ? `Difficoltà ${c.difficulty}/10` : "", c.cat ? `cat. ${c.cat}` : "", c.country || "", c.elevation ? `${intIt(c.elevation)} m` : ""].filter(Boolean).join(" · ");
  const lead = main
    ? `${esc(c.name)}${aka ? `, o ${esc(aka)},` : ""} ha ${rows.length === 1 ? `un solo versante${/^da /i.test(main.side) ? `, ${esc(lowerDa(main.side))}` : ""}` : `${sidesTxt}. Il più impegnativo parte ${esc(lowerDa(main.side))}`}: ${esc(it1(main.km))} km con ${esc(intIt(main.gain))} m di dislivello, pendenza media del ${esc(it1(main.avg))}%${main.hard ? `, con il chilometro più duro ${esc(alPct(main.hard))}` : ""}.`
    : "";
  const table = rows.length ? `<h2>Altimetria e versanti</h2>
<table><thead><tr><th>Versante</th><th>Km</th><th>Dislivello</th><th>Media</th><th>Km più duro</th></tr></thead><tbody>
${rows.map((r) => `<tr><td>${esc(r.side)}<br><small>${esc(intIt(r.start))} → ${esc(intIt(r.top))} m</small></td><td class="n">${esc(it1(r.km))}</td><td class="n">+${esc(intIt(r.gain))} m</td><td class="n">${esc(it1(r.avg))}%</td><td class="n">${r.hard ? esc(it1(r.hard)) + "%" : "–"}</td></tr>`).join("\n")}
</tbody></table>
${rows.map((r, i) => `<h3>${esc(r.side)}</h3>\n${images[i] ? `<a href="${esc(appLink(c, r))}"><img src="${esc(images[i].url)}" width="1200" height="630" alt="${esc(images[i].alt)}"${i ? ' loading="lazy"' : ""}></a>` : profileSvg(r)}${story && story.sides && story.sides[r.side] ? `\n<p>${esc(story.sides[r.side])}</p>` : ""}`).join("\n")}` : "";
  const links = (title, list) => list.length ? `<h2>${title}</h2>
<ul class="list">${list.map((n) => `<li><a href="/salite/${esc(n.slug)}/">${esc(n.name)}</a> <small>${esc(it1(n.km))} km</small></li>`).join("")}</ul>` : "";
  const nearHtml = [links("Salite vicine", near), links("Salite famose in zona", famous)].filter(Boolean).join("\n");
  const body = `<nav class="crumbs"><a href="/">LocaRide</a> › <a href="/salite/">Salite</a> › ${esc(c.name)}</nav>
<p class="kick">${esc(kick)}</p>
<h1>${esc(c.name)}</h1>
${lead ? `<p class="lead">${lead}${note ? " " + esc(note) : ""}</p>` : ""}
${rows.filter((r) => r.shut).map((r) => shutHtml(r) + "\n").join("")}${rows.filter((r) => r.rough).map((r) => roughHtml(r) + "\n").join("")}<a class="cta" href="${esc(appLink(c, main))}">Apri in LocaRide: meteo in cima, mappa 3D, GPX e navigatore</a>
${table}${story ? "\n" + kmTableHtml(rows) + "\n" + storyHtml(story, winter) : ""}
${nearHtml}`;
  const jsonld = {
    "@context": "https://schema.org", "@type": "TouristAttraction", name: c.name, description, url,
    ...(images.some(Boolean) ? { image: images.filter(Boolean).map((x) => SITE + x.url) } : {}),
    geo: { "@type": "GeoCoordinates", latitude: c.lat, longitude: c.lon, ...(c.elevation ? { elevation: Math.round(c.elevation) } : {}) },
    touristType: "Ciclisti"
  };
  return shell({ title, description, canonical: url, body, jsonld });
}

/* first letter for the index pages: "Ötztaler" -> "o", "1000 Miglia" -> "0-9" */
export function initialOf(name) {
  const ch = slugify(name).charAt(0);
  return /[a-z]/.test(ch) ? ch : "0-9";
}

/* /salite/: the hardest, then the A-Z pages */
export function hubPage(entries, letters, known = new Map()) {
  const top = entries.slice().sort((a, b) => (b.difficulty || 0) - (a.difficulty || 0) || (b.elevation || 0) - (a.elevation || 0)).slice(0, 60);
  const famous = entries.filter((e) => e.curated || known.has(e.id)).sort((a, b) => a.name.localeCompare(b.name, "it"));
  const list = (title, l) => l.length ? `<h2>${title}</h2>
<ul class="list">${l.map((e) => `<li><a href="/salite/${esc(e.slug)}/">${esc(e.name)}</a> <small>${[e.elevation ? esc(intIt(e.elevation)) + " m" : "", e.country === "Italia" ? "" : esc(e.country)].filter(Boolean).join(" · ")}</small></li>`).join("")}</ul>
` : "";
  const body = `<nav class="crumbs"><a href="/">LocaRide</a> › Salite</nav>
<h1>Salite e passi in bici</h1>
<p class="lead">${esc(intIt(entries.length))} salite su strada, con i numeri di ogni versante: chilometri, dislivello, pendenza media e massima. Il meteo in cima, la mappa 3D, il GPX e il navigatore sono nell'app.</p>
<a class="cta" href="/">Apri la mappa delle salite</a>
<h2>Dalla A alla Z</h2>
<p>${letters.map((l) => `<a href="/salite/indice/${esc(l)}/">${esc(l.toUpperCase())}</a>`).join(" · ")}</p>
${list("Le più famose in Italia", famous.filter((e) => e.country === "Italia"))}${list("Le più famose in Europa", famous.filter((e) => e.country !== "Italia"))}<h2>Le più dure</h2>
<ul class="list">${top.map((e) => `<li><a href="/salite/${esc(e.slug)}/">${esc(e.name)}</a> <small>${e.difficulty ? esc(e.difficulty) + "/10" : ""}${e.country ? " · " + esc(e.country) : ""}</small></li>`).join("")}</ul>`;
  return shell({ title: "Salite e passi in bici: elenco completo | LocaRide", description: `Elenco di ${intIt(entries.length)} salite e passi in bici con chilometri, dislivello e pendenza di ogni versante.`, canonical: `${SITE}/salite/`, body });
}

export function letterPage(letter, entries) {
  const L = letter.toUpperCase(), list = entries.slice().sort((a, b) => a.name.localeCompare(b.name, "it"));
  const body = `<nav class="crumbs"><a href="/">LocaRide</a> › <a href="/salite/">Salite</a> › ${esc(L)}</nav>
<h1>Salite con la ${esc(L)}</h1>
<ul class="list">${list.map((e) => `<li><a href="/salite/${esc(e.slug)}/">${esc(e.name)}</a> <small>${e.elevation ? esc(intIt(e.elevation)) + " m" : ""}${e.country ? " · " + esc(e.country) : ""}</small></li>`).join("")}</ul>`;
  return shell({ title: `Salite in bici con la ${L} | LocaRide`, description: `Salite e passi in bici che iniziano con la ${L}: numeri di ogni versante su LocaRide.`, canonical: `${SITE}/salite/indice/${letter}/`, body });
}

/* <lastmod>: the day the page itself last changed. Until 31/12/2026 it was the day of the climb's data: the Ventoux said
   28/11 although its text was new, so Google did not come back. Compared: title, description and body without the links to
   the neighbours; every page did change on 26/12/2026 (pictures, right profiles), so no date is older. */
const PAGES_FROM = "2026-12-26";
const substance = (html) => html.replace(/<h2>Salite (vicine|famose in zona)<\/h2>\n<ul[\s\S]*?<\/ul>/g, "").replace(/<footer>[\s\S]*?<\/footer>/, "").trim().replace(/\s+/g, " ");
export function pageDate(before, now, dated, today) {
  if (!before || substance(before) !== substance(now)) return today;
  return dated && dated > PAGES_FROM ? dated : PAGES_FROM;
}

/* sitemap.xml as published: address -> date */
export const sitemapDates = (xml) => new Map([...xml.matchAll(/<loc>([^<]+)<\/loc><lastmod>([^<]+)</g)].map((m) => [m[1], m[2]]));

export function sitemapXml(urls) {
  const img = urls.some((u) => u.images?.length) ? ' xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"' : "";
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${img}>
${urls.map((u) => `<url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${esc(u.lastmod)}</lastmod>` : ""}${(u.images || []).map((x) => `<image:image><image:loc>${esc(x)}</image:loc></image:image>`).join("")}</url>`).join("\n")}
</urlset>
`;
}

/* what a published climb page says about itself: the app id (its button) and the summit (its JSON-LD) */
export function pageKey(html) {
  const id = html.match(/href="\/#\/s\/([^"?]+)["?]/), g = html.match(/"latitude":(-?[\d.]+),"longitude":(-?[\d.]+)/);
  return id ? { id: decodeURIComponent(id[1]), lat: g ? +g[1] : null, lon: g ? +g[2] : null } : null;
}

/* a climb renamed in the data gets a new address: the old one must answer 301, or Google drops the
   page and its ranking. old: Map(slug -> pageKey) of the pages published before; past: Map(old slug ->
   slug) already in _redirects; entries: today's pages. Same climb = same id, or a summit within 150 m.
   A page that is back, or whose climb is gone, gets no redirect. */
export function movedPages(old, past, entries) {
  const live = new Set(entries.map((e) => e.slug)), byId = new Map(entries.flatMap((e) => [...(e.c?.co || []), ...(e.c?.twins || []), e].map((x) => [String(x.id), e.slug])));   // a duplicate leads to the climb it was merged into
  const target = (k) => byId.get(k.id) || (k.lat === null ? null : nearest(k, entries, 1, 0.15)[0]?.slug) || null;
  const now = new Map();
  for (const [slug, k] of old) if (!live.has(slug)) { const t = target(k); if (t) now.set(slug, t); }
  const out = new Map(now);
  for (const [slug, to] of past) {
    const t = live.has(to) ? to : now.get(to);   // never a chain: straight to today's page
    if (!live.has(slug) && !out.has(slug) && t) out.set(slug, t);
  }
  return new Map([...out].sort((a, b) => (a[0] < b[0] ? -1 : 1)));
}

const REDIR = /^\/salite\/(\S+)\/ \/salite\/(\S+)\/ 301$/;
export const parseRedirects = (txt) => new Map(txt.split(/\r?\n/).map((l) => l.match(REDIR)).filter(Boolean).map((m) => [m[1], m[2]]));
export function redirectsTxt(moved) {
  return `# Climb pages that changed address - generated by scripts/build_seo_pages.mjs (Cloudflare: max 2,000 lines)\n`
    + [...moved].map(([a, b]) => `/salite/${a}/ /salite/${b}/ 301\n`).join("");
}

export function robotsTxt() {
  return `# locaride.app - generated by scripts/build_seo_pages.mjs
User-agent: *
Disallow: /__/
Disallow: /api/
Disallow: /classica/

Sitemap: ${SITE}/sitemap.xml
Sitemap: ${SITE}/eventi/sitemap.xml
`;
}

/* the n closest entries to c (flat km), not c itself */
export function nearest(c, entries, n = 8, maxKm = 40) {
  const k = Math.cos(c.lat * Math.PI / 180) * 111.32;
  return entries.filter((e) => e !== c)
    .map((e) => ({ e, km: Math.hypot((e.lon - c.lon) * k, (e.lat - c.lat) * 110.57) }))
    .filter((x) => x.km <= maxKm).sort((a, b) => a.km - b.km).slice(0, n)
    .map((x) => ({ name: x.e.name, slug: x.e.slug, km: x.km }));
}
