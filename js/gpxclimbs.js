/* ==========================================================================
 * gpxclimbs.js - "Scopri salite da un giro": carichi il GPX di un giro fatto
 * (Garmin, Strava, Komoot, Wahoo...), il modulo trova le salite dentro il giro,
 * dice quali conosciamo gia' e propone quelle che mancano.
 *
 * Perche': l'euristica OSM non trova tutto (Monte Nerone, 16 km). Chi pedala in
 * zona sa dove sono le salite: il suo giro e' la prova. Le proposte passano dalla
 * stessa revisione admin di contribute.js (lrcPropose), niente scorciatoie.
 *
 * Privacy: il file resta nel browser. Esce solo il tratto di salita che l'utente
 * decide di proporre.
 *
 * Dipende da: contribute.js (lrcPropose, lrcModal, lrcT, lrcHav, lrcBearing,
 * lrcMaxGradient, lrcFindMenus, lrcMenuItem), PASSES_DATA, osmPasses, map (Leaflet).
 * Le funzioni gc* senza DOM sono pure e testate (test/gpx-climbs.test.mjs). ASCII.
 * ==========================================================================*/

var GC = {
  STEP_M: 20,          // ricampionamento: un punto ogni 20 m
  SMOOTH: 7,           // media mobile su 7 campioni (~140 m): toglie il rumore GPS/baro
  H: 10,               // isteresi dello zig-zag: oscillazioni sotto 10 m non contano
  DIP_ABS: 40,         // una discesa fino a 40 m...
  DIP_REL: 0.2,        // ...o fino al 20% del dislivello fatto non spezza la salita
  MIN_KM: 1.5, MIN_GAIN: 100, MIN_AVG: 3,   // stesse soglie delle proposte
  TOP_KM: 0.6,         // una cima nota entro 600 m = stessa salita
  PASS_KM: 0.4,        // un passo noto entro 400 m dal tracciato = ci sei passato
  layer: null
};

function gcHav(la1, lo1, la2, lo2) {
  var R = 6371, p = Math.PI / 180;
  var x = Math.pow(Math.sin((la2 - la1) * p / 2), 2) + Math.cos(la1 * p) * Math.cos(la2 * p) * Math.pow(Math.sin((lo2 - lo1) * p / 2), 2);
  return 2 * R * Math.asin(Math.sqrt(x));
}
function gcBearing(la1, lo1, la2, lo2) {
  var p = Math.PI / 180, y = Math.sin((lo2 - lo1) * p) * Math.cos(la2 * p);
  var x = Math.cos(la1 * p) * Math.sin(la2 * p) - Math.sin(la1 * p) * Math.cos(la2 * p) * Math.cos((lo2 - lo1) * p);
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

/* ---------------------------------------------------------------- parsing */
/* Regex e non DOMParser: gira anche nei test senza browser, e un GPX e' XML
   semplice. Accetta trkpt e rtept, attributi in qualunque ordine.
   Punto = [lat, lon, ele|null], piu' un quarto valore (ms epoch) se il punto ha <time>:
   e' quello che permette di misurare i tempi di salita. */
function gcParse(text) {
  var out = [], re = /<(trkpt|rtept)\b([^>]*?)(\/>|>([\s\S]*?)<\/\1>)/g, m;
  while ((m = re.exec(String(text || ""))) !== null) {
    var la = /\blat\s*=\s*["']([-+\d.eE]+)/.exec(m[2]), lo = /\blon\s*=\s*["']([-+\d.eE]+)/.exec(m[2]);
    if (!la || !lo) continue;
    var el = m[4] ? /<ele>\s*([-+\d.eE]+)\s*<\/ele>/.exec(m[4]) : null;
    var p = [+la[1], +lo[1], el ? +el[1] : null];
    var tm = m[4] ? /<time>\s*([^<\s]+)\s*<\/time>/.exec(m[4]) : null;
    if (tm) { var t = Date.parse(tm[1]); if (isFinite(t)) p.push(t); }
    if (isFinite(p[0]) && isFinite(p[1])) out.push(p);
  }
  return out;
}

/* ---------------------------------------- ricampiona per distanza + liscia */
function gcResample(pts, step) {
  step = step || GC.STEP_M;
  var d = [0], i;
  for (i = 1; i < pts.length; i++) d.push(d[i - 1] + gcHav(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]) * 1000);
  var tot = d[d.length - 1], R = { d: [], e: [], la: [], lo: [], t: null }, j = 0;
  /* tempi solo se (quasi) tutti i punti li hanno: un GPX disegnato a mano non ne ha */
  var nt = 0; for (i = 0; i < pts.length; i++) if (pts[i][3] != null) nt++;
  if (pts.length && nt >= pts.length * 0.9) R.t = [];
  for (var s = 0; s <= tot; s += step) {
    while (j < d.length - 2 && d[j + 1] < s) j++;
    var span = d[j + 1] - d[j], t = span > 0 ? (s - d[j]) / span : 0;
    var a = pts[j], b = pts[j + 1] || a;
    R.d.push(s); R.la.push(a[0] + (b[0] - a[0]) * t); R.lo.push(a[1] + (b[1] - a[1]) * t);
    R.e.push(a[2] == null || b[2] == null ? (a[2] == null ? b[2] : a[2]) : a[2] + (b[2] - a[2]) * t);
    if (R.t) R.t.push(a[3] == null || b[3] == null ? (a[3] == null ? b[3] : a[3]) : a[3] + (b[3] - a[3]) * t);
  }
  var w = GC.SMOOTH, h = (w - 1) / 2, sm = [];
  for (i = 0; i < R.e.length; i++) {
    var sum = 0, c = 0;
    for (var k = Math.max(0, i - h); k <= Math.min(R.e.length - 1, i + h); k++) if (R.e[k] != null) { sum += R.e[k]; c++; }
    sm.push(c ? sum / c : null);
  }
  R.e = sm;
  return R;
}

/* ------------------------------------------------------ trova le salite */
/* Zig-zag con isteresi -> minimi e massimi alternati. Poi, da ogni minimo, la
   salita prosegue finche' le discese intermedie restano piccole e il massimo
   successivo e' piu' alto: un falsopiano o una contropendenza di 30 m non
   spezzano lo Stelvio in tre. Infine si toglie il pianoro iniziale. */
function gcFindClimbs(R, opt) {
  opt = opt || {};
  var H = opt.H || GC.H, e = R.e, n = e.length, piv = [], i;
  if (n < 3) return [];
  var trend = 0, lo = 0, hi = 0, ext = 0;
  for (i = 1; i < n; i++) {
    if (e[i] == null) continue;
    if (trend === 0) {
      if (e[i] < e[lo]) lo = i; if (e[i] > e[hi]) hi = i;
      if (e[i] - e[lo] >= H) { piv.push({ i: lo, t: "min" }); trend = 1; ext = i; }
      else if (e[hi] - e[i] >= H) { piv.push({ i: hi, t: "max" }); trend = -1; ext = i; }
    } else if (trend === 1) {
      if (e[i] >= e[ext]) ext = i;
      else if (e[ext] - e[i] >= H) { piv.push({ i: ext, t: "max" }); trend = -1; ext = i; }
    } else {
      if (e[i] <= e[ext]) ext = i;
      else if (e[i] - e[ext] >= H) { piv.push({ i: ext, t: "min" }); trend = 1; ext = i; }
    }
  }
  if (trend !== 0) piv.push({ i: ext, t: trend === 1 ? "max" : "min" });

  var out = [], k = 0;
  while (k < piv.length) {
    if (piv[k].t !== "min" || !piv[k + 1]) { k++; continue; }
    var s = piv[k].i, tk = k + 1, top = piv[tk].i;
    while (piv[tk + 2]) {
      var dip = e[top] - e[piv[tk + 1].i], gainSoFar = e[top] - e[s];
      if (dip > Math.max(GC.DIP_ABS, GC.DIP_REL * gainSoFar) || e[piv[tk + 2].i] <= e[top]) break;
      tk += 2; top = piv[tk].i;
    }
    /* pianoro iniziale: avanza finche' i 400 m successivi salgono meno del 2% */
    var look = Math.max(1, Math.round(400 / GC.STEP_M));
    while (s + look < top && e[s + look] - e[s] < 0.02 * 400) s++;
    var km = (R.d[top] - R.d[s]) / 1000, gain = e[top] - e[s], avg = km > 0 ? gain / (km * 10) : 0;
    if (km >= GC.MIN_KM && gain >= GC.MIN_GAIN && avg >= GC.MIN_AVG)
      out.push({ i0: s, i1: top, km: +km.toFixed(2), gain: Math.round(gain), avg: +avg.toFixed(1) });
    k = tk + 1;
  }
  return out;
}

/* tratto di salita come [lat,lon,ele] (il formato di rbTrack e delle proposte) */
function gcSegment(R, c) {
  var tr = [];
  for (var i = c.i0; i <= c.i1; i++) tr.push([+R.la[i].toFixed(5), +R.lo[i].toFixed(5), R.e[i] == null ? null : Math.round(R.e[i])]);
  return tr;
}

/* ------------------------------------------------------ gia' la conosciamo? */
/* passes: [{id,name,lat,lon,elevation,versanti:[{side,startLat,startLon}]}]
   Esito: known (stessa cima e stesso versante), newside (cima nota, versante
   nuovo), via (ci passa ma finisce altrove: non si propone), new. */
function gcMatch(tr, passes) {
  var top = tr[tr.length - 1], start = tr[0], best = null, bd = GC.TOP_KM, via = null, i;
  var minLa = 90, maxLa = -90, minLo = 180, maxLo = -180;
  for (i = 0; i < tr.length; i++) { minLa = Math.min(minLa, tr[i][0]); maxLa = Math.max(maxLa, tr[i][0]); minLo = Math.min(minLo, tr[i][1]); maxLo = Math.max(maxLo, tr[i][1]); }
  var pad = 0.01;
  for (var j = 0; j < passes.length; j++) {
    var p = passes[j];
    if (!p || p.lat < minLa - pad || p.lat > maxLa + pad || p.lon < minLo - pad || p.lon > maxLo + pad) continue;
    var dt = gcHav(top[0], top[1], p.lat, p.lon);
    if (dt < bd) { bd = dt; best = p; continue; }
    if (!via && (p.elevation || 0) >= (start[2] || 0) + GC.MIN_GAIN) {
      for (i = Math.floor(tr.length * 0.4); i < tr.length; i += 3)
        if (gcHav(tr[i][0], tr[i][1], p.lat, p.lon) < GC.PASS_KM) { via = p; break; }
    }
  }
  if (!best) return via ? { kind: "via", pass: via } : { kind: "new" };
  var vs = best.versanti || [];
  if (!vs.length) return { kind: "known", pass: best };
  var b = gcBearing(best.lat, best.lon, start[0], start[1]);
  for (i = 0; i < vs.length; i++) {
    var v = vs[i];
    if (!isFinite(v.startLat) || !isFinite(v.startLon)) return { kind: "known", pass: best };
    var d = Math.abs(gcBearing(best.lat, best.lon, v.startLat, v.startLon) - b); d = Math.min(d, 360 - d);
    if (d < 60 || gcHav(start[0], start[1], v.startLat, v.startLon) < 3) return { kind: "known", pass: best, side: v.side, v: v };
  }
  return { kind: "newside", pass: best };
}

/* data del giro (primo <time> del file), YYYY-MM-DD, o null se il GPX non la porta */
function gcRideDate(text) {
  var m = /<time>\s*(\d{4}-\d{2}-\d{2})/.exec(String(text || ""));
  return m ? m[1] : null;
}

/* ---------------------------------------------------- tempi di salita */
/* Tempo tra due campioni: totale e in movimento. Un passo da 20 m che dura piu' di
   STOP_S (fermo al bar, foto, semaforo) non conta nel tempo in movimento. */
GC.STOP_S = 60;
function gcClimbTime(R, i0, i1) {
  if (!R.t || i1 <= i0 || R.t[i0] == null || R.t[i1] == null) return null;
  var sec = (R.t[i1] - R.t[i0]) / 1000, mov = 0;
  if (!(sec > 0)) return null;
  for (var i = i0 + 1; i <= i1; i++) {
    var dt = (R.t[i] - R.t[i - 1]) / 1000;
    if (dt > 0 && dt <= GC.STOP_S) mov += dt;
  }
  return { sec: Math.round(sec), moving: Math.round(mov) };
}
/* Per una salita nota il cronometro parte dalla partenza UFFICIALE del versante (come un
   segmento): cosi' due giri sulla stessa salita sono confrontabili anche se uno arriva da
   un'altra strada. Cerca il punto del giro piu' vicino alla partenza del versante (entro
   300 m), fino a 5 km prima dell'inizio trovato dallo zig-zag; altrimenti usa quello. */
GC.CANON_KM = 0.3;
function gcSpan(R, c) {
  var m = c.match, v = m && m.v, out = { i0: c.i0, i1: c.i1, canon: false };
  if (!v || !isFinite(v.startLat) || !isFinite(v.startLon)) return out;
  var from = Math.max(0, c.i0 - Math.round(5000 / GC.STEP_M)), best = -1, bd = GC.CANON_KM;
  for (var i = from; i < c.i1; i++) {
    var d = gcHav(R.la[i], R.lo[i], v.startLat, v.startLon);
    if (d < bd) { bd = d; best = i; }
  }
  if (best >= 0) { out.i0 = best; out.canon = true; }
  return out;
}
function gcTiming(R, c, date) {
  var sp = gcSpan(R, c), tm = gcClimbTime(R, sp.i0, sp.i1);
  if (!tm) return null;
  var km = (R.d[sp.i1] - R.d[sp.i0]) / 1000, gain = (R.e[sp.i1] || 0) - (R.e[sp.i0] || 0);
  return {
    sec: tm.sec, moving: tm.moving, km: +km.toFixed(2), gain: Math.round(gain), canon: sp.canon,
    vam: tm.moving > 0 ? Math.round(gain / (tm.moving / 3600)) : null,
    start: new Date(R.t[sp.i0]).toISOString(), date: date || new Date(R.t[sp.i0]).toISOString().slice(0, 10)
  };
}
/* 3725 -> "1:02:05", 725 -> "12:05" */
function gcDur(sec) {
  sec = Math.round(sec || 0);
  var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  var p2 = function (x) { return (x < 10 ? "0" : "") + x; };
  return h ? h + ":" + p2(m) + ":" + p2(s) : m + ":" + p2(s);
}

/* points: [[lat,lon,ele,ms?]] da GPX, FIT o TCX (rideimport.js). date: YYYY-MM-DD o null */
function gcAnalyzePts(pts, passes, date) {
  if (!pts || pts.length < 20) return { err: "few" };
  var withEle = 0; for (var i = 0; i < pts.length; i++) if (pts[i][2] != null) withEle++;
  if (withEle < pts.length * 0.8) return { err: "noele" };
  var R = gcResample(pts), cl = gcFindClimbs(R), tot = R.d[R.d.length - 1] / 1000;
  var up = 0; for (i = 1; i < R.e.length; i++) if (R.e[i] > R.e[i - 1]) up += R.e[i] - R.e[i - 1];
  if (!date && R.t && R.t[0] != null) date = new Date(R.t[0]).toISOString().slice(0, 10);
  return {
    km: +tot.toFixed(1), gain: Math.round(up), R: R, date: date || null, timed: !!R.t,
    climbs: cl.map(function (c) {
      var tr = gcSegment(R, c); c.tr = tr; c.top = tr[tr.length - 1]; c.match = gcMatch(tr, passes || []);
      c.timing = gcTiming(R, c, date);
      return c;
    })
  };
}
function gcAnalyze(text, passes) {
  return gcAnalyzePts(gcParse(text), passes, gcRideDate(text));
}

/* ------------------------------------------ anteprima come una salita vera */
/* Il tratto del GPX diventa un oggetto "passo" con lo stesso formato dei versanti
   OSM: cosi' lo apre lo stesso pannello (profilo, pendenze colorate, meteo, ombra)
   e lo si giudica come si giudica qualunque salita, prima di proporlo. */
function gcProfile(tr, n) {
  n = n || 100;
  var cum = [0], i;
  for (i = 1; i < tr.length; i++) cum.push(cum[i - 1] + gcHav(tr[i - 1][0], tr[i - 1][1], tr[i][0], tr[i][1]));
  var tot = cum[cum.length - 1], out = [], j = 1;
  if (!(tot > 0)) return [];
  for (i = 0; i < n; i++) {
    var d = tot * i / (n - 1);
    while (j < cum.length - 1 && cum[j] < d) j++;
    var a = cum[j - 1], b = cum[j], f = b > a ? (d - a) / (b - a) : 0;
    out.push(Math.round((tr[j - 1][2] || 0) + ((tr[j][2] || 0) - (tr[j - 1][2] || 0)) * f));
  }
  return out;
}
/* pendenza massima su ~100 m (5 campioni da 20 m): il numero che un ciclista riconosce */
function gcMaxGrad(tr) {
  var best = 0;
  for (var i = 0; i + 5 < tr.length; i++) {
    var d = 0; for (var k = i; k < i + 5; k++) d += gcHav(tr[k][0], tr[k][1], tr[k + 1][0], tr[k + 1][1]) * 1000;
    if (d > 60 && tr[i + 5][2] != null && tr[i][2] != null) best = Math.max(best, (tr[i + 5][2] - tr[i][2]) / d * 100);
  }
  return +best.toFixed(1);
}
var GC_DIRS = ["Nord", "Nord-Est", "Est", "Sud-Est", "Sud", "Sud-Ovest", "Ovest", "Nord-Ovest"];
function gcBuildPass(c, idx, title) {
  var tr = c.tr, a = tr[0], b = tr[tr.length - 1];
  var dir = GC_DIRS[Math.round(gcBearing(b[0], b[1], a[0], a[1]) / 45) % 8];
  return {
    id: "gpx-prev-" + idx, name: title, lat: b[0], lon: b[1], elevation: b[2] == null ? null : Math.round(b[2]),
    gpxPreview: true,
    versanti: [{
      side: "GPX", startLat: a[0], startLon: a[1],
      startElevation: a[2] == null ? null : Math.round(a[2]), endElevation: b[2] == null ? null : Math.round(b[2]),
      distance_km: c.km, avgGradient: c.avg, maxGradient: gcMaxGrad(tr), exposure: dir,
      elevationProfile: gcProfile(tr, 100), track: tr, elevSource: "gpx"
    }]
  };
}
/* passi noti vicini alla cima: servono a capire se la salita c'e' gia' o e' tagliata */
function gcNear(c, passes, km) {
  km = km || 5;
  var t = c.top, out = [];
  for (var j = 0; j < passes.length; j++) {
    var p = passes[j];
    if (!p || Math.abs(p.lat - t[0]) > 0.06 || Math.abs(p.lon - t[1]) > 0.09) continue;
    var d = gcHav(t[0], t[1], p.lat, p.lon);
    if (d <= km) out.push({ pass: p, km: +d.toFixed(1) });
  }
  return out.sort(function (x, y) { return x.km - y.km; });
}

/* ================================================================== UI */
function gcT(it, en) { return typeof lrcT === "function" ? lrcT(it, en) : it; }
function gcEsc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
function gcNum(x, d) { return String((+x).toFixed(d == null ? 1 : d)).replace(".", ","); }

function gcAllPasses() {
  var a = [];
  try { if (typeof PASSES_DATA !== "undefined") a = a.concat(PASSES_DATA); } catch (e) {}
  try { if (typeof osmPasses !== "undefined") a = a.concat(osmPasses); } catch (e) {}
  return a;
}

function gcPick() {
  var inp = document.createElement("input");
  inp.type = "file";
  /* rideimport.js aggiunge FIT, TCX, .gz, piu' file insieme e lo zip dell'export completo */
  var ri = typeof riHandleFiles === "function";
  inp.accept = ri ? ".gpx,.fit,.tcx,.gz,.zip,application/gpx+xml,application/zip" : ".gpx,application/gpx+xml";
  if (ri) inp.multiple = true;
  inp.addEventListener("change", function () {
    if (ri) { riHandleFiles(Array.prototype.slice.call(inp.files || [])); return; }
    var f = inp.files && inp.files[0]; if (!f) return;
    if (f.size > 12 * 1024 * 1024) { alert(gcT("File troppo grande (max 12 MB).", "File too large (max 12 MB).")); return; }
    var rd = new FileReader();
    rd.onload = function () {
      /* i versanti OSM arrivano in background: aspettali, se non ci sono ancora */
      var ready = (typeof osmFullPending !== "undefined" && osmFullPending && osmFullPending.then) ? osmFullPending : Promise.resolve();
      if (typeof lrcModal === "function") lrcModal("<h3>" + gcT("Analizzo il giro...", "Analysing the ride...") + "</h3>");
      ready.then(function () {}, function () {}).then(function () { gcShow(gcAnalyze(rd.result, gcAllPasses()), f.name); });
    };
    rd.readAsText(f);
  });
  inp.click();
}

var GC_LAST = null;
function gcShow(res, fname) {
  GC_LAST = res; if (fname) res.fname = fname;
  if (res.err) {
    lrcModal("<h3>" + gcT("Non riesco a leggere il giro", "Can't read this ride") + "</h3><p class=\"lrc-sub\">"
      + (res.err === "noele"
        ? gcT("Il file non ha le quote. Da Strava, Garmin Connect o Komoot esporta il GPX originale dell'attivita': contiene l'altitudine.",
              "The file has no elevation. Export the original activity GPX from Strava, Garmin Connect or Komoot: it includes altitude.")
        : gcT("Nel file ci sono troppo pochi punti per essere un giro.", "Too few points in the file to be a ride."))
      + '</p><div class="lrc-btns"><button data-lrc="lrcClose">' + gcT("Chiudi", "Close") + "</button></div>");
    return;
  }
  var nNew = 0, h = "<h3>" + gcT("Salite nel giro", "Climbs in this ride") + "</h3>"
    + '<p class="lrc-sub">' + gcEsc(fname || "") + " &middot; " + gcNum(res.km) + " km &middot; +" + res.gain + " m. "
    + gcT("Il file resta sul tuo dispositivo: esce solo la salita che decidi di proporre.", "The file stays on your device: only the climb you choose to suggest leaves it.") + "</p>";
  if (!res.climbs.length) h += '<div class="lrc-empty">' + gcT("Nessuna salita sopra 1,5 km e 100 m di dislivello.", "No climbs above 1.5 km and 100 m of gain.") + "</div>";
  res.climbs.forEach(function (c, i) {
    var m = c.match, p = m.pass, title, st, act = "";
    if (m.kind === "known") { title = gcEsc(p.name) + (m.side ? " &middot; " + gcEsc(m.side) : ""); st = '<span class="lrc-st approved">' + gcT("gia' in LocaRide", "already in LocaRide") + "</span>"; act = '<button data-lrc="gcOpen" data-i="' + i + '">' + gcT("Apri", "Open") + "</button>"; }
    else if (m.kind === "via") { title = gcT("Sale verso ", "Climbs past ") + gcEsc(p.name); st = '<span class="lrc-st approved">' + gcT("nota", "known") + "</span>"; }
    else if (m.kind === "newside") { nNew++; title = gcEsc(p.name) + " &middot; " + gcT("versante nuovo", "new side"); st = '<span class="lrc-st pending">' + gcT("manca", "missing") + "</span>"; act = '<button class="lrc-go" data-lrc="gcPropose" data-i="' + i + '">' + gcT("Proponi", "Suggest") + "</button>"; }
    else { nNew++; title = gcT("Salita senza nome", "Unnamed climb") + " &middot; " + gcT("cima a ", "top at ") + Math.round(c.top[2]) + " m"; st = '<span class="lrc-st pending">' + gcT("manca", "missing") + "</span>"; act = '<button class="lrc-go" data-lrc="gcPropose" data-i="' + i + '">' + gcT("Proponi", "Suggest") + "</button>"; }
    c.title = title.replace(/<[^>]+>/g, "").replace(/&middot;/g, "-").replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"');
    act = '<button data-lrc="gcPreview" data-i="' + i + '">&#x1F441;&#xFE0F; ' + gcT("Vedi", "View") + "</button>" + act;
    h += '<div class="lrc-item">' + st + "<h4>" + title + "</h4>"
      + '<div class="lrc-meta">' + gcNum(c.km) + " km &middot; +" + c.gain + " m &middot; " + gcNum(c.avg) + "% " + gcT("medio", "avg")
      + (c.timing ? " &middot; <b>&#x23F1; " + gcDur(c.timing.sec) + "</b>" + (c.timing.vam ? " &middot; VAM " + c.timing.vam : "") : "") + "</div>"
      + (act ? '<div class="lrc-btns" style="margin-top:8px">' + act + "</div>" : "") + "</div>";
  });
  if (nNew) h += '<p class="lrc-sub" style="margin-top:10px">' + gcT("Le salite che mancano passano dalla revisione prima di comparire nella mappa.", "Missing climbs are reviewed before they appear on the map.") + "</p>";
  var nDone = res.climbs.filter(function (c) { return c.match.pass; }).length;
  h += '<div class="lrc-btns"><button data-lrc="lrcClose">' + gcT("Chiudi", "Close") + "</button>"
    + (res.climbs.length ? '<button data-lrc="gcDraw">' + gcT("Vedi sulla mappa", "Show on map") + "</button>" : "") + "</div>";
  /* le salite di passi noti possono finire tra "Le mie salite" (myclimbs.js) */
  if (nDone && typeof mcSaveFromGpx === "function")
    h += '<div class="lrc-btns" style="margin-top:8px"><button class="lrc-go" id="gc-save" data-lrc="mcSaveFromGpx">&#x2705; '
      + gcT("Segna come fatte", "Mark as climbed") + " (" + nDone + ")</button></div>"
      + '<div class="lrc-msg" id="gc-save-msg"></div>';
  lrcModal(h);
}

function gcPreview(i) {
  var c = GC_LAST && GC_LAST.climbs[i]; if (!c) return;
  if (typeof openPass !== "function") { gcDraw(); return; }
  lrcClose(); gcClear();
  var p = gcBuildPass(c, i, c.title || gcT("Salita dal GPX", "Climb from GPX"));
  openPass(p, true);
  /* passi noti entro 5 km: tracce tratteggiate in blu. Stanno in routeLines, quindi
     spariscono da sole quando chiudi il pannello o apri un'altra salita. */
  var near = gcNear(c, gcAllPasses(), 5), shown = 0;
  near.forEach(function (n) {
    (n.pass.versanti || []).forEach(function (v) {
      if (!v.track || v.track.length < 2 || typeof L === "undefined") return;
      var ln = L.polyline(v.track.map(function (q) { return [q[0], q[1]]; }), { color: "#2563eb", weight: 4, opacity: 0.6, dashArray: "6 8" }).addTo(map);
      ln.bindTooltip(gcEsc(n.pass.name) + (v.side ? " - " + gcEsc(v.side) : ""), { sticky: true });
      if (typeof routeLines !== "undefined") routeLines.push(ln);
      shown++;
    });
  });
  var m = c.match, canProp = m.kind === "new" || m.kind === "newside";
  var list = near.slice(0, 4).map(function (n) { return "<b>" + gcEsc(n.pass.name) + "</b> " + gcNum(n.km) + " km"; }).join(" &middot; ");
  var box = document.createElement("div");
  box.id = "gc-banner";
  box.style.cssText = "border:2px dashed #a855f7;border-radius:12px;padding:10px 12px;margin-bottom:12px;font-size:.84rem";
  box.innerHTML = "<b>&#x1F50E; " + gcT("Anteprima dal tuo GPX", "Preview from your GPX") + "</b> &middot; "
    + gcT("non e' ancora in LocaRide.", "not in LocaRide yet.")
    + '<div style="color:var(--txt2);margin-top:4px">'
    + (near.length
      ? gcT("Vicino alla cima: ", "Near the top: ") + list + (shown ? ". " + gcT("In blu tratteggiato le loro salite: se coincidono, questa c'e' gia'.", "Dashed blue: their climbs. If they overlap, this one already exists.") : ".")
      : gcT("Nessun passo noto entro 5 km dalla cima.", "No known pass within 5 km of the top."))
    + "</div>"
    + '<div class="lrc-btns" style="margin-top:8px">'
    + '<button data-lrc="gcShow">&#x2190; ' + gcT("Lista", "List") + "</button>"
    + (canProp ? '<button class="lrc-go" data-lrc="gcPropose" data-i="' + i + '">' + gcT("Proponi", "Suggest") + "</button>" : "")
    + "</div>";
  var body = document.querySelector("#dp .dp-body");
  if (body) body.insertBefore(box, body.firstChild);
}

function gcOpen(i) {
  var c = GC_LAST && GC_LAST.climbs[i]; if (!c || !c.match.pass) return;
  lrcClose();
  var p = c.match.pass;
  try { if (String(p.id).indexOf("osm-") === 0 || String(p.id).indexOf("usr-") === 0) openOsmD(p.id); else openD(p.id); } catch (e) {}
}

function gcPropose(i) {
  var c = GC_LAST && GC_LAST.climbs[i]; if (!c) return;
  lrcClose();
  lrcPropose(c.tr, { name: c.match.kind === "newside" ? c.match.pass.name : "" });
}

/* traccia del giro in grigio, salite nuove in viola, note in blu */
function gcDraw() {
  if (typeof L === "undefined" || typeof map === "undefined" || !GC_LAST || !GC_LAST.R) return;
  lrcClose();
  gcClear();
  var R = GC_LAST.R, all = [], i;
  for (i = 0; i < R.la.length; i += 2) all.push([R.la[i], R.lo[i]]);
  GC.layer = L.layerGroup().addTo(map);
  L.polyline(all, { color: "#64748b", weight: 3, opacity: 0.7 }).addTo(GC.layer);
  GC_LAST.climbs.forEach(function (c) {
    var col = (c.match.kind === "new" || c.match.kind === "newside") ? "#a855f7" : "#2563eb";
    L.polyline(c.tr.map(function (p) { return [p[0], p[1]]; }), { color: col, weight: 6, opacity: 0.9 }).addTo(GC.layer);
  });
  try { map.fitBounds(L.polyline(all).getBounds().pad(0.08)); } catch (e) {}
  var chip = document.createElement("button");
  chip.id = "gc-chip";
  chip.innerHTML = "&#x2715; " + gcT("Nascondi giro GPX", "Hide GPX ride");
  chip.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);top:70px;z-index:1200;border:none;border-radius:20px;padding:7px 14px;background:#334155;color:#fff;font-weight:700;font-size:.82rem;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.25)";
  chip.addEventListener("click", gcClear);
  document.body.appendChild(chip);
}
function gcClear() {
  if (GC.layer && typeof map !== "undefined") { try { map.removeLayer(GC.layer); } catch (e) {} }
  GC.layer = null;
  var c = document.getElementById("gc-chip"); if (c) c.parentNode.removeChild(c);
}

/* voce nel menu "+" (lo stesso di Proponi salita), aggiunta dall'esterno */
function gcWire() {
  if (typeof lrcFindMenus !== "function" || typeof lrcMenuItem !== "function") return;
  var m = lrcFindMenus().plus;
  if (!m || m._gcDone === 1) return;
  m._gcDone = 1;
  m.appendChild(lrcMenuItem("&#x1F50E;", typeof riHandleFiles === "function"
    ? gcT("Salite dai tuoi giri (GPX, FIT, zip)", "Climbs from your rides (GPX, FIT, zip)")
    : gcT("Salite da un giro (GPX)", "Climbs from a ride (GPX)"), gcPick));
}
function gcStart() {
  gcWire();
  new MutationObserver(function () { try { gcWire(); } catch (e) {} }).observe(document.body, { childList: true, subtree: true });
}
if (typeof document !== "undefined" && document.addEventListener) {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", gcStart); else gcStart();
}
