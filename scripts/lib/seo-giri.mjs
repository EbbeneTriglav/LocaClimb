/*
 * seo-giri.mjs - the pages of the recommended rides (giri consigliati) for search engines:
 *   giri/<id>/index.html  one page per giro the app shows (readyGiri: our track matches the source's km)
 *   giri/index.html       the hub, by region
 * Numbers come from data/giri/giri.json (our own track), never from the source's GPX. Pure: no I/O.
 */
import { SITE, esc, shell } from "./seo.mjs";
import { readyGiri, giroHash, goodMonthsText, monthRuns } from "../../v2/lib/giri.mjs";

const it1 = (x) => (Math.round(x * 10) / 10).toFixed(1).replace(".", ",").replace(/,0$/, "");
const intIt = (x) => Math.round(x).toLocaleString("it-IT");
const R = 6371, rad = Math.PI / 180;
const havKm = (a, b) => { const dl = (b[0] - a[0]) * rad, dn = (b[1] - a[1]) * rad, s = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(s)); };

const FORMA = { anello: "ad anello", lineare: "solo andata", "andata-ritorno": "andata e ritorno" };
const LIVELLO = { facile: "Facile", medio: "Medio", impegnativo: "Impegnativo", epico: "Epico" };

/* the giri that get a page: the ones the app shows */
export function pageGiri(json) { return readyGiri(json).slice().sort((a, b) => a.id.localeCompare(b.id)); }

const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
export function monthsWords(mesi) {
  const r = monthRuns(mesi);
  if (r.length === 1 && r[0][0] === 0 && r[0][1] === 11) return "tutto l'anno";
  return goodMonthsText(mesi, MESI);
}

/* the profile from our track ([lat, lon, ele]), resampled to at most n points */
export function profileOf(track, n = 120) {
  const t = (track || []).filter((p) => Number.isFinite(p[2]));
  if (t.length < 2) return [];
  const step = Math.max(1, Math.ceil(t.length / n)), out = [];
  for (let i = 0; i < t.length; i += step) out.push(t[i][2]);
  if (out.at(-1) !== t.at(-1)[2]) out.push(t.at(-1)[2]);
  return out;
}

function profileSvg(p, km) {
  if (p.length < 2) return "";
  const W = 640, H = 160, lo = Math.min(...p), hi = Math.max(...p), span = Math.max(hi - lo, 50);
  const X = (i) => 40 + i / (p.length - 1) * (W - 56), Y = (e) => H - 24 - (e - lo) / span * (H - 48);
  const line = p.map((e, i) => `${X(i).toFixed(1)},${Y(e).toFixed(1)}`).join(" ");
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`Profilo: tra ${intIt(lo)} e ${intIt(hi)} m in ${it1(km)} km`)}">`
    + `<polygon points="40,${H - 24} ${line} ${W - 16},${H - 24}" fill="#c6f135" fill-opacity=".18"/>`
    + `<polyline points="${line}" fill="none" stroke="#c6f135" stroke-width="2.5" stroke-linejoin="round"/>`
    + `<text x="40" y="${H - 6}" class="t">0 km</text><text x="${W - 16}" y="${H - 6}" class="t" text-anchor="end">${esc(it1(km))} km</text>`
    + `<text x="34" y="${(Y(lo) + 4).toFixed(1)}" class="t" text-anchor="end">${intIt(lo)}</text><text x="34" y="${(Y(hi) + 4).toFixed(1)}" class="t" text-anchor="end">${intIt(hi)}</text></svg>`;
}

function sourceLine(g) {
  if (g.fonte.tipo === "giro_di_rick") return "Un giro dei Local Rider di LocaRide, rifatto con il nostro router partendo dal centro del paese.";
  const who = g.fonte.url ? `<a href="${esc(g.fonte.url)}" rel="nofollow noopener">${esc(g.fonte.nome)}</a>` : esc(g.fonte.nome);
  return g.fonte.tipo === "classico"
    ? `Le strade di ${who}. Traccia calcolata da LocaRide sulle strade di OpenStreetMap.`
    : `Percorso proposto da ${who}. Traccia ricalcolata da LocaRide sulle strade di OpenStreetMap: può scostarsi di poco dall'originale.`;
}

/* the nearest other giri by start, within maxKm */
export function nearGiri(g, all, n = 6, maxKm = 60) {
  const a = g.calcolo.partenza_ll; if (!a) return [];
  return all.filter((o) => o !== g && o.calcolo.partenza_ll).map((o) => ({ o, d: havKm(a, o.calcolo.partenza_ll) }))
    .filter((x) => x.d <= maxKm).sort((x, y) => x.d - y.d).slice(0, n);
}

export function giroPage(g, track, all) {
  const k = g.calcolo, url = `${SITE}/giri/${g.id}/`, km = k.km, mesi = monthsWords(k.mesi);
  // the start name only when the route was built from it: with punti (read from the source's map) the catalog's
  // partenza is the first word of the title, often the top (Andalo - Fai della Paganella starts in the valley)
  const forma = FORMA[g.forma] || "", start = g.punti ? "" : g.partenza || "";
  const title = `${g.nome} in bici: ${it1(km)} km, +${intIt(k.disl)} m | LocaRide`;
  const description = `Giro in bici${forma ? " " + forma : ""}${start ? " da " + start : ""}: ${it1(km)} km, +${intIt(k.disl)} m${k.quota_max ? `, quota massima ${intIt(k.quota_max)} m` : ""}. Periodo migliore: ${mesi}. Road book, acqua e meteo su LocaRide.`;
  const kick = [LIVELLO[k.livello] || "", g.regione || "", g.tipo === "gravel" ? "Gravel" : "Strada"].filter(Boolean).join(" · ");
  const lead = `${esc(it1(km))} km${forma ? " " + esc(forma) : ""}${start ? ` con partenza da ${esc(start)}` : ""}, ${esc(intIt(k.disl))} m di dislivello${k.quota_max ? ` e il punto più alto a ${esc(intIt(k.quota_max))} m` : ""}. Periodo migliore: ${esc(mesi)}.`;
  const near = nearGiri(g, all);
  const body = `<nav class="crumbs"><a href="/">LocaRide</a> › <a href="/giri/">Giri</a> › ${esc(g.nome)}</nav>
<p class="kick">${esc(kick)}</p>
<h1>${esc(g.nome)}</h1>
<p class="lead">${lead}</p>
<a class="cta" href="/${esc(giroHash(g))}">Apri nel Giro di LocaRide: road book, rapporti, acqua, meteo e GPX</a>
<table><tbody>
<tr><th>Distanza</th><td class="n">${esc(it1(km))} km</td></tr>
<tr><th>Dislivello</th><td class="n">+${esc(intIt(k.disl))} m</td></tr>
${k.quota_max ? `<tr><th>Quota massima</th><td class="n">${esc(intIt(k.quota_max))} m</td></tr>\n` : ""}<tr><th>Livello</th><td class="n">${esc(LIVELLO[k.livello] || "–")}</td></tr>
<tr><th>Periodo migliore</th><td class="n">${esc(mesi)}</td></tr>
</tbody></table>
<h2>Profilo</h2>
${profileSvg(profileOf(track), km)}
<p class="note">${sourceLine(g)}</p>
${near.length ? `<h2>Giri vicini</h2>\n<ul class="list">${near.map(({ o, d }) => `<li><a href="/giri/${esc(o.id)}/">${esc(o.nome)}</a> <small>${esc(it1(o.calcolo.km))} km · parte a ${esc(it1(d))} km</small></li>`).join("")}</ul>` : ""}`;
  const jsonld = { "@context": "https://schema.org", "@type": "TouristTrip", name: g.nome, description, url, touristType: "Ciclisti" };
  return shell({ title, description, canonical: url, body, jsonld });
}

export function giriHub(list) {
  const byReg = new Map();
  for (const g of list) { const r = g.regione || "Altro"; if (!byReg.has(r)) byReg.set(r, []); byReg.get(r).push(g); }
  const regs = [...byReg.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  const description = `${list.length} giri in bici già tracciati, con il periodo migliore, il profilo e il road book: acqua, rapporti e meteo lungo il percorso.`;
  const body = `<nav class="crumbs"><a href="/">LocaRide</a> › Giri</nav>
<h1>Giri in bici</h1>
<p class="lead">${esc(description)}</p>
${regs.map(([r, gs]) => `<h2>${esc(r)}</h2>\n<ul class="list">${gs.sort((a, b) => a.nome.localeCompare(b.nome, "it")).map((g) => `<li><a href="/giri/${esc(g.id)}/">${esc(g.nome)}</a> <small>${esc(it1(g.calcolo.km))} km · +${esc(intIt(g.calcolo.disl))} m · ${esc(LIVELLO[g.calcolo.livello] || "")}</small></li>`).join("")}</ul>`).join("\n")}`;
  return shell({ title: "Giri in bici già tracciati, con road book | LocaRide", description, canonical: `${SITE}/giri/`, body, jsonld: null });
}
