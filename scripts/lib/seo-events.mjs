/*
 * seo-events.mjs - one public page per event (/eventi/<page>/): which climbs the race rides, and what it is like to ride them
 * (Rick 01/01/2027: first the stages of the Giro and the Tour, the gran fondos if it works). The race's route and profile are on
 * the organiser's site: here are our numbers, side by side with the race's where they are public. Nothing is guessed: a side we
 * worked out says "probabile", one that is not known shows all the sides, a climb we have not traced shows the race's figures only.
 * Pure functions, tested in test/seo-events.test.mjs; scripts/build_event_pages.mjs reads the data and writes the files.
 */
import { SITE, esc, shell, kmGrades, roughHtml } from "./seo.mjs";
import { climbMinutes, clock, gradeColor, GRADE_STOPS, hardKm } from "../../v2/lib/climb.mjs";
import { gearsFor } from "../../v2/lib/gears.mjs";
import { EVENT_TYPES } from "../../v2/lib/events.mjs";

const it1 = (x) => (Math.round(x * 10) / 10).toFixed(1).replace(".", ",").replace(/,0$/, "");
const intIt = (x) => Math.round(x).toLocaleString("it-IT", { useGrouping: "always" });
const MONTHS = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const DAYS = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];
export function longDate(iso) { const [y, m, d] = iso.split("-").map(Number); return `${DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d} ${MONTHS[m - 1]} ${y}`; }
export const lowerDa = (s) => String(s).replace(/^(Da|Dal|Dall|Dalla|Dallo|Dai|Dagli|Dalle|Versante)\b/, (m) => m.toLowerCase());
export const pctIt = (r) => (r.pct ? `${it1(r.km)} km al ${it1(r.pct)}%` : `${it1(r.km)} km`).replace(/al (8|11)(,|%)/, "all'$1$2");
export const WKG = [2.5, 3, 4];

/* only the kilometres of the race, when it joins our side half way up: part = [from km, to km]. Checked against the race's own figures
   when the page is written (data/event_pages.json) */
export function cutRow(r, [a, b]) {
  if (!(a >= 0 && b > a && b <= r.km + 0.05)) throw new Error(`part ${a}-${b}: the side is ${r.km} km long`);
  const n = r.profile.length - 1, at = (km) => { const x = Math.min(n, km / r.km * n), i = Math.min(n - 1, Math.floor(x)); return r.profile[i] + (r.profile[i + 1] - r.profile[i]) * (x - i); };
  const km = +(b - a).toFixed(1), profile = Array.from({ length: 61 }, (_, i) => Math.round(at(a + (b - a) * i / 60))), start = profile[0], top = profile[60], gain = top - start;
  return { ...r, km, profile, start, top, gain, avg: gain / (km * 10), hard: hardKm({ distance_km: km, elevationProfile: profile }), part: [a, b], whole: r.km };
}

/* the facts of an event nobody has written a page for (gran fondos, bike days, randonnées: Rick 02/01/2027, every event has its page):
   what road_events.json says, and its climbs. The sides are known only when the climb has one */
export function autoDef(ev, find) {
  const climbs = ev.climbs.filter((id) => find(id)).map((id) => { const r = find(id).rows; return r.length === 1 ? { id, side: r[0].side } : { id }; });
  return { auto: true, race: ev.name, say: ev.note || `${EVENT_TYPES[ev.type].label} del ${longDate(ev.date)}.`, climbs, sources: [[ev.source || "sito dell'evento", ev.url]] };
}
/* sites that list events of others: not the organiser's */
const LISTS = /(^|\.)(intervals\.icu|finishers\.com|sportive\.com|endurance\.biz|correrjuntos\.com|bikeboard\.at|tour-magazin\.de|tuttosport\.com|inbici\.net|granfondo\.it|cyclingnews\.com)$/;
export const officialSite = (url) => { try { return !LISTS.test(new URL(url).hostname); } catch { return false; } };

/* the climbs of a page joined with the app's: def = an entry of data/event_pages.json; find(id) -> { name, slug, lat, lon, rows } or
   null, rows = the sides (sideRows). rows here = the race's side alone, or every side when it is not known */
export function stageClimbs(def, find) {
  return def.climbs.map((k, i) => {
    const c = k.id ? find(k.id) : null, all = c ? c.rows : [], one = k.side && all.find((r) => r.side === k.side);
    if (k.id && !c) throw new Error(`${k.id}: climb not found`);
    if (k.side && !one) throw new Error(`${k.id}: no side "${k.side}" (${all.map((r) => r.side).join(", ")})`);
    return { n: i + 1, id: k.id || "", name: k.name || c.name, slug: c ? c.slug : "", lat: c ? c.lat : null, lon: c ? c.lon : null, closure: c ? c.closure || "" : "",
      rows: one ? [k.part ? cutRow(one, k.part) : one] : k.untraced ? [] : all, known: !!one, likely: !!k.likely, race: k.race || null, from: k.from || "", top: k.top || null, note: k.note || "" };
  });
}

/* the side km by km, in the colours of the app: no words inside, so it reads on a phone too */
export function kmBars(r) {
  const g = kmGrades(r); if (!g.length) return "";
  const W = 640, H = 120, n = r.profile.length - 1, lo = Math.min(...r.profile), span = Math.max(Math.max(...r.profile) - lo, 50);
  const X = (km) => km / r.km * W, at = (km) => { const x = Math.min(n, km / r.km * n), i = Math.floor(x), j = Math.min(n, i + 1); return r.profile[i] + (r.profile[j] - r.profile[i]) * (x - i); };
  const Y = (e) => H - 10 - (e - lo) / span * (H - 20);
  let a = 0;
  const bars = g.map((k) => { const from = a; a = k.to; const top = Array.from({ length: 7 }, (_, j) => from + (k.to - from) * j / 6).map((d) => `${X(d).toFixed(1)},${Y(at(d)).toFixed(1)}`).join(" ");
    return `<polygon points="${X(from).toFixed(1)},${H} ${top} ${X(k.to).toFixed(1)},${H}" fill="${gradeColor(k.pct)}" stroke="#11161c" stroke-width="2"/>`; }).join("");
  return `<svg class="kmb" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`Pendenza di ogni chilometro: ${g.map((k) => it1(k.pct) + "%").join(", ")}`)}">${bars}</svg>`;
}

/* what the colours mean, drawn once */
const gradeKey = () => `<p class="key">${GRADE_STOPS.map((g) => `<span><svg viewBox="0 0 10 10" aria-hidden="true"><rect width="10" height="10" rx="2" fill="${g.color}"/></svg>${esc(g.label.replace("%", ""))}%</span>`).join(" ")}</p>
<p><small>Ogni colonna è un chilometro.</small></p>`;

const asSide = (r) => ({ distance_km: r.km, avgGradient: r.avg, elevationProfile: r.profile });
const sideText = (c, auto) => (auto && !c.known && c.rows.length ? `${c.rows.length} versanti` : c.known ? lowerDa(c.rows[0].side) + (c.rows[0].part ? ", tratto della corsa" : "") + (c.likely ? " (probabile)" : "") : c.from || (c.rows.length ? "versante non ancora confermato" : ""));
/* a one-day race has no stage; "route": the year its climbs come from, while the new course is not out yet */
export const mainName = (def) => (def.stage ? `${def.race}, tappa ${def.stage}` : def.race);
const listIt = (a) => (a.length > 1 ? `${a.slice(0, -1).join(", ")} e ${a.at(-1)}` : String(a[0]));

/* the phone's share sheet, or the link copied: the only script of these pages (/eventi/condividi.js). Hidden without it */
const shareButton = (title) => `<button type="button" class="gpx" data-share="${esc(title)}" hidden>Condividi</button>`;
export const SHARE_JS = `/* written by scripts/build_event_pages.mjs */
document.querySelectorAll("[data-share]").forEach(function (b) {
  var was = b.textContent, url = document.querySelector("link[rel=canonical]").href;
  function say(t) { b.textContent = t; setTimeout(function () { b.textContent = was; }, 2500); }
  b.hidden = false;
  b.addEventListener("click", function () {
    if (navigator.share) { navigator.share({ title: b.dataset.share, url: url }).catch(function () {}); return; }
    if (!navigator.clipboard) { say("Copia il link dalla barra in alto"); return; }
    navigator.clipboard.writeText(url).then(function () { say("Link copiato"); }, function () { say("Copia il link dalla barra in alto"); });
  });
});
`;
/* the whole course (data/event_routes.json): another site's track, linked and never copied here, or a ride of ours on the same roads.
   route = { url, file, text }; null when nobody has published it yet */
export function courseOf(ev, k, ride) {
  if (!k) return null;
  const what = k.what ? `${k.what}. ` : "", file = `/eventi/${ev.page}/percorso.gpx`;
  if (k.track) return { url: file, file: true, text: `Traccia indicativa di LocaRide, ${it1(ride.km)} km e +${intIt(ride.up)} m dal centro del paese di partenza. ${k.track === "profilo" ? "Passa dai paesi e dalle salite del profilo ufficiale" : "Passa dalle salite ufficiali, ai chilometri pubblicati"}; le strade tra un punto e l'altro le ha scelte il nostro calcolo, quindi può scostarsi dal percorso di gara.` };
  return ride ? { url: file, file: true, text: `${what ? what[0].toUpperCase() + what.slice(1) : ""}Traccia di LocaRide, ${it1(ride.calcolo.km)} km e +${intIt(ride.calcolo.disl)} m, calcolata sulle strade di OpenStreetMap: può scostarsi di poco dal percorso ufficiale.` }
    : { url: k.url, text: `${what ? `${k.site}, ${what}` : `${k.site}. `}Prima di partire confrontalo con il percorso ufficiale del ${ev.date.slice(0, 4)}.` };
}
const routeTop = (route) => (!route ? "" : ` <a class="gpx" href="${esc(route.url)}"${route.file ? " download" : ' rel="nofollow"'}>GPX del percorso intero</a>`);
const routeText = (route) => (!route ? "" : `<p><small>GPX del percorso intero: ${esc(route.text)}</small></p>\n`);
const noRoute = (ev, def, route) => (route ? "" : ev.type === "bikeday" ? "<p>Si pedala sulle strade di queste salite: le tracce sono nel GPX delle salite.</p>\n"
  : def.auto ? (officialSite(ev.url) ? `<p>Il percorso ufficiale, con la traccia quando c'è, è sul <a href="${esc(ev.url)}" rel="nofollow">sito dell'evento</a>.</p>\n` : "")
    : "<p><small>Non abbiamo ancora trovato la traccia GPX del percorso intero: appena esce la mettiamo qui.</small></p>\n");

/* one page. ev: the event (road_events.json); def: its entry in event_pages.json; cs: stageClimbs(); rides: [{ name, url }]; gpx: file name or ""; route: the whole course; image: address of its card (event-card.mjs) or "" */
export function eventPage(ev, def, cs, { rides = [], gpx = "", others = [], route = null, image = "" } = {}) {
  const url = `${SITE}/eventi/${ev.page}/`, name = mainName(def), way = def.auto ? ev.where || "" : `${def.from} - ${def.to}`, when = longDate(ev.date) + (ev.end && ev.end !== ev.date ? ` - ${longDate(ev.end)}` : "");
  const uniq = [...new Set(cs.map((c) => c.name))], tot = cs.reduce((n, c) => n + c.rows.length, 0), bars = tot <= 14;   // many climbs, all their sides: the numbers, without the drawings
  const title = def.auto ? `${name} ${/20\d\d/.test(name) ? "" : ev.date.slice(0, 4)}: le salite`.replace(" :", ":") + " | LocaRide" : `${name}: ${def.hook} in bici | LocaRide`;
  const description = `${[name, way, when].filter(Boolean).join(", ")}: ${uniq.join(", ")}. Versanti, pendenze chilometro per chilometro, tempi e rapporti per pedalarle anche tu.`;
  const known = cs.filter((c) => c.known), gain = known.reduce((s, c) => s + c.rows[0].gain, 0), once = known.filter((c, i) => known.findIndex((x) => x.id === c.id && x.rows[0].side === c.rows[0].side) === i);
  const num = (r) => `<td class="n">${esc(it1(r.km))}</td><td class="n">${r.gain ? "+" + esc(intIt(r.gain)) + " m" : "–"}</td><td class="n">${r.avg ? esc(it1(r.avg)) + "%" : "–"}</td>`;
  const span = (v, f) => { const a = f(Math.min(...v)), b = f(Math.max(...v)); return a === b ? a : `${a}–${b}`; };
  const cell = (rows, k, f, unit = "") => `<td class="n rg">${span(rows.map((r) => r[k]), f).split("–").map(esc).join("–<wbr>")}${unit}</td>`;
  const all = (rows) => cell(rows, "km", it1) + cell(rows, "gain", intIt, "&nbsp;m") + cell(rows, "avg", it1, "%");
  const list = `<h2>${def.auto ? "Le salite" : "Le salite, in ordine"}</h2>
<table><thead><tr><th>Salita</th><th>Km</th><th>Dislivello</th><th>Media</th></tr></thead><tbody>
${cs.map((c) => `<tr><td><b>${c.n}. ${c.slug ? `<a href="/salite/${esc(c.slug)}/">${esc(c.name)}</a>` : c.id ? `<a href="/#/s/${esc(encodeURIComponent(c.id))}">${esc(c.name)}</a>` : esc(c.name)}</b><br><small>${esc(sideText(c, def.auto))}</small></td>${c.known ? num(c.rows[0]) : c.race ? num({ km: c.race.km, avg: c.race.pct, gain: 0 }) : c.rows.length ? all(c.rows) : "<td></td><td></td><td></td>"}</tr>`).join("\n")}
</tbody></table>
<p><small>Numeri di LocaRide, misurati sulla strada dal paese in fondo alla cima: ${def.auto ? "l'organizzazione può contare da un altro punto" : "la corsa a volte conta da più avanti"}.${cs.some((c) => c.known && c.rows[0].part) ? " Dove il nostro versante è molto più lungo contiamo solo il tratto della corsa." : ""}${cs.some((c) => !c.known && c.race) ? " Dove non abbiamo ancora tracciato il versante, i numeri sono quelli pubblicati per la corsa." : ""}</small></p>`;
  const gear = (r) => { const g = gearsFor(asSide(r), 3); return !g ? "–" : g.gear.none ? "più agile di 34×36" : `${g.gear.f}×${g.gear.r}`; };
  const times = once.length ? `<h2>Quanto ci metti tu</h2>
<table class="k4"><thead><tr><th>Salita</th>${WKG.map((w) => `<th>${esc(it1(w))} W/kg</th>`).join("")}<th>Rapporto</th></tr></thead><tbody>
${once.map((c) => `<tr><td>${esc(c.name)}<br><small>${esc(lowerDa(c.rows[0].side))}</small></td>${WKG.map((w) => `<td class="n">${esc(clock(climbMinutes(asSide(c.rows[0]), w)))}</td>`).join("")}<td class="n">${esc(gear(c.rows[0]))}</td></tr>`).join("\n")}
</tbody></table>
<p><small>Tempi di sola salita, stimati. Se non conosci i tuoi W/kg: 2,5 è chi esce nel weekend, 3 un amatore allenato, 4 uno che va forte. Il rapporto è il più agile che serve a 3 W/kg, con una bici da strada.</small></p>` : "";
  const detail = (c) => `<h3>${listIt(cs.filter((x) => x.name === c.name).map((x) => x.n))}. ${esc(c.name)}${c.known ? `, ${esc(lowerDa(c.rows[0].side))}` : ""}</h3>
${c.likely ? `<p><small>Versante probabile, ricavato dall'ordine delle salite e dai numeri della corsa: non è ancora confermato.</small></p>\n` : ""}${!c.known && c.rows.length ? def.auto ? "" : "<p>La corsa non ha ancora confermato il versante. Ecco quelli che ci sono.</p>\n" : ""}${c.rows.map((r) => `${c.known ? "" : `<p class="sd"><b>${esc(r.side)}</b>: ${esc(pctIt({ km: r.km, pct: r.avg }))}, +${esc(intIt(r.gain))} m</p>\n`}${c.known || bars ? kmBars(r) : ""}
<p class="leg">${esc(intIt(r.start))} m → ${esc(intIt(r.top))} m${r.hard ? `, il chilometro più duro è al ${esc(it1(r.hard))}%`.replace(/al (8|11)(,|%)/, "all'$1$2") : ""}</p>`).join("\n")}
${c.known && c.rows[0].part ? `<p>Il tratto della corsa: dal km ${esc(it1(c.rows[0].part[0]))} al km ${esc(it1(c.rows[0].part[1]))} del nostro versante ${esc(lowerDa(c.rows[0].side))}, lungo ${esc(it1(c.rows[0].whole))} km.</p>\n` : ""}${c.rows.filter((r) => r.rough).map((r) => roughHtml(r) + "\n").join("")}${c.note ? `<p>${esc(c.note)}</p>\n` : ""}${!c.race && !c.rows.length && !c.note ? "<p>Non abbiamo ancora i numeri di questa salita.</p>\n" : ""}${c.race ? `<p>Per la corsa: ${esc(pctIt(c.race))}${c.from ? `, ${esc(c.from)}` : ""}.${c.top ? ` Cima a ${esc(intIt(c.top))} m.` : ""}${c.rows.length || c.note ? "" : " Questo versante non è ancora su LocaRide."}</p>\n` : ""}${c.closure ? `<p><small><b>Chiusura invernale.</b> ${esc(c.closure)}</small></p>\n` : ""}${c.slug ? `<p><a href="/salite/${esc(c.slug)}/">${esc(c.name)}: tutti i versanti</a></p>` : c.id ? `<p><a href="/#/s/${esc(encodeURIComponent(c.id))}">${esc(c.name)} nell'app: mappa, meteo e GPX</a></p>` : ""}`;
  const firsts = cs.filter((c, i) => cs.findIndex((x) => x.name === c.name) === i);
  const body = `<nav class="crumbs"><a href="/">LocaRide</a> › <a href="/eventi/">Eventi</a> › ${esc(name)}</nav>
<p class="kick">${esc(when)}${ev.hours ? ` · ${esc(ev.hours)}` : ""}${def.auto ? ` · ${esc(EVENT_TYPES[ev.type].label)}` : ""}${def.km ? ` · ${esc(it1(def.km))} km` : ""}${def.route ? ` nel ${def.route}` : ""}${def.up ? ` · +${esc(intIt(def.up))} m` : ""}</p>
<h1>${esc(name)}</h1>
${way ? `<p class="way">${esc(way)}</p>` : ""}
<p class="lead">${esc(def.say)}</p>
${def.route ? `<p><small>Il percorso del ${esc(ev.date.slice(0, 4))} non è ancora uscito: salite, ordine e numeri sono quelli del ${esc(def.route)}.</small></p>\n` : ""}<a class="cta" href="/#/eventi?e=${esc(encodeURIComponent(ev.id))}">Vedi le salite sulla mappa</a>
<p class="acts">${shareButton(`${name}: le salite`)}${def.auto ? ` <a class="gpx" href="${esc(ev.url)}" rel="nofollow">${officialSite(ev.url) ? "Sito dell'evento" : "Fonte"}</a>` : ""}${routeTop(route)}</p>
${routeText(route)}${list}
${times}
${def.auto ? "" : `<h2>Pedalarla anche tu</h2>\n<p>${esc(def.ride)}</p>\n`}${known.length > 1 && !def.auto ? `<p>Le salite con il versante noto fanno insieme ${esc(intIt(gain))} metri di dislivello${def.up ? `, sui ${esc(intIt(def.up))} della ${def.stage ? "tappa" : "corsa"}` : ""}.</p>\n` : ""}${gpx ? `<p><a class="gpx" href="/eventi/${esc(ev.page)}/${esc(gpx)}" download>Scarica le salite in GPX</a><br><small>${def.auto ? "Una traccia per ogni versante: non è il percorso dell'evento." : "Solo le salite con il versante noto, una traccia per ognuna: non è il percorso della corsa."}</small></p>\n` : ""}${noRoute(ev, def, route)}${rides.length ? `<p>Giri già pronti che passano di qui:</p>\n<ul class="list">${rides.map((r) => `<li><a href="${esc(r.url)}">${esc(r.name)}</a></li>`).join("")}</ul>\n` : ""}${def.auto ? "" : `<h2>Strade chiuse ${esc(longDate(ev.date).replace(/ \d{4}$/, ""))}</h2>
<p>Al passaggio della corsa le strade si chiudono, di solito qualche ora prima. Gli orari escono nelle ordinanze dei comuni a ridosso della gara: se vuoi salire in bici a vedere la ${def.stage ? "tappa" : "corsa"}, controlla lì e parti presto.</p>
`}<h2>Salita per salita</h2>
${def.auto && cs.some((c) => c.rows.length > 1) ? "<p>Da che lato si sale lo dice il percorso dell'evento: ecco tutti i versanti.</p>\n" : ""}${known.length || bars ? gradeKey() : ""}
${firsts.map(detail).join("\n")}
${others.length ? `<h2>${def.auto ? "Altri eventi" : def.stage ? "Altre tappe" : "Altre classiche"}</h2>\n<ul class="list">${others.map((o) => `<li><a href="/eventi/${esc(o.page)}/">${esc(o.name)}</a> <small>${esc(o.way)}</small></li>`).join("")}</ul>\n` : ""}<p><a href="/eventi/">Tutte le gare e gli eventi</a></p>\n<p><small>${def.auto ? "Fonte per data, percorso e salite" : `Fonti per ${def.stage ? "tappa" : "percorso"}, distanza e salite`}: ${def.sources.map(([n, u]) => `<a href="${esc(u)}" rel="nofollow">${esc(n)}</a>`).join(", ")}.${def.checked ? ` Verificato il ${esc(def.checked.split("-").reverse().map(Number).join("/"))}.` : " Prima di partire controlla data e percorso sul sito dell'evento."} Pagina indipendente: LocaRide non è legata agli organizzatori.</small></p>`;
  const jsonld = { "@context": "https://schema.org", "@type": "SportsEvent", name: way && !def.auto ? `${name}: ${way}` : name, description, url, startDate: ev.date, endDate: ev.end || ev.date, sport: "Ciclismo su strada",
    eventStatus: "https://schema.org/EventScheduled", location: { "@type": "Place", name: way || uniq[0], address: def.from || ev.where || uniq[0] }, ...(def.stage ? { superEvent: { "@type": "SportsEvent", name: def.race } } : {}) };
  return shell({ title, description, canonical: url, body, jsonld, css: "/eventi/eventi.css", nav: ` <a href="/eventi/">Eventi</a>`, script: "/eventi/condividi.js", image });
}

const HUB_AUTO = { granfondo: "Granfondo", randonnee: "Randonnée", bikeday: "Strade chiuse ai veicoli", chiusura: "Strade chiuse ai veicoli" };
/* /eventi/: pages = [{ ev, def, cs }] in date order */
export function eventsHub(pages, total) {
  const byRace = new Map(); for (const p of pages) { const k = p.def.auto ? HUB_AUTO[p.ev.type] || "Altri eventi" : p.def.stage ? p.def.race : `Classiche ${p.ev.date.slice(0, 4)}`; if (!byRace.has(k)) byRace.set(k, []); byRace.get(k).push(p); }
  const body = `<nav class="crumbs"><a href="/">LocaRide</a> › Eventi</nav>
<h1>Gare ed eventi, salita per salita</h1>
<p class="lead">Corse, granfondo e strade senza auto viste da chi pedala: quali salite, da che versante, quanto sono dure e quanto ci metti tu.</p>
<a class="cta" href="/#/eventi">${esc(intIt(total))} eventi sulla mappa: gare, granfondo e strade chiuse</a>
${[...byRace].map(([race, l]) => `<h2>${esc(race)}</h2>
<ul class="evs">${l.map(({ ev, def, cs }) => `<li><a href="/eventi/${esc(ev.page)}/">${def.stage ? `Tappa ${esc(def.stage)}, ${esc(def.from)} - ${esc(def.to)}` : esc(def.race)}</a><br><small>${esc(longDate(ev.date))}${def.auto && ev.where ? ` · ${esc(ev.where)}` : ""} · ${esc([...new Set(cs.map((c) => c.name))].join(", "))}</small></li>`).join("")}</ul>`).join("\n")}`;
  return shell({ title: "Gare, granfondo e strade chiuse 2027: le salite | LocaRide", description: "Le salite di Giro d'Italia, Tour de France, classiche, granfondo e strade senza auto del 2027: versanti, pendenze, tempi e rapporti per pedalarle.", canonical: `${SITE}/eventi/`, body, css: "/eventi/eventi.css", nav: ` <a href="/eventi/">Eventi</a>` });
}

export const EVENT_CSS = `.way{font:800 italic 26px/1.1 BC,sans-serif;text-transform:uppercase;color:#c6f135;margin:0 0 16px}
.kmb{height:auto;max-height:150px}.leg{margin:6px 0 10px;font-size:15px;color:#a9b4c0}.sd{margin:14px 0 6px}
.key{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:15px;margin-bottom:0}.key span{white-space:nowrap}.key svg{display:inline-block;width:14px;height:14px;margin:0 6px 0 0;vertical-align:-2px;background:none;border-radius:0}
.gpx{display:inline-block;padding:11px 18px;border:1px solid #c6f135;border-radius:24px;text-decoration:none;font-weight:600}
ul.evs{list-style:none;padding:0}ul.evs li{padding:12px 0;border-bottom:1px solid #232a33}ul.evs a{font-size:18px;font-weight:600}
td.rg{white-space:normal}.acts{display:flex;flex-wrap:wrap;gap:10px}button.gpx{background:none;color:#c6f135;font:inherit;font-weight:600;cursor:pointer}[hidden]{display:none!important}
h1+.way{margin-top:-4px}td b a{text-underline-offset:3px}`;

/* several tracks in one file: [{ name, pts: [[lat, lon, ele]] }] */
export function gpxOf(name, tracks) {
  const pt = (q) => `<trkpt lat="${q[0]}" lon="${q[1]}">${q[2] != null ? `<ele>${q[2]}</ele>` : ""}</trkpt>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="LocaRide" xmlns="http://www.topografix.com/GPX/1/1"><metadata><name>${esc(name)}</name></metadata>${tracks.map((t) => `<trk><name>${esc(t.name)}</name><trkseg>${t.pts.map(pt).join("")}</trkseg></trk>`).join("")}</gpx>\n`;
}
