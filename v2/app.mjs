/*
 * LocaRide v2 - app shell: map (MapLibre, dark basemap, hillshade + 3D terrain), climbs in view,
 * road book, "Oggi si sale", profile + diary, ride mode, route builder. Hash routes: #/ (start)  #/mappa  #/s/<name> (or <id>)  #/oggi  #/profilo (#/diario)  #/giro
 * Data: the classic app's files (lib/data.mjs). Pure logic lives in lib/*.mjs (tested).
 */
// MapLibre 6 is ESM only (no global): the namespace keeps the maplibregl.Map/Marker/Popup/LngLatBounds calls as they were.
// The vendor folder is versioned by name; ?v= is only there because every v2 import carries it (test/v2-version).
import * as maplibregl from "./vendor/maplibre-gl-6.17.0/maplibre-gl.mjs?v=136";
import mlcontour from "./vendor/maplibre-contour-0.2.0/maplibre-contour.mjs?v=136";
import { loadIndex, loadWorld, onWorld, indexAt, inHome, addLive, inBounds, nearby, getClimb, geojson, cleanLabel, isGravel, placeHits, fewTrucks, COUNTRIES, countryNear, diffRange, moveRange, rangeText, DIFF_HI } from "./lib/data.mjs?v=136";
import { GRADE_STOPS, gradeColor, difficultyColor, num, kmTable, hardestKm, hardKm, sideIndex, profileShapes, kmShapes, trackWithEle, gpx, positionOnClimb, implausible, sideStats, eleAt, hairpins, climbMinutes, clock, traffic, TRUCKS, alongTrack, parseClimbHash, mapViewFrom, climbHash } from "./lib/climb.mjs?v=136";
import { findAll, didYouMean, vocabulary } from "./lib/find.mjs?v=136";
import { FAMOUS, SEARCH_EXAMPLES, readCards, miniProfile, nearCards, bestToday, packHere, unpackHere, homeRides } from "./lib/home.mjs?v=136";
import { guide, radioSamples } from "./lib/guide.mjs?v=136";
import { icon } from "./lib/icons.mjs?v=136";
import { poisNear } from "./lib/poi.mjs?v=136";
import { pointAfter, roadNames, roadLabel, fetchRoads, landmarkAt, turnLine } from "./lib/radiolocal.mjs?v=136";
import { dayVerdict, dayTemps, rideDay, verdictText, clothing, fetchForecast, fetchDaily, hourState, meteoSource } from "./lib/weather.mjs?v=136";
import { PROFILES, MAX_STOPS, legKey, joinLegs, isLong, cutPoints, brouterUrl, osrmUrl, parseBrouter, asSide, etaMinutes, climbsOnRoute, routeFeatures, surfaceFeatures, surfaceShares, encodeStops, decodeStops, ascent, fitTrack, encodeTrack, routeGpx, highestIdx, rideDoc, rideIsOld, decodeTrack, rideProfile, rideFeatures, riskyDescents, riskyFeatures, rideColor, UP_STOPS, DOWN_STOPS, BROUTER, islandStop, nearestIdx, stopIndexes, insertPos, profileSrcUrl, patchProfile, tunnelSummary, tunnelFeatures, roadSafetyProfile, ROAD_SAFETY_BASE, serverProfile, osrmSnaps, nextSnap, readHints } from "./lib/route.mjs?v=136";
import { getLang, setLang, startI18n, monthsFor, translate } from "./lib/i18n.mjs?v=136";
import { haloPx, compassOf, headingOf, nextMode, STALE_MS } from "./lib/locate.mjs?v=136";
import { distKm, nearest, arrowDeg, fmtDist } from "./lib/near.mjs?v=136";
import { BASEMAPS, basemap, DEFAULT_MAP, GIRO_MAP, notteRoads, CYCLE_SOURCE, cycleLayers, EXPORT_MAP, exportLayer, GLYPHS, TRAFFIC_SOURCE, trafficLayers, roadSigns } from "./lib/maps.mjs?v=136";
import { watchBasemap } from "./lib/basewatch.mjs?v=136";
import { currentUser, signIn, loadClimbs, diaryStats, bestOf, dur, loadRatings, signInEmail, signUpEmail, resetPassword, authError, submitVote, myVote, recentComments, sendReport, REV_MAX, saveRoute, listRoutes, deleteRoute, saveTrip, listTrips, deleteTrip, whoAmI, sendProposal, myProposals, withdrawProposal, pendingProposals, approvedProposals, reviewProposal, onUser, signOut, saveBikeCloud, loadBikeCloud, getPerson, myPersonName, savePerson, closePerson, shareRide, unshareRide, getShared, approvedOf } from "./lib/diary.mjs?v=136";
import { cleanName, nameProblem, personHash, parsePersonHash, personDoc, packClimbs, readPerson, trimRide, MAX as PERSON_MAX } from "./lib/people.mjs?v=136";
import { approvedClimbs, loadHidden } from "./lib/proposals.mjs?v=136";
import { SPORTS, sportOf, FOOT_PROFILES, FOOT_SETUPS, FOOT_FITNESS, footMinutes } from "./lib/sports.mjs?v=136";
import { SETUPS as TOUR_SETUPS, FITNESS, setupOf, fitnessOf, tourMinutes, cutDays, daySummary, placesOnSide, placesQuery } from "./lib/tour.mjs?v=136";
import { LEVELS, levelOf, nextLevel, points, facts, proposalProblem, proposalDoc, unflat, GLOBAL_LEVELS, pointsByArea } from "./lib/propose.mjs?v=136";
import { loadRegions, regionAt } from "./lib/regions.mjs?v=136";
import { installMode, shouldNudge, countVisit, snooze, SEEN_DAYS, newerRelease, UPDATE_AFTER_MS, linkDoor, androidLink, doorHash } from "./lib/install.mjs?v=136";
import { CARD_W, CARD_H, MAP_H, drawCard, roadbookHtml, roadbookTourHtml, dayRide } from "./lib/rideout.mjs?v=136";
import { tripBookHtml, legRows } from "./lib/tripbook.mjs?v=136";
import { POST, STORY, drawPost } from "./lib/postcard.mjs?v=136";
import { HOURS as LIVE_HOURS, POLL_MS, OLD_MS, secret, seal, unseal, liveHash, parseLiveHash, packFix, goodFix, dueToSend, ageOf } from "./lib/live.mjs?v=136";
import { PLACE, coordText, placeHash, parsePlaceHash, roadName, heightPixel, heightOf, drawPlace, reverseUrl, townOf } from "./lib/place.mjs?v=136";
import { KINDS, cleanBike, firstBike, readFront, readCassette, gearRange, ringLadder, climbInGear, gearWords, gearLadder, band } from "./lib/bike.mjs?v=136";
import { coppiFor, meteoTitle } from "./lib/coppi.mjs?v=136";
import { loadEvents, upcoming, forClimb, onDay, isoDay, EVENT_TYPES, EVENT_FILTERS, byMonth, eventKm, eventPoint, eventGroup, eventFeatures } from "./lib/events.mjs?v=136";
import { loadClosures, closureFor, closureInfo, blocked, closureTag } from "./lib/closures.mjs?v=136";
import { loadSfide, currentSfida, entro, CLUB_URL } from "./lib/club.mjs?v=136";
import { loadGiri, loadGiriSalite, giriForClimb, pickGiri, giroHash, seasonOf, STAGIONI, LIVELLI as GIRI_LIVELLI, goodMonthsText, monthRuns, PAGE as GIRI_PAGE } from "./lib/giri.mjs?v=136";
import { GEAR_WKG, CADENCE, SETUPS, setupKey, cleanSet, parts, gearChecks, gearsFor } from "./lib/gears.mjs?v=136";
import { AXIS_W, yTicks, kmAtX, pointAt, kmNear, lineGradient } from "./lib/profile.mjs?v=136";
import { metresPerPx, scaleBar, kmPoints, kmStep } from "./lib/mapmarks.mjs?v=136";
import { loadShade, shadeFor, shadeWord, shadeTone, shadeCauses } from "./lib/shade.mjs?v=136";
import { maneuvers, cumKm as navCum, gainLeft, follow as navFollowRoad, stopsAhead, sureOff, minutesLeft, pace as navPace, cueDist, thenLine, upcoming as navNext, fmtDistNav, routeBearing, voiceCue, voiceText, localCue, localText, reassureDue, reassureEvery, turnsPerKm, OK_CHOICES, fingerMoved, needsWakeLock, rerouteDue, rerouteDone, sayReroute, sidesByDistance, joinAt, joinLine, hintsOnTrack, spokenDist } from "./lib/nav.mjs?v=136";
import { allowed as statsAllowed, createSession, addClimb, addSearch, addAct, fromOf, shown, hidden, takeBatch } from "./lib/stats.mjs?v=136";
import { groupHash, parseGroupHash, groupMeta, readMeta, progress, nextMeet, groupRows, goodRider, gpxTrack, COLORS as GCOL, MAX_RIDERS, HOURS as GROUP_HOURS, EARLY, TICK_MS, mateSpot, spread, groupCue, groupWords, viaStops, WHERE_CHOICES } from "./lib/group.mjs?v=136";
import { nice, isBus, bikeRule, spreadOut, rides, MIN_KM, stopsUrl, planUrl, departIso, minuteOfDay, hm, dur as trDur, pickStations, itinView, bikeable, trainFeatures, loadBikeRules, roadTableUrl, roadKm, guessHours, toStation, dayTrip, BUFFER_MIN, stillToday, trainFrom, worthIt, missingLines } from "./lib/transit.mjs?v=136";
import { makeLine, groupStops } from "./lib/brq.mjs?v=136";
import { alongDem } from "./lib/dem.mjs?v=136";
import { gpxRides, sportIn, hasHeights, withHeights, MAX_FILE as GPX_MAX } from "./lib/gpxin.mjs?v=136";
import { getLeg, putLeg } from "./lib/legstore.mjs?v=136";
import { isTransit, MAX_PTS, dayStr, at, firstDate, newTrip, insertPt, addPt, removePt, movePt, wayBack, viaStations, near, encodeTrip, decodeTrip, goodIts, clock as tripClock, dayTotals, tripFeatures, getOff, likeDay, shiftIts, lineBetween, viaLine, gapOn, gapVia, viaGap, noBooking, EST_WAIT, tripTitle, tripDoc, tripDays, dayNo, namePt, legNear, reopenTrip } from "./lib/trip.mjs?v=136";

const LANG = getLang(), LOC = { en: "en-GB", es: "es-ES" }[LANG] || "it-IT";
globalThis.LR_DEC = LANG === "en" ? "." : ",";   // decimal separator for num() (lib/climb.mjs)

/* anonymous usage counts (Rick 16/11/2026, privacy page): only on locaride.app, never with Do Not Track / GPC.
   One small batch each time the page goes to the background; no cookie, no id. The Worker sums them per day. */
const USE = createSession(Date.now(), fromOf(document.referrer));
/* our own phones and computers: open locaride.app/?noncontarmi=1 once and that browser is never counted */
let mine = false;
try { if (/[?&]noncontarmi=1/.test(location.search)) localStorage.setItem("lr_nostat", "1"); mine = localStorage.getItem("lr_nostat") === "1"; } catch { /* private mode */ }
if (location.hostname === "locaride.app" && !mine && statsAllowed(navigator) && navigator.sendBeacon) {
  const flush = () => {
    hidden(USE);
    const b = takeBatch(USE, LANG);
    if (b) { try { navigator.sendBeacon("/api/ev", JSON.stringify(b)); } catch { /* best effort */ } }
  };
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); else shown(USE); });
  window.addEventListener("pagehide", () => { if (USE.shownAt != null) flush(); });
}
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const panel = $("#panel");
/* roads closed and events on the climbs (lib/events.mjs): loaded once, used by the climb page, Oggi and the Giro */
let EV = [];
const evReady = loadEvents().then((e) => { EV = e; }).catch(() => { /* optional file */ });
/* winter closures of the passes (lib/closures.mjs): climb page, Oggi and the Giro */
let WC = [];
const wcReady = loadClosures().then((w) => { WC = w; }).catch(() => { /* optional file */ });
const DESKTOP = () => matchMedia("(min-width: 900px)").matches;
const S = { paved: false, trucks: false, cc: "", poi: false, filter: "all", sel: null, side: 0, day: rideDay(new Date().getHours()), three: false, ride: null, oggi: null, evf: "tutti", giriS: seasonOf(), giriL: "tutti", giriN: GIRI_PAGE, ogR: ogRangeSaved(), ogW: ogWhereSaved() };
/* Oggi: the difficulty band to show (Rick 12/11/2026 the minimum, 15/11/2026 also the maximum), remembered on this device */
function ogRangeSaved() { try { return diffRange(localStorage.getItem("lr_ogmin"), localStorage.getItem("lr_ogmax")); } catch { return diffRange(); } }

/* ------------------------------------------------------------------ map */
const TERRAIN = { type: "raster-dem", tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"], encoding: "terrarium", tileSize: 256, maxzoom: 14, attribution: "Rilievo: Mapzen / AWS Terrain Tiles" };
const MAP_KEY = "lr_map";
let mapPref = DEFAULT_MAP; try { mapPref = basemap(localStorage.getItem(MAP_KEY)).id; } catch { /* private mode */ }
let BASE = basemap(mapPref);
const EMPTY = { type: "FeatureCollection", features: [] };
let GJ = null, SEL = EMPTY, SELM = EMPTY, SELG = null, KMS = [];                      // our data, re-added after every basemap switch
const map = new maplibregl.Map({
  container: "map", style: BASE.style,
  center: [10.6, 45.6], zoom: 6.4, maxPitch: 75, attributionControl: { compact: true }, hash: false
});
/* the credits start folded on the "i" (MapLibre opens them at load, a grey band across the map on a phone) */
map.once("idle", () => { const a = document.querySelector(".maplibregl-ctrl-attrib.maplibregl-compact-show"); if (a) a.classList.remove("maplibregl-compact-show"); });
/* our own control stack (zoom, north, 3D, locate) - MapLibre's NavigationControl overlapped it */
document.getElementById("bzin").addEventListener("click", () => map.zoomIn());
document.getElementById("bzout").addEventListener("click", () => map.zoomOut());
const bnorth = document.getElementById("bnorth");
bnorth.addEventListener("click", () => map.easeTo({ bearing: 0, pitch: S.three ? 58 : 0, duration: 600 }));
map.on("rotate", () => { const b = map.getBearing(); bnorth.firstElementChild.style.transform = `rotate(${-b}deg)`; bnorth.classList.toggle("off", Math.abs(b) > 2); });
/* the scale bar (Rick 29/12/2026): it lives in the map element, so it follows the map into the box of the climb page */
const mscale = document.createElement("div"); mscale.className = "mscale"; mscale.setAttribute("aria-hidden", "true"); mscale.dataset.noi18n = "";
mscale.innerHTML = "<span></span><i></i>"; map.getContainer().appendChild(mscale);
let scaleKey = "";
function paintScale() {
  const w = map.getContainer().clientWidth, b = scaleBar(metresPerPx(map.getCenter().lat, map.getZoom()), w < 900 ? 100 : 130, map.getPitch() > 10);
  const key = b ? b.text + b.px : ""; if (key === scaleKey) return;
  scaleKey = key; mscale.hidden = !b;
  if (b) { mscale.firstChild.textContent = b.text; mscale.lastChild.style.width = b.px + "px"; }
}
map.on("move", paintScale); map.on("resize", paintScale); paintScale();
/* turn and tilt like Google Earth (Rick 07/12/2026): hold the mouse wheel and drag, left/right turns, up/down tilts.
   MapLibre already does it with the right button or Ctrl+drag, and on phones with two fingers (twist to turn,
   slide up/down to tilt); the wheel button was the missing one. preventDefault stops the browser's autoscroll. */
{ const cv = map.getCanvas(); let mid = null;
  cv.addEventListener("mousedown", (e) => {
    if (e.button !== 1) return;
    e.preventDefault(); map.stop();
    mid = { x: e.clientX, y: e.clientY, b: map.getBearing(), p: map.getPitch() }; cv.style.cursor = "grabbing";
  });
  window.addEventListener("mousemove", (e) => {
    if (!mid) return;
    const pitch = Math.max(0, Math.min(map.getMaxPitch(), mid.p - (e.clientY - mid.y) * 0.3));
    map.jumpTo({ bearing: mid.b + (e.clientX - mid.x) * 0.4, pitch });
  });
  window.addEventListener("mouseup", (e) => { if (e.button === 1 && mid) { mid = null; cv.style.cursor = ""; } });
  cv.addEventListener("auxclick", (e) => { if (e.button === 1) e.preventDefault(); });   // no middle-click paste / new tab
}
/* basemap unreachable (offline, blocked network): the app must still work - plain dark ground, and the real map is
   tried again (lib/basewatch.mjs). It waits for the style, not for every tile: on a slow network the map no longer
   turns black for good while the 3D tiles are loading (12/12/2026) */
let mapLoaded = false;
map.once("load", () => { mapLoaded = true; });
const baseWatch = watchBasemap(map, { style: () => BASE.style,
  fallback: { version: 8, glyphs: GLYPHS, sources: {}, layers: [{ id: "bg", type: "background", paint: { "background-color": "#0B0F14" } }] } });
window.addEventListener("online", () => baseWatch.online());

const DIFF_COLOR = ["step", ["get", "d"], "#5B8DEF", 4, "#F2C14E", 6, "#F28C38", 8, "#E5484D", 10, "#C04BD6"];
function tuneBasemap() {
  // "Ciclabile": the bike network over the light vector map, under the labels (lib/maps.mjs cycleLayers)
  if (BASE.cycle && map.getSource(CYCLE_SOURCE)) {
    const before = firstSymbolId();
    for (const l of cycleLayers()) if (!map.getLayer(l.id)) { try { map.addLayer(l, before); } catch { /* style without the layer */ } }
  }
  // "Notte+": the dark style with readable roads (layer ids differ between styles: match loosely)
  if (BASE.id !== "notte") return;
  for (const l of map.getStyle().layers) {
    const paint = notteRoads(l);
    if (paint) for (const [k, v] of Object.entries(paint)) { try { map.setPaintProperty(l.id, k, v); } catch { /* not every layer takes every property */ } }
  }
}
function firstSymbolId() { const l = map.getStyle().layers.find((x) => x.type === "symbol"); return l && l.id; }

/* km marks: the number is drawn in the picture, so no font of the map style is needed. A basemap switch drops the
   pictures: they are put back with the layers */
const kmGeo = () => ({ type: "FeatureCollection", features: KMS.map((p) => ({ type: "Feature", properties: { k: p.k }, geometry: { type: "Point", coordinates: [p.lon, p.lat] } })) });
let kmEvery = 0;
const kmFilter = () => (kmEvery ? ["==", ["%", ["get", "k"], kmEvery], 0] : ["==", ["get", "k"], -1]);
function kmPictures() {
  const R = 3, d = 22;
  for (const { k } of KMS) {
    if (map.hasImage("km-" + k)) continue;
    const cv = document.createElement("canvas"); cv.width = cv.height = d * R;
    const x = cv.getContext("2d"); if (!x) return;
    x.scale(R, R); x.beginPath(); x.arc(d / 2, d / 2, d / 2 - 1, 0, 7); x.fillStyle = "#fff"; x.fill(); x.lineWidth = 1.6; x.strokeStyle = "#0B0F14"; x.stroke();
    x.fillStyle = "#0B0F14"; x.font = `600 ${k > 99 ? 10 : 13}px Barlow, system-ui, sans-serif`; x.textAlign = "center"; x.fillText(k, d / 2, d / 2 + 4.6);
    map.addImage("km-" + k, x.getImageData(0, 0, d * R, d * R), { pixelRatio: R });
  }
}
/* how many numbers fit is known when the map stops */
function paintKm() {
  const s = kmStep(KMS.map((p) => ({ k: p.k, ...map.project([p.lon, p.lat]) })));
  if (s === kmEvery) return;
  kmEvery = s; if (map.getLayer("kms")) map.setFilter("kms", kmFilter());
}
map.on("moveend", paintKm);

/* our sources and layers: added on the first style and again after every basemap switch */
function addOurLayers() {
  if (!map.getSource("dem")) map.addSource("dem", TERRAIN);
  if (BASE.hillshade && !map.getLayer("hillshade")) map.addLayer({ id: "hillshade", type: "hillshade", source: "dem", paint: { "hillshade-shadow-color": "#05080C", "hillshade-highlight-color": "#3A4D63", "hillshade-accent-color": "#1A2531", "hillshade-exaggeration": BASE.id === "notte" ? 0.55 : 0.3 } }, firstSymbolId());
  if (map.getSource("climbs")) return;
  map.addSource("climbs", { type: "geojson", data: GJ || EMPTY });
  map.addSource("sel", { type: "geojson", data: SEL });
  // the other sides of the climb (and the admin preview): thin, under the chosen one; no blur (it made the line look out of focus)
  map.addLayer({ id: "sel-glow", type: "line", source: "sel", filter: ["==", ["get", "sel"], 1], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#0B0F14", "line-width": ["interpolate", ["linear"], ["zoom"], 9, 6, 14, 11], "line-opacity": 0.9 } });
  map.addLayer({ id: "sel-line", type: "line", source: "sel", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["get", "c"], "line-width": ["interpolate", ["linear"], ["zoom"], 9, ["case", ["==", ["get", "sel"], 1], 3.5, 1.2], 14, ["case", ["==", ["get", "sel"], 1], 7, 2.5]], "line-opacity": ["case", ["==", ["get", "sel"], 1], 1, 0.4] } });
  // the chosen side: ONE line, dark border + colour shading along the climb (style "C", lib/profile.mjs lineGradient)
  map.addSource("selm", { type: "geojson", data: SELM, lineMetrics: true });
  map.addLayer({ id: "selm-case", type: "line", source: "selm", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#0B0F14", "line-width": ["interpolate", ["linear"], ["zoom"], 9, 6, 14, 11], "line-opacity": 0.9 } });
  map.addLayer({ id: "selm-line", type: "line", source: "selm", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#F28C38", "line-width": ["interpolate", ["linear"], ["zoom"], 9, 3.5, 14, 7] } });
  if (SELG) map.setPaintProperty("selm-line", "line-gradient", SELG);
  map.addSource("route", { type: "geojson", data: EMPTY });
  map.addSource("route-surf", { type: "geojson", data: EMPTY });
  map.addSource("route-risk", { type: "geojson", data: EMPTY });
  // steep, twisty descents: a yellow band under the line + a dot where each one starts
  map.addLayer({ id: "route-risk", type: "line", source: "route-risk", filter: ["==", ["geometry-type"], "LineString"], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#FFD60A", "line-width": 16, "line-opacity": 0.7 } });
  map.addLayer({ id: "route-case", type: "line", source: "route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#0B0F14", "line-width": 8, "line-opacity": 0.85 } });
  map.addLayer({ id: "route-line", type: "line", source: "route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["get", "c"], "line-width": 4.5 } });
  // the finger's target for dragging the line (28/11/2026, tested on a phone: the 4.5 px line was missed by 20 px
  // and the map panned instead): invisible, 26 px wide
  map.addLayer({ id: "route-hit", type: "line", source: "route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#000", "line-width": 26, "line-opacity": 0.01 } });
  map.addLayer({ id: "route-surf", type: "line", source: "route-surf", paint: { "line-color": "#E8EDF2", "line-width": 2, "line-dasharray": [1, 2.5] } });
  map.addSource("route-tun", { type: "geojson", data: EMPTY });
  map.addLayer({ id: "route-tun", type: "line", source: "route-tun", layout: { "line-cap": "butt" }, paint: { "line-color": "#0B0F14", "line-width": 7, "line-opacity": 0.9 } });
  // "Treno + bici": the train part of the Giro, dashed blue under the ride (lib/transit.mjs trainFeatures)
  map.addSource("route-train", { type: "geojson", data: EMPTY });
  map.addLayer({ id: "route-train", type: "line", source: "route-train", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#5B8DEF", "line-width": 4, "line-dasharray": [2, 1.6] } });
  map.addLayer({ id: "route-riskpt", type: "circle", source: "route-risk", filter: ["==", ["geometry-type"], "Point"], paint: { "circle-color": "#FFD60A", "circle-radius": 8, "circle-stroke-color": "#0B0F14", "circle-stroke-width": 3 } });
  map.addSource("poi", { type: "geojson", data: EMPTY });
  map.addLayer({ id: "poi-dot", type: "circle", source: "poi", minzoom: POI_ZOOM, layout: { visibility: S.poi ? "visible" : "none" }, paint: { "circle-color": ["match", ["get", "k"], "water", "#38BDF8", "#E8EDF2"], "circle-radius": ["interpolate", ["linear"], ["zoom"], 11, 3, 15, 6], "circle-stroke-color": "#0B0F14", "circle-stroke-width": 1.2 } });
  map.addLayer({ id: "c-glow", type: "circle", source: "climbs", paint: { "circle-color": DIFF_COLOR, "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, 4, 9, 9, 13, 16], "circle-opacity": 0.22, "circle-blur": 0.8 } });
  map.addLayer({ id: "c-dot", type: "circle", source: "climbs", paint: { "circle-color": DIFF_COLOR, "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, 1.6, 9, 4, 13, 7], "circle-stroke-color": "#0B0F14", "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 5, 0, 9, 1.2] } });
  map.addLayer({ id: "c-lab", type: "symbol", source: "climbs", minzoom: 9.5, layout: { "text-field": ["get", "name"], "text-font": ["Noto Sans Regular"], "text-size": 12, "text-offset": [0, 1.1], "text-anchor": "top", "text-optional": true, "symbol-sort-key": ["-", 0, ["get", "d"]] }, paint: { "text-color": "#E8EDF2", "text-halo-color": "#0B0F14", "text-halo-width": 1.4 } });
  // the kilometres of the chosen side, numbered as in the profile (lib/mapmarks.mjs)
  kmPictures();
  map.addSource("kms", { type: "geojson", data: kmGeo() });
  map.addLayer({ id: "kms", type: "symbol", source: "kms", filter: kmFilter(), layout: { "icon-image": ["concat", "km-", ["get", "k"]], "icon-allow-overlap": true, "icon-ignore-placement": true } });
  setTraffic(trafficOn);
  setContours(contoursOn);
  map.addSource("cur", { type: "geojson", data: EMPTY });
  map.addLayer({ id: "cur-dot", type: "circle", source: "cur", paint: { "circle-radius": 7, "circle-color": "#E8EDF2", "circle-stroke-color": "#0B0F14", "circle-stroke-width": 3 } });
  // "Bici + treno": lime what is ridden, dashed blue what is carried, the places with their names
  map.addSource("trip", { type: "geojson", data: EMPTY }); map.addSource("trip-pt", { type: "geojson", data: EMPTY });
  map.addLayer({ id: "trip-case", type: "line", source: "trip", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#0B0F14", "line-width": 8, "line-opacity": 0.85 } });
  map.addLayer({ id: "trip-b", type: "line", source: "trip", filter: ["==", ["get", "k"], "b"], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#C8F560", "line-width": 4.5 } });
  map.addLayer({ id: "trip-t", type: "line", source: "trip", filter: ["==", ["get", "k"], "t"], layout: { "line-join": "round" }, paint: { "line-color": "#7FA8FF", "line-width": 4.5, "line-dasharray": [2, 1] } });
  map.addLayer({ id: "trip-dot", type: "circle", source: "trip-pt", paint: { "circle-radius": 5, "circle-color": "#E8EDF2", "circle-stroke-color": "#0B0F14", "circle-stroke-width": 3 } });
  map.addLayer({ id: "trip-lab", type: "symbol", source: "trip-pt", layout: { "text-field": ["get", "name"], "text-font": ["Noto Sans Regular"], "text-size": 14, "text-offset": [0, 1], "text-anchor": "top" }, paint: { "text-color": "#FFFFFF", "text-halo-color": "#0B0F14", "text-halo-width": 2 } });
  tripPaint();
  // the Eventi page: one pin per event, pins too close together become one with their number (Rick 01/01/2027)
  map.addSource("evs", { type: "geojson", data: EMPTY, cluster: true, clusterRadius: 30, clusterMaxZoom: 11 }); map.addSource("ev-cl", { type: "geojson", data: EMPTY });
  const edge = { "circle-stroke-color": "#0B0F14", "circle-stroke-width": 2.5 };
  map.addLayer({ id: "ev-cl", type: "circle", source: "ev-cl", paint: { "circle-radius": 6, "circle-color": "#E8EDF2", ...edge } });
  map.addLayer({ id: "ev-cl-lab", type: "symbol", source: "ev-cl", layout: { "text-field": ["get", "name"], "text-font": ["Noto Sans Regular"], "text-size": 14, "text-offset": [0, 0.9], "text-anchor": "top" }, paint: { "text-color": "#FFFFFF", "text-halo-color": "#0B0F14", "text-halo-width": 2 } });
  map.addLayer({ id: "ev-dot", type: "circle", source: "evs", filter: ["!", ["has", "point_count"]], paint: { "circle-radius": 9, "circle-color": ["match", ["get", "g"], "pro", EV_COLOR.pro, "free", EV_COLOR.free, EV_COLOR.ride], ...edge } });
  map.addLayer({ id: "ev-many", type: "circle", source: "evs", filter: ["has", "point_count"], paint: { "circle-radius": ["step", ["get", "point_count"], 14, 6, 17, 15, 21], "circle-color": "#E8EDF2", ...edge } });
  map.addLayer({ id: "ev-num", type: "symbol", source: "evs", filter: ["has", "point_count"], layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": ["Noto Sans Bold"], "text-size": 14, "text-allow-overlap": true }, paint: { "text-color": "#0B0F14" } });
  evMap();
  applyFilter(); paintRoute(); rideVisible(panel.dataset.mode === "giro"); if (S.poi) loadPoi();
  if (S.three) map.setTerrain({ source: "dem", exaggeration: 1.35 });
  if (GRP.see) groupLine(true);
}
map.on("style.load", () => { tuneBasemap(); addOurLayers(); if (NAV.on && NAV.own && NAV.t) navDraw(NAV.t); });   // a new basemap while navigating keeps the line
/* basemap switch: the user's pick is remembered; the Giro switches to Ciclabile by itself (auto) */
function setBase(id, auto = false) {
  const b = basemap(id);
  if (!auto) { mapPref = b.id; try { localStorage.setItem(MAP_KEY, b.id); } catch { /* private mode */ } }
  if (b.id === BASE.id) return;
  // a shared link (#/giro?...&s=escursione) switches the map while the first style is still loading: a setStyle
  // then left the map black (24/11/2026). Switch once the first style is in.
  if (!mapLoaded) { map.once("load", () => setBase(id, auto)); return; }
  BASE = b; baseWatch.picked(); map.setStyle(b.style, { diff: false });
}
/* Isoipse (Rick 07/12/2026): contour lines drawn in the browser from the Terrarium DEM already used for the
   hillshade and the 3D (maplibre-contour, shared web worker from a blob: URL, allowed by worker-src). On unless the
   rider unticks them (Rick 29/12/2026); only that choice is saved, under a new key: the old "lr_contours" held "0" for
   everybody, chosen or not. Thin line every 10-50 m by zoom, thicker index line with the height in metres. */
const CONTOUR_KEY = "lr_isoipse";
let contoursOn = (() => { try { return localStorage.getItem(CONTOUR_KEY) !== "0"; } catch { return true; } })();
let demContour = null;
function contourSource() {
  if (!demContour) {
    demContour = new mlcontour.DemSource({ url: TERRAIN.tiles[0], encoding: "terrarium", maxzoom: 13, worker: true });
    demContour.setupMaplibre(maplibregl);
  }
  return { type: "vector", maxzoom: 15, attribution: TERRAIN.attribution, tiles: [demContour.contourProtocolUrl({
    thresholds: { 10: [100, 500], 11: [100, 500], 12: [50, 250], 13: [20, 100], 14: [20, 100], 15: [10, 50] },
    elevationKey: "ele", levelKey: "level", contourLayer: "contours" })] };
}
function contourLayers(dark) {
  const col = dark ? "#9FB3C6" : "#8A7A5C", lab = dark ? "#DCE6EF" : "#5E5440", halo = dark ? "#0E141B" : "#F2EFE6";
  return [{ id: "contour-line", type: "line", source: "contours", "source-layer": "contours", minzoom: 10,
    paint: { "line-color": col, "line-opacity": dark ? 0.45 : 0.6, "line-width": ["match", ["get", "level"], 1, 1.3, 0.6] } },
  { id: "contour-lab", type: "symbol", source: "contours", "source-layer": "contours", minzoom: 12, filter: [">", ["get", "level"], 0],
    layout: { "symbol-placement": "line", "symbol-spacing": 220, "text-max-angle": 30, "text-field": ["concat", ["number-format", ["get", "ele"], {}], " m"], "text-font": ["Noto Sans Bold"], "text-size": ["interpolate", ["linear"], ["zoom"], 12, 11, 15, 13] },
    paint: { "text-color": lab, "text-halo-color": halo, "text-halo-width": 2 } }];
}
function setContours(on, byHand = false) {
  contoursOn = on;
  if (byHand) try { localStorage.setItem(CONTOUR_KEY, on ? "1" : "0"); } catch { /* private mode */ }
  if (!map.isStyleLoaded() && !map.getSource("climbs")) return;            // addOurLayers() calls it again
  const dark = BASE.id === "notte" || BASE.id === "satellite";
  if (on && !map.getLayer("contour-line")) {
    if (!map.getSource("contours")) map.addSource("contours", contourSource());
    const before = map.getLayer("sel-glow") ? "sel-glow" : undefined;    // under the climbs and the ride
    for (const l of contourLayers(dark)) map.addLayer(l, before);
  } else if (!on && map.getLayer("contour-line")) { map.removeLayer("contour-lab"); map.removeLayer("contour-line"); }
}
/* main roads over any basemap (lib/maps.mjs trafficLayer), remembered like the basemap */
const TRAFFIC_KEY = "lr_traffic";
let trafficOn = (() => { try { return localStorage.getItem(TRAFFIC_KEY) === "1"; } catch { return false; } })();
function setTraffic(on) {
  trafficOn = on;
  try { localStorage.setItem(TRAFFIC_KEY, on ? "1" : "0"); } catch { /* private mode */ }
  if (!map.isStyleLoaded() && !map.getSource("climbs")) return;            // addOurLayers() calls it again
  if (on && !map.getLayer("traffic")) {
    if (!map.getSource("traffic")) map.addSource("traffic", TRAFFIC_SOURCE);
    const dark = BASE.id === "notte" || BASE.id === "satellite", top = map.getLayer("sel-glow") ? "sel-glow" : undefined;   // under the climbs and the ride
    signPictures(roadSigns(dark));
    for (const l of trafficLayers(dark)) map.addLayer(l, l.type === "line" && map.getLayer("cyc-case") ? "cyc-case" : top);   // the cycleways stay on top of the roads
  } else if (!on && map.getLayer("traffic")) for (const l of trafficLayers()) if (map.getLayer(l.id)) map.removeLayer(l.id);
  roadLegend();
}
function signPictures(signs) {
  const R = 2, w = 24, h = 18;
  for (const { id, fill, edge } of signs) {
    const cv = document.createElement("canvas"); cv.width = w * R; cv.height = h * R; const x = cv.getContext("2d"); if (!x) return;
    const box = (m, r, c) => { x.fillStyle = c; x.beginPath(); x.roundRect(m, m, w * R - 2 * m, h * R - 2 * m, r); x.fill(); };
    box(0, 10, edge); box(3, 7, fill);
    if (map.hasImage(id)) map.removeImage(id);
    map.addImage(id, x.getImageData(0, 0, w * R, h * R), { pixelRatio: R, stretchX: [[14, 34]], stretchY: [[12, 24]], content: [9, 6, 39, 30] });
  }
}
/* the legend says what is on the map now: roads when they are on, cycleways on the Ciclabile map */
function roadLegend() {
  const dark = BASE.id === "notte" || BASE.id === "satellite";
  for (const [id, on] of [["#trafLeg", trafficOn], ["#cycLeg", !!BASE.cycle]]) { const lg = $(id); if (lg) { lg.hidden = !on; lg.classList.toggle("lt", !dark); } }
}
for (const id of ["#trafLeg", "#cycLeg"]) { const lg = $(id); if (lg) {
  const tg = () => { const o = lg.classList.toggle("open"); lg.setAttribute("aria-expanded", String(o)); };
  lg.addEventListener("click", tg); lg.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tg(); } });
} }
$("#bmaps").addEventListener("click", () => {
  const d = openDialog(`<form method="dialog" class="dform maps"><h2>Mappe</h2>
    <div class="mlist">${BASEMAPS.map((b) => `<button type="button" data-map="${b.id}" aria-pressed="${b.id === BASE.id}"><i style="background:${b.swatch}"></i><b>${esc(b.label)}</b><span>${esc(b.sub)}</span></button>`).join("")}</div>
    <label class="tgl"><input type="checkbox" id="trafChk" ${trafficOn ? "checked" : ""}><span><b>Strade trafficate</b><small>Autostrade, strade principali e secondarie in evidenza col loro numero, su ogni mappa: di solito più auto e camion. È la classe della strada, non un conteggio del traffico.</small></span></label>
    <label class="tgl"><input type="checkbox" id="contChk" ${contoursOn ? "checked" : ""}><span><b>Isoipse</b><small>Curve di livello ogni 10-50 m secondo lo zoom, con la quota: si vede subito dove la strada sale ripida.</small></span></label>
    <p class="note small mu">Nel Giro la mappa passa da sola a Ciclabile; uscendo torna la tua.</p>
    <button class="btn" value="x">Chiudi</button></form>`);
  d.querySelectorAll("[data-map]").forEach((b) => b.addEventListener("click", () => { setBase(b.dataset.map); closeDialog(); }));
  $("#trafChk").addEventListener("change", (e) => setTraffic(e.target.checked));
  $("#contChk").addEventListener("change", (e) => setContours(e.target.checked, true));
});

map.on("load", async () => {
  const st = await loadIndex();
  // the classic ride importer (classic-bridge.js) matches rides against these globals
  window.PASSES_DATA = st.climbs.filter((c) => c.curated);
  window.osmPasses = st.climbs.filter((c) => !c.curated);
  drawClimbs(st);
  worldSoon();
  // approved rider proposals, live from Firestore (23/11/2026: Piani di Bobbio approved and never shown)
  Promise.all([approvedProposals(), loadHidden()]).then(([docs, hide]) => {
    if (!addLive(approvedClimbs(docs, hide))) return;
    window.osmPasses = st.climbs.filter((c) => !c.curated);
    drawClimbs(st);
    if (/^#\/s\/usr-/.test(location.hash)) route();
  }).catch(() => {});
  // delegated handlers: registered once, they follow the layer ids through every basemap switch
  map.on("click", "poi-dot", (e) => {
    const f = e.features && e.features[0]; if (!f || giroOn() || held() || GRP.see) return;
    const at = f.geometry && f.geometry.coordinates ? f.geometry.coordinates : [e.lngLat.lng, e.lngLat.lat];
    const pop = new maplibregl.Popup({ closeButton: false, className: "pop" }).setLngLat(at)
      .setHTML(`<div class="popn"><div><b>${esc(f.properties.n)}</b>${f.properties.n !== f.properties.l ? `<br><span>${esc(f.properties.l)}</span>` : ""}</div><button type="button" class="ib sm navgo" aria-label="Naviga fin qui" title="Naviga fin qui">${ICON.nav}</button></div>`).addTo(map);
    pop.getElement().querySelector(".navgo").addEventListener("click", () => { pop.remove(); navTo({ lat: at[1], lon: at[0] }); });
  });
  for (const id of ["c-dot", "c-glow"]) {
    map.on("click", id, (e) => { if (giroOn() || held() || fixedMap()) return; const f = e.features && e.features[0]; if (f) { tipDone("dots"); peek(f.properties.id); } });
    map.on("mouseenter", id, () => { map.getCanvas().style.cursor = "pointer"; });
    map.on("mouseleave", id, () => { map.getCanvas().style.cursor = ""; });
  }
  map.on("click", giroClick);
  for (const id of ["ev-dot", "ev-many"]) {
    map.on("click", id, (e) => { const f = e.features && e.features[0]; if (f && !held()) evTap(f); });
    map.on("mouseenter", id, () => { map.getCanvas().style.cursor = "pointer"; }); map.on("mouseleave", id, () => { map.getCanvas().style.cursor = ""; });
  }
  lineDrag();
  pointTouch();
  applyFilter();
  if (panel.dataset.mode === "home" && panel.querySelector("#hNear")) { const h = knownHere(); if (h) homeBox(h, (HOMEW && HOMEW.show) || []); }   // the page is there already: only the map moves
  else route();
});
function drawClimbs(st) {
  GJ = geojson(st.climbs);
  GJ.features.forEach((f) => { f.properties.disc = /^osm-rt/.test(f.properties.id) ? 1 : 0; });
  if (map.getSource("climbs")) map.getSource("climbs").setData(GJ);
}
/* the climbs outside Europe come only when the rider goes there (lib/data.mjs, "Light start") */
function worldSoon() { const c = map.getCenter(); if (map.getZoom() < 2.5 || !inHome(c.lat, c.lng)) loadWorld(); }
map.on("moveend", worldSoon);
onWorld((st) => {
  window.osmPasses = st.climbs.filter((c) => !c.curated);
  if (mapLoaded) drawClimbs(st);
  if (FIND) { FIND.climbs = st.climbs; FIND.vocab = null; dispatchEvent(new Event("lr-find")); }
  if (panel.dataset.mode === "list") renderList();
});
/* the ride importer (js/rideimport.js) compares a ride with every climb: rides abroad too */
if (window.riHandleFiles) { const go = window.riHandleFiles; window.riHandleFiles = (files) => loadWorld().then(() => go(files)); }
let listT = null;
map.on("moveend", () => { if (panel.dataset.mode !== "list") return; clearTimeout(listT); listT = setTimeout(renderList, 120); });
/* The panel needs the data, not the map: render as soon as the index is in, even when the map is slow
   to fire "load" (slow tile server, a tab opened in the background, headless CI). The map's load
   handler runs route() again to draw the climb and the layers. Seen on 31/10: an empty page while the
   map waited. */
if (/^(#\/?)?$/.test(location.hash)) queueMicrotask(route);   // the start page waits for nothing (only for this file to be read to its end)
else loadIndex().then(() => { if (!mapLoaded) route(); }).catch(() => {});

function applyFilter() {
  let f = S.filter === "hard" ? ["all", [">=", ["get", "d"], 8], ["!=", ["get", "q"], 1]] : S.filter === "top" ? ["all", [">=", ["get", "d"], 10], ["!=", ["get", "q"], 1]] : S.filter === "new" ? ["==", ["get", "disc"], 1] : null;
  const all = [f, S.paved && ["==", ["get", "gr"], 0], S.trucks && ["==", ["get", "tk"], 0], S.cc && ["==", ["get", "cc"], S.cc]].filter(Boolean);
  f = all.length > 1 ? ["all", ...all] : all[0] || null;
  for (const id of ["c-dot", "c-glow", "c-lab"]) if (map.getLayer(id)) map.setFilter(id, f);
}
function passesFilter(c) {
  const d = c.difficulty || 0;
  if (S.paved && isGravel(c)) return false;
  if (S.trucks && !fewTrucks(c)) return false;
  if (S.cc && c.cc !== S.cc) return false;
  if ((S.filter === "hard" || S.filter === "top") && c.q) return false;   // implausible gradients are not "hard"
  return S.filter === "hard" ? d >= 8 : S.filter === "top" ? d >= 10 : S.filter === "new" ? /^osm-rt/.test(c.id) : true;
}
document.querySelectorAll(".chips button[data-filter]").forEach((b) => b.addEventListener("click", () => {
  S.filter = b.dataset.filter;
  document.querySelectorAll(".chips button[data-filter]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  applyFilter(); if (panel.dataset.mode === "list") renderList();
}));

$("#bpaved").addEventListener("click", (e) => {
  S.paved = !S.paved; e.currentTarget.setAttribute("aria-pressed", String(S.paved));
  applyFilter(); if (panel.dataset.mode === "list") renderList();
});
$("#btrucks").addEventListener("click", (e) => {
  S.trucks = !S.trucks; e.currentTarget.setAttribute("aria-pressed", String(S.trucks));
  applyFilter(); if (panel.dataset.mode === "list") renderList();
});
/* zone = the data zone a climb comes from (one per country; climbs near a border may sit in the
   neighbour's zone): a menu with the counts, the map flies to the chosen zone */
$("#bzone").addEventListener("click", async () => {
  const st = await loadIndex(), n = new Map(Object.entries(st.zones));
  const list = [...n.entries()].sort((a, b) => (COUNTRIES[a[0]] || a[0]).localeCompare(COUNTRIES[b[0]] || b[0], "it"));
  const d = openDialog(`<form method="dialog" class="dform zones"><h2>Zona</h2>
    <button type="button" class="zr" data-cc="" aria-pressed="${!S.cc}"><span>Tutte le zone</span><small>${esc(st.total.toLocaleString(LOC))}</small></button>
    ${list.map(([k, v]) => `<button type="button" class="zr" data-cc="${esc(k)}" aria-pressed="${S.cc === k}"><span>${esc(COUNTRIES[k] || k)}</span><small>${esc(v.toLocaleString(LOC))}</small></button>`).join("")}
    <p class="note small mu">Le salite vicino a un confine possono stare nella zona del Paese accanto.</p>
    <button class="btn" value="x">Chiudi</button></form>`);
  d.querySelectorAll("[data-cc]").forEach((b) => b.addEventListener("click", async () => {
    S.cc = b.dataset.cc; closeDialog();
    const bz = $("#bzone"); bz.setAttribute("aria-pressed", String(!!S.cc)); bz.textContent = S.cc ? (COUNTRIES[S.cc] || S.cc) + " ▾" : "Zona ▾";
    applyFilter();
    if (S.cc) {
      const cc = S.cc;
      if (st.climbs.filter((c) => c.cc === cc).length < st.zones[cc]) { await loadWorld(); if (S.cc !== cc) return; }
      const pts = st.climbs.filter((c) => c.cc === S.cc), la = pts.map((c) => c.lat).sort((a, b2) => a - b2), lo = pts.map((c) => c.lon).sort((a, b2) => a - b2);
      const q = (a, x) => a[Math.min(a.length - 1, Math.max(0, Math.round(x * (a.length - 1))))];   // 2nd-98th percentile: one stray point does not zoom out to Europe
      if (pts.length) map.fitBounds([[q(lo, 0.02), q(la, 0.02)], [q(lo, 0.98), q(la, 0.98)]], { padding: DESKTOP() ? { top: 80, bottom: 40, left: 480, right: 60 } : { top: 140, bottom: 260, left: 20, right: 20 }, duration: 900 });
    }
    if (panel.dataset.mode === "list") renderList();
  }));
});
/* the map button cycles the three languages: it -> en -> es -> it; it shows the next one */
const NEXT_LANG = { it: "en", en: "es", es: "it" }[LANG] || "en";
$("#blang").textContent = NEXT_LANG.toUpperCase();
$("#blang").setAttribute("aria-label", { it: "Passa all'italiano", en: "Switch to English", es: "Cambiar a español" }[NEXT_LANG]);
$("#blang").setAttribute("data-noi18n", "");
$("#blang").addEventListener("click", () => { setLang(NEXT_LANG); location.reload(); });
/* "Oggi" title: an h1 (never auto-translated, h1 holds climb names), so it is written in every language here */
const OG_TITLE = { it: ["Dove salire oggi", "Dove salire domani", "Dove salire dopodomani"], en: ["Where to climb today", "Where to climb tomorrow", "Where to climb the day after tomorrow"], es: ["Dónde subir hoy", "Dónde subir mañana", "Dónde subir pasado mañana"] };
/* default names of the ride stops: shown inside name slots (.nm, never auto-translated) and in the road book */
const STOP_L = { it: ["Partenza", "Arrivo", "Tappa", "Passaggio"], en: ["Start", "Finish", "Stop", "Via point"], es: ["Salida", "Llegada", "Punto", "Punto de paso"] }[LANG] || ["Partenza", "Arrivo", "Tappa", "Passaggio"];
function ogTitle(day) { return (OG_TITLE[LANG] || OG_TITLE.it)[day] || OG_TITLE.it[0]; }
$("#b3d").addEventListener("click", (e) => set3d(!S.three, e.currentTarget));
function set3d(on, btn = $("#b3d"), quiet = false) {
  S.three = on; btn.setAttribute("aria-pressed", String(on));
  if (!map.getSource("dem")) return;
  map.setTerrain(on ? { source: "dem", exaggeration: 1.35 } : null);
  map.easeTo({ pitch: on ? 58 : 0, duration: 900 });
  if (on && !quiet) rotHint();
}
/* the first time 3D goes on: how to turn and tilt the map, for a phone or for a mouse */
function rotHint() {
  try { if (localStorage.getItem("lr_hint_rot")) return; localStorage.setItem("lr_hint_rot", "1"); } catch { return; }
  const touch = matchMedia("(pointer: coarse)").matches;
  const H = {
    it: ["Tieni premuta la rotella e trascina per girare e inclinare la mappa (va bene anche il tasto destro). La bussola la rimette a nord.",
         "Due dita per girare la mappa, due dita in su o in giù per inclinarla. La bussola la rimette a nord."],
    en: ["Hold the wheel and drag to turn and tilt the map (right-click works too). The compass puts north back on top.",
         "Twist two fingers to turn the map, slide two fingers up or down to tilt it. The compass puts north back on top."],
    es: ["Mantén pulsada la rueda y arrastra para girar e inclinar el mapa (también con el botón derecho). La brújula vuelve a poner el norte arriba.",
         "Gira el mapa con dos dedos y deslízalos arriba o abajo para inclinarlo. La brújula vuelve a poner el norte arriba."]
  }[LANG] || null;
  if (!H) return;
  const d = document.createElement("div"); d.textContent = H[touch ? 1 : 0];   // longer and wider than toast(): a tip to read
  d.style.cssText = "position:fixed;left:50%;top:76px;transform:translateX(-50%);z-index:30;background:#E8EDF2;color:#0B0F14;padding:10px 16px;border-radius:18px;font-weight:600;width:max-content;max-width:min(92vw,520px);text-align:center;line-height:1.35";
  d.addEventListener("click", () => d.remove()); document.body.appendChild(d); setTimeout(() => d.remove(), 7000);
}
/* ---- my position: a blue dot, live (Rick, 11/11/2026; lib/locate.mjs). One DOM marker moved on every fix,
   no style layers (it survives basemap switches). The GPS stops when the page is hidden (battery) and restarts. */
const ME = { mode: "off", watch: null, pos: null, mk: null, el: null, compass: null, raf: 0, first: true };
const blocBtn = $("#bloc");
function meButton() {
  blocBtn.setAttribute("aria-pressed", String(ME.mode === "follow"));
  blocBtn.classList.toggle("trk", ME.mode === "free");
  blocBtn.setAttribute("aria-label", ME.mode === "follow" ? "Nascondi la mia posizione" : "Mostra e segui la mia posizione");
}
function mePaint() {
  ME.raf = 0;
  const p = ME.pos; if (!p) return;
  if (!ME.mk) {
    ME.el = document.createElement("div"); ME.el.className = "mepos";
    ME.el.innerHTML = '<i class="halo"></i><i class="cone"></i><i class="dot"></i>';
    ME.mk = new maplibregl.Marker({ element: ME.el, rotationAlignment: "map", pitchAlignment: "map" }).setLngLat([p.lon, p.lat]).addTo(map);
  }
  ME.mk.setLngLat([p.lon, p.lat]);
  ME.el.style.setProperty("--halo", haloPx(p.acc, p.lat, map.getZoom()) + "px");
  const hd = headingOf(p, ME.compass);
  ME.el.classList.toggle("hd", hd != null); if (hd != null) ME.el.style.setProperty("--hd", Math.round(hd) + "deg");
  ME.el.classList.toggle("stale", Date.now() - p.t > STALE_MS);
}
const meSoon = () => { if (!ME.raf) ME.raf = requestAnimationFrame(mePaint); };
function meFix(g) {
  const c = g.coords;
  ME.pos = { lat: c.latitude, lon: c.longitude, acc: c.accuracy, heading: c.heading, speed: c.speed, t: Date.now() };
  meSoon();
  if (ME.mode !== "follow" || NAV.on) return;   // navigating: the navigator owns the camera
  const at = [ME.pos.lon, ME.pos.lat];
  if (ME.first) { ME.first = false; map.flyTo({ center: at, zoom: Math.max(map.getZoom(), 14), duration: 900 }); }
  else if (!map.isMoving()) map.easeTo({ center: at, duration: 500 });
}
function meError(e) {
  if (e && e.code === 1) { toast("Posizione non consentita: attivala nelle impostazioni del browser"); meStop(); }
  else if (!ME.pos) toast("Cerco il segnale GPS…");
}
function meWatch(on) {
  if (on && ME.watch == null) ME.watch = navigator.geolocation.watchPosition(meFix, meError, { enableHighAccuracy: true, maximumAge: 3000, timeout: 20000 });
  if (!on && ME.watch != null) { navigator.geolocation.clearWatch(ME.watch); ME.watch = null; }
}
function onCompass(e) { const h = compassOf(e, (screen.orientation && screen.orientation.angle) || 0); if (h != null) { ME.compass = h; meSoon(); } }
function meCompass(on) {
  const ev = "ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation";
  if (!on) { removeEventListener(ev, onCompass); ME.compass = null; return; }
  const go = () => addEventListener(ev, onCompass);
  // iOS asks once, and only from a tap: no answer = no cone, the dot works the same
  if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") DeviceOrientationEvent.requestPermission().then((r) => { if (r === "granted") go(); }).catch(() => {});
  else go();
}
function meStop() {
  ME.mode = "off"; ME.first = true; meWatch(false); meCompass(false);
  if (ME.mk) { ME.mk.remove(); ME.mk = null; ME.el = null; }
  ME.pos = null; meButton();
}
blocBtn.addEventListener("click", () => {
  if (!navigator.geolocation) { toast("Posizione non disponibile su questo dispositivo"); return; }
  if (nextMode(ME.mode) === "off") { meStop(); return; }
  const was = ME.mode; ME.mode = "follow"; meButton();
  if (was === "off") { ME.first = true; meWatch(true); meCompass(true); }
  else if (ME.pos) map.flyTo({ center: [ME.pos.lon, ME.pos.lat], zoom: Math.max(map.getZoom(), 14), duration: 700 });
});
map.on("dragstart", () => { if (ME.mode === "follow") { ME.mode = "free"; meButton(); } });   // you moved the map: stop following, keep the dot
map.on("zoom", () => { if (ME.mk) meSoon(); });
document.addEventListener("visibilitychange", () => { if (ME.mode !== "off") meWatch(!document.hidden); });

/* ---- "Vicino a me" (Rick, 11/11/2026; lib/near.mjs): from the blue dot to water, a bar or a climb.
   "Naviga": the real bike navigator (BRouter route from where you are, turn by turn, voice), the same one as the
   Giro and the climbs; it replaced "Guidami" (a straight-line arrow). "Percorso": the route in the Giro, ready for
   the bike computer. Climbs: "Apri" (the green ▲ there navigates to the bottom of a side) + "Percorso". */
const NEAR = { kind: "water" };
const bnear = $("#bnear");
const ARROW = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l7 18-7-4.2-7 4.2z" fill="currentColor"/></svg>';
async function nearList(kind) {
  const p = ME.pos;
  if (!p) return { items: [], covered: true };
  if (kind === "climb") {
    await indexAt(p.lat, p.lon);
    const cs = nearby(p.lat, p.lon, 30, 400).map((c) => ({ id: c.id, name: c.name, lat: c.lat, lon: c.lon, sub: c.difficulty ? "difficoltà " + c.difficulty + "/10" : "", shut: shutTag(c) }));
    return { items: nearest(p, cs, 5, 30), covered: true };
  }
  const d = 0.06;   // ~6 km around you: the 0.25-degree POI cells it touches
  let r; try { r = await poisNear([[p.lat - d, p.lon - d], [p.lat + d, p.lon + d]]); } catch { r = { points: [], covered: false }; }
  return { items: nearest(p, (r.points || []).filter((x) => x.kind === (kind === "bar" ? "food" : "water")), 5, 8), covered: r.covered };
}
async function nearDialog(kind = NEAR.kind) {
  NEAR.kind = kind;
  const K = [["water", "Acqua"], ["bar", "Bar e cibo"], ["climb", "Salite"]];
  openDialog(`<div class="dform near"><div class="dh"><h2>Vicino a me</h2><button type="button" class="ib" data-close aria-label="Chiudi">${ICON.close}</button></div>
    <button type="button" class="btn nearlv" id="nearLive">${LIVE_ICON}<span>Condividi dove sono</span></button>
    <div class="seg" role="group" aria-label="Cosa cerchi">${K.map(([k, l]) => `<button type="button" data-k="${k}" aria-pressed="${k === kind}">${l}</button>`).join("")}</div>
    <div id="nearOut"><p class="note">Cerco intorno a te…</p></div></div>`);
  $("#nearLive").addEventListener("click", liveDialog);
  dlg.querySelectorAll("[data-k]").forEach((b) => b.addEventListener("click", () => nearDialog(b.dataset.k)));
  if (!ME.pos) {   // asked before "where am I": find it, then the list ("Niente qui intorno" was not true, 30/12/2026)
    const box = $("#nearOut"); box.innerHTML = `<p class="note">Cerco il segnale GPS…</p>`;
    if (ME.mode === "off") blocBtn.click();
    for (let i = 0; i < 80 && !ME.pos && ME.mode !== "off" && box.isConnected; i++) await new Promise((r) => setTimeout(r, 250));
    if (!box.isConnected) return;
    if (!ME.pos) { box.innerHTML = `<p class="note">Posizione non disponibile: attiva il GPS</p>`; return; }
    box.innerHTML = `<p class="note">Cerco intorno a te…</p>`;
  }
  const { items, covered } = await nearList(kind);
  const out = $("#nearOut");
  if (!out || NEAR.kind !== kind) return;
  if (!items.length) { out.innerHTML = `<p class="note">${covered ? "Niente qui intorno." : "Qui non abbiamo ancora acqua e bar: li aggiungiamo zona per zona."}</p>`; return; }
  const hd = headingOf(ME.pos, ME.compass) ?? map.getBearing();
  out.innerHTML = `<ul class="nl">${items.map((x, i) => `<li><span class="na" style="transform:rotate(${Math.round(arrowDeg(x.brg, hd))}deg)">${ARROW}</span>
      <span class="nt"><b>${esc(x.name || x.label)}</b>${x.shut || ""}<small>${esc(fmtDist(x.km, LANG))}${x.name && x.label ? " · " + esc(x.label) : ""}${x.sub ? " · " + esc(x.sub) : ""}</small></span>
      <span class="nb">${x.id ? `<button type="button" class="btn" data-open="${i}">Apri</button>` : `<button type="button" class="btn pri navb" data-go="${i}">${ICON.nav}Naviga</button>`}<button type="button" class="btn" data-route="${i}">Percorso</button></span></li>`).join("")}</ul>
    <p class="note small">Distanze in linea d'aria. «Naviga» ti guida svolta per svolta sulla strada in bici; «Percorso» la mette nel Giro, pronta per il ciclocomputer.</p>`;
  out.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => { closeDialog(); const x = items[+b.dataset.go]; navTo({ lat: x.lat, lon: x.lon }); }));
  out.querySelectorAll("[data-open]").forEach((b) => b.addEventListener("click", () => { closeDialog(); location.hash = climbHash(items[+b.dataset.open].id); }));
  out.querySelectorAll("[data-route]").forEach((b) => b.addEventListener("click", () => {
    const x = items[+b.dataset.route], p = ME.pos; if (!p) return;
    closeDialog(); location.hash = "#/giro?p=" + encodeStops([{ lat: p.lat, lon: p.lon }, { lat: x.lat, lon: x.lon, id: x.id || null }]);
  }));
}
bnear.addEventListener("click", () => nearDialog());


/* ------------------------------------------------------------------ search */
/* One box for everything we know (Rick 24/12/2026): climbs, recommended rides, events (lib/find.mjs), then places
   (Nominatim). Rides and events are fetched when the rider touches the box, not at start. */
let FIND = null;
async function findReady() {
  if (FIND) return FIND;
  const st = await loadIndex();
  FIND = { climbs: st.climbs, giri: [], eventi: [], over: new Map(), season: seasonOf(), nameOf: (id) => { const c = st.byId.get(String(id)); return c && c.name; } };
  evReady.then(() => { FIND.eventi = upcoming(EV, isoDay(new Date()), 730); FIND.vocab = null; });
  Promise.all([GIRI || loadGiri(), GIRI_SAL || loadGiriSalite().catch(() => ({}))]).then(([g, sal]) => {
    GIRI = g; if (Object.keys(sal).length) GIRI_SAL = sal;
    for (const [cid, ids] of Object.entries(sal)) { const n = FIND.nameOf(cid); if (n) for (const id of ids) { if (!FIND.over.has(id)) FIND.over.set(id, []); FIND.over.get(id).push(n); } }
    FIND.giri = g; FIND.vocab = null; dispatchEvent(new Event("lr-find"));
  }).catch(() => { /* climbs and events still found */ });
  return FIND;
}
const FIND_T = { salite: "Salite", giri: "Giri", eventi: "Eventi" };
const evWhen = (e) => new Date(e.date + "T12:00:00").toLocaleDateString(LOC, { weekday: "short", day: "numeric", month: "short", ...(e.date.slice(0, 4) !== String(new Date().getFullYear()) ? { year: "numeric" } : {}) });
const FIND_ROW = {
  salite: (c) => [climbHash(c.id), `<span data-noi18n>${esc(c.name)}</span>${shutTag(c)}`, c.elevation ? `<small data-noi18n>${esc(c.elevation)} m</small>` : ""],
  giri: (g) => [giroHash(g), `<span data-noi18n>${esc(g.nome)}</span>`, `<small data-noi18n>${esc(num(g.calcolo.km, 0))} km · +${esc(num(g.calcolo.disl, 0))} m</small>`],
  eventi: (e) => ["#/eventi?e=" + encodeURIComponent(e.id), `<span data-noi18n>${esc(e.name)}</span>`, `<small data-noi18n>${esc(evWhen(e))}</small>`]
};
function searchBox(input, list, form) {
  let placeT = null, placeCtl = null, places = [], useT = null, more = "", fix = null, asked = "";   // asked = the last text the place search has answered (or failed) for
  const paint = () => {
    const txt = input.value.trim(), groups = FIND && txt.length > 1 ? findAll(txt, FIND, more) : [];
    fix = null;
    if (FIND && !groups.length && txt.length > 3) {
      if (!FIND.vocab) FIND.vocab = vocabulary([FIND.climbs.map((c) => c.name), FIND.giri.map((g) => g.nome), FIND.eventi.map((e) => e.name)]);
      fix = didYouMean(txt, FIND.vocab);
    }
    list.innerHTML = (fix ? `<li><button type="button" data-fix><span><span>Forse cercavi</span> <b data-noi18n>${esc(fix)}</b></span></button></li>` : "")
      + groups.map(({ k, list: l, total }) => `<li class="rh">${FIND_T[k]}</li>` + l.map((x) => { const [h, a, b] = FIND_ROW[k](x); return `<li><a href="${esc(h)}" data-hit="${k}">${a}${b}</a></li>`; }).join("")
        + (total > l.length && more !== k ? `<li><button type="button" class="rmore" data-more="${k}">Mostra tutti (${Math.min(40, total)})</button></li>` : "")).join("")
      + (places.length ? `<li class="rh">Località</li>` + places.map((p, i) => `<li><button type="button" data-pl="${i}"><span data-noi18n>${esc(p.name)}</span><small data-noi18n>${esc(p.sub)}</small></button></li>`).join("") : "");
    if (!list.innerHTML && FIND && txt.length > 2 && asked === txt) list.innerHTML = `<li class="rno">Non trovo niente con questo nome. Prova con il passo o con il paese più vicino.</li>`;
    list.hidden = !list.innerHTML;
    // no climb with these words in Europe, and no European town either: look in the rest of the world (the list is drawn again when it is in)
    if (FIND && txt.length > 2 && asked === txt && !groups.some((g) => g.k === "salite") && !places.some((p) => inHome(p.lat, p.lon))) loadWorld();
  };
  const close = () => { list.hidden = true; input.value = ""; places = []; more = ""; input.blur(); };
  input.addEventListener("focus", () => findReady().then(() => { if (input.value.trim()) paint(); }));
  addEventListener("lr-find", () => { if (input.isConnected && document.activeElement === input) paint(); });
  input.addEventListener("input", () => {
    places = []; more = ""; if (FIND) paint(); else findReady().then(paint);
    clearTimeout(placeT); if (placeCtl) placeCtl.abort();
    const txt = input.value.trim();
    // anonymous count of what people look for, after a pause; "zero" = nothing of ours and no place found (lib/stats.mjs)
    clearTimeout(useT);
    useT = setTimeout(() => { if (input.value.trim() === txt) addSearch(USE, txt, !list.querySelector("[data-hit],[data-pl]")); }, 1500);
    if (txt.length < 3) return;
    // places (towns, valleys, roads) from Nominatim: ~1 request/s, so debounced
    placeT = setTimeout(async () => {
      placeCtl = new AbortController();
      try {
        const r = await fetch("https://nominatim.openstreetmap.org/search?" + new URLSearchParams({ q: txt, format: "jsonv2", limit: "5", "accept-language": LANG }), { signal: placeCtl.signal, headers: { Accept: "application/json" } });
        const j = await r.json();
        if (input.value.trim() !== txt) return;
        places = placeHits(j, more ? 5 : 3);
      } catch { /* aborted or offline: only what is ours */ }
      if (input.value.trim() === txt) { asked = txt; paint(); }
    }, 450);
  });
  list.addEventListener("click", (e) => {
    const t = e.target.closest("[data-hit],[data-pl],[data-more],[data-fix]"); if (!t) return;
    if (t.dataset.more) { more = t.dataset.more; paint(); return; }
    if (t.hasAttribute("data-fix")) { input.value = fix; input.dispatchEvent(new Event("input")); input.focus(); return; }
    clearTimeout(useT); addSearch(USE, input.value, false);
    if (t.dataset.pl != null) {
      const p = places[+t.dataset.pl]; close();
      if (location.hash !== "#/mappa") location.hash = "#/mappa";
      if (p.bb) map.fitBounds(p.bb, { padding: 40, maxZoom: 12.5, duration: 900 }); else map.flyTo({ center: [p.lon, p.lat], zoom: 11.5 });
      return;
    }
    if (t.getAttribute("href") === location.hash) route();
    setTimeout(close);                                // after the link has been followed
  });
  form.addEventListener("submit", (e) => { e.preventDefault(); const b = list.querySelector("a[data-hit],button"); if (b) b.click(); });
  return { close, paint };
}
const q = $("#q"), results = $("#results");
searchBox(q, results, $(".search"));

/* ------------------------------------------------------------------ water and food on the map */
$("#bpoi").addEventListener("click", (e) => {
  S.poi = !S.poi; e.currentTarget.setAttribute("aria-pressed", String(S.poi));
  for (const id of ["poi-dot"]) if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", S.poi ? "visible" : "none");
  if (S.poi) { if (map.getZoom() < POI_ZOOM) toast("Avvicinati per vedere acqua e bar"); loadPoi(); }
});
const POI_ZOOM = 11;
let poiSeq = 0;
async function loadPoi() {
  const src = map.getSource && map.getSource("poi");
  if (!S.poi || !src || map.getZoom() < POI_ZOOM) return;
  const b = map.getBounds(), seq = ++poiSeq;
  let r;
  try { r = await poisNear([[b.getSouth(), b.getWest()], [b.getNorth(), b.getEast()]]); } catch { r = null; }
  if (seq !== poiSeq || !r) return;
  src.setData({ type: "FeatureCollection", features: r.points.map((p) => ({ type: "Feature", properties: { k: p.kind, n: p.name || p.label, l: p.label }, geometry: { type: "Point", coordinates: [p.lon, p.lat] } })) });
}
map.on("moveend", () => { if (S.poi) loadPoi(); });

/* ------------------------------------------------------------------ router */
window.addEventListener("hashchange", () => { results.hidden = true; q.value = ""; route(); });   // search results never follow the rider to another page
/* where we are in the history of this visit: the back arrow goes back to the page the rider came from, and only
   when there is one of ours behind (a climb opened from Google goes to the start instead of leaving the site) */
let depth = -1, lastHash = "", wentBack = false;
function stampHistory() {
  const st = history.state;
  wentBack = !!(st && Number.isInteger(st.lr) && st.lr < depth);
  if (st && Number.isInteger(st.lr)) depth = st.lr;
  else {
    depth += 1;
    try { history.replaceState({ ...(st || {}), lr: depth, from: lastHash, ...(PEEK ? { peek: true } : {}) }, "", location.href); } catch { /* sandboxed */ }
  }
  PEEK = false;
  lastHash = location.hash;
}
/* a tap on a dot (Rick 29/12/2026): the map stays, the climb comes as a small card; its page opens from there. From one
   card to the next the address is replaced, so "back" is always the map; the view the rider had is given back too */
let PEEK = false;
function peek(id) {
  const h = climbHash(id, { map: true }), st = history.state;
  if (h === location.hash) return;
  if (panel.dataset.mode === "list") S.cam = { center: map.getCenter(), zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch(), three: S.three };
  if (mapViewFrom(st) === "map" && document.body.classList.contains("clmap")) { history.replaceState(st, "", h); route(); }
  else { PEEK = true; location.hash = h; }
}
function camBack() {
  const k = S.cam; S.cam = null; if (!k) return;
  if (S.three !== k.three) set3d(k.three, undefined, true);
  map.easeTo({ center: k.center, zoom: k.zoom, bearing: k.bearing, pitch: k.pitch, duration: 700 });
}
function goBack(fallback = "#/") { if (depth > 0) history.back(); else location.replace(fallback); }
function route() {
  if (location.hash === "#/giro?gpx") { history.replaceState(history.state, "", "#/giro"); takeShared(); }
  stampHistory();
  const h = location.hash || "#/";
  document.querySelectorAll(".tabs a").forEach((a) => a.removeAttribute("aria-current"));
  const tab = h.startsWith("#/mappa") || h.startsWith("#/s/") || h.startsWith("#/p/") || h.startsWith("#/live/") || h.startsWith("#/gruppo/") ? "map" : h.startsWith("#/eventi") ? "eventi" : h.startsWith("#/profilo") || h.startsWith("#/diario") || h.startsWith("#/u/") ? "profilo" : h.startsWith("#/viaggio") || h.startsWith("#/cicloviaggio") ? "viaggio" : h.startsWith("#/giro") || h.startsWith("#/giri") ? "giro" : "home";
  const t = document.querySelector(`.tabs a[data-tab="${tab}"]`); if (t) t.setAttribute("aria-current", "page");
  const cl = parseClimbHash(h);
  if (cl) {
    // same climb, other view (page <-> map): nothing is loaded or drawn again, the page keeps its scroll
    if (S.sel && String(S.sel.id) === cl.id && panel.dataset.mode === "climb" && panel.querySelector(".cl")) return setClimbView(cl.map ? "map" : "page");
    S.view = cl.map ? "map" : "page";
    return openClimb(cl.id, cl.da);
  }
  clearSel();
  pinOff(); const pt = parsePlaceHash(h); if (pt) return openPoint(pt);
  const lv = parseLiveHash(h); if (lv) return openLive(lv);
  const gr = parseGroupHash(h); if (gr) return openGroup(gr);
  if (tab !== "map") S.cam = null;
  if (h.startsWith("#/guida")) return renderGuide();
  if (tab === "viaggio") return renderTrip(h);
  if (h.startsWith("#/oggi")) return renderOggi();
  if (tab === "eventi") return renderEventi(new URLSearchParams(h.split("?")[1] || "").get("e") || "");
  if (h.startsWith("#/giri")) return renderGiri();
  if (h.startsWith("#/u/")) return renderPerson(parsePersonHash(h));
  if (tab === "profilo") return renderDiario();
  if (tab === "giro") return openGiro(h);
  if (tab === "map") { renderList(); camBack(); } else renderHome();
  if (S.engaged) setTimeout(() => nudgeInstall(true), 1500);
}

function setMode(m) {
  if (panel.dataset.mode === "home" && panel.querySelector("#hNear")) S.homeY = panel.scrollTop;
  mapOut(); closeMapCard(); if (TRIP.on) { TRIP.on = false; TRIP.pick = null; TRIP.drag = false; map.getCanvas().style.cursor = ""; pinOff(); tripPaint(); }
  if (m !== "giro") S.giroOpen = false;
  if (m === "giro" && panel.dataset.mode !== "giro") setBase(sportOf(G.sport).map === "topo" ? "topo" : GIRO_MAP, true);   // building a ride: roads first (paths: the topographic map)
  else if (m !== "giro" && panel.dataset.mode === "giro") setBase(mapPref, true);          // back to the rider's map
  if (m === "climb" || m === "giro") hideInstallCard();          // the card never sits on a climb or a ride
  panel.dataset.mode = m; panel.scrollTop = 0;
  document.body.classList.toggle("inner", m === "climb" || m === "giro"); document.body.classList.toggle("ev", m === "eventi");   // the filters and the colours of the climbs say nothing about the events
  document.body.classList.toggle("home", m === "home" || m === "diario");   // both are whole pages, without the map's own search and buttons
  panel.toggleAttribute("data-nosnippet", m !== "home");
  document.body.classList.toggle("ingiro", m === "giro"); rideVisible(m === "giro");
  if (m !== "giro") { panel.style.height = ""; delete panel.dataset.sheet; sheetVar(); clearPad(); }
  evMap();
}

/* ------------------------------------------------------------------ the climb is a full page (Rick 24/12/2026; on the
   computer too since 25/12: "imitate Climbfinder", not a column next to the map)
   The page covers the screen; the box "La strada" holds the REAL map (the #map element is moved inside it: one
   WebGL context, no second map to load) and opens the map view: whole-screen map, "Torna alla salita" on top and a
   low card with the profile, so a finger on it still moves the dot along the road. */
const mapEl = $("#map"), mapNext = mapEl.nextElementSibling;
const mapBox = () => panel.querySelector("#mapBox");
function mapOut() { if (mapEl.parentElement !== document.body) { document.body.insertBefore(mapEl, mapNext); mapEl.classList.remove("boxed"); map.resize(); } }
function mapToBox() {
  const box = mapBox();
  if (!box || NAV.on) return mapOut();
  if (mapEl.parentElement !== box) { box.prepend(mapEl); mapEl.classList.add("boxed"); map.resize(); }
}
const climbSide = () => { const vs = ((S.sel && S.sel.versanti) || []).filter((v) => v.distance_km > 0); return vs[S.side] || vs[0] || null; };
function closeMapCard() { document.body.classList.remove("clmap"); const o = $("#mapCard"); if (o) { o.remove(); pinOff(); seeStop(); groupHide(); } }   // the list redraws at every move: the computer's menu stays
function setClimbView(view) {
  const on = view === "map";
  S.view = view; closeMapCard();
  document.body.classList.toggle("clmap", on);
  const c = S.sel, v = c && climbSide();
  if (panel.dataset.mode !== "climb" || !c || !panel.querySelector(".cl")) return;
  if (!on) {
    mapToBox();
    if (v) { wireProfile($("#climbProf"), v, ...profSize()); tip("prof", $("#climbProf"), DESKTOP() ? "Passa sul profilo col mouse: vedi quota e pendenza in ogni punto." : "Scorri il dito sul profilo: vedi quota e pendenza in ogni punto."); }
    flyToClimb(c, v);
    return;
  }
  mapOut();
  const card = document.createElement("section"); card.id = "mapCard";
  const small = mapViewFrom(history.state) === "map", d = c.difficulty || 0;          // small = from a dot of the map
  card.className = "mapcard" + (small ? " small" : "");
  const wc = closureFor(WC, c.lat, c.lon), shut = shutTag(c) || (wc && blocked(wc, isoDay(new Date())) ? ` <span class="wck">chiuso d'inverno</span>` : "");
  card.innerHTML = `<button type="button" class="tolist" id="toPage">${ICON.back}<span>${small ? "Torna alla mappa" : "Torna alla salita"}</span></button>
    <div class="mcb"><div class="mct"><b data-noi18n>${esc(c.name)}</b>${v ? `<small data-noi18n>${esc(v.side || "")} · ${esc(num(v.distance_km))} km · ${esc(num(sideStats(v).avg))}%</small>` : ""}${small && (d || shut) ? `<small class="mcd">${d ? `<span class="badge" style="background:${difficultyColor(d)}" data-noi18n>${esc(d)}/10</span>` : ""}${shut}</small>` : ""}</div>
      ${v ? (small ? `<button type="button" class="ib" id="mapNav" aria-label="Naviga" title="Naviga">${ICON.nav}</button>` : `<button type="button" class="btn pri" id="mapNav">Naviga</button>`) : ""}</div>
    ${v ? `<figure class="prof" id="mapProf">${profSvg(v, 96, 8, "Profilo altimetrico " + c.name, [], null, CW, true)}</figure>` : ""}
    ${small ? `<button type="button" class="btn pri mco" id="openPage">Apri la salita</button>` : ""}`;
  document.body.appendChild(card);
  if (small) {
    const page = () => { location.hash = climbHash(c.id); };
    $("#toPage").addEventListener("click", () => { if (/^#\/mappa/.test((history.state && history.state.from) || "")) history.back(); else location.replace("#/mappa"); });
    $("#openPage").addEventListener("click", page);
    card.querySelector(".mct").addEventListener("click", page);
  } else $("#toPage").addEventListener("click", () => { const f = parseClimbHash(history.state && history.state.from); if (f && f.id === String(c.id) && !f.map) history.back(); else location.replace(climbHash(c.id)); });
  if (v) {
    wireProfile($("#mapProf"), v, 96, 8, CW);
    $("#mapNav").addEventListener("click", () => navPickSide(c, (c.versanti || []).filter((x) => x.distance_km > 0), v));
  }
  document.documentElement.style.setProperty("--card-h", Math.round(card.querySelector(".mcb").getBoundingClientRect().height + (v ? 130 : 24) + (small ? 60 : 0)) + "px");
  flyToClimb(c, v);
}
matchMedia("(min-width: 900px)").addEventListener("change", () => { if (panel.dataset.mode === "climb" && panel.querySelector(".cl")) { mapOut(); renderClimb(); } else if (panel.dataset.mode === "eventi") renderEventi(); else if (panel.dataset.mode === "home") mapToBox(); });

/* ------------------------------------------------------------------ a point of the map (lib/place.mjs, Rick 29/12/2026)
   Right click on the computer: a menu next to the pin. Long press on the phone, or a link received (#/p/lat,lon): the same
   things in the low card. The point is in the link only: nothing is saved. */
const PT = { pin: null, pop: null, held: 0, seq: 0 };
const PIN = `<svg width="34" height="44" viewBox="-53 -145 106 150" aria-hidden="true"><path d="M0 0C-18-44-46-58-46-92A46 46 0 0 1 46-92C46-58 18-44 0 0Z" fill="#C8F560" stroke="#0B0F14" stroke-width="9" stroke-linejoin="round"/><circle cy="-92" r="17" fill="#0B0F14"/></svg>`;
function held() { return Date.now() - PT.held < 700; }                 // the click that ends a long press
function pinOff() { PT.seq++; if (PT.pin) PT.pin.remove(); PT.pin = null; const p = PT.pop; PT.pop = null; if (p) p.remove(); }
function pinOn(p) {
  const el = document.createElement("div"); el.innerHTML = PIN; el.style.pointerEvents = "none"; el.style.lineHeight = "0";
  PT.pin = new maplibregl.Marker({ element: el, anchor: "bottom" }).setLngLat([p.lon, p.lat]).addTo(map);
}
function roadHere(p) {
  const out = []; for (const [id, src] of Object.entries((map.getStyle() || {}).sources || {})) if (src.type === "vector" && id !== "contours") { try { out.push(...map.querySourceFeatures(id, { sourceLayer: "transportation_name" })); } catch { /* not this source */ } }
  return roadName(p, out);
}
async function heightAt(p) {
  try {
    const h = heightPixel(p.lat, p.lon), r = await fetch(TERRAIN.tiles[0].replace("{z}", h.z).replace("{x}", h.x).replace("{y}", h.y)); if (!r.ok) return null;
    const im = await createImageBitmap(await r.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" }), cv = document.createElement("canvas"); cv.width = cv.height = 1;
    const x = cv.getContext("2d"); x.drawImage(im, -h.px, -h.py); return heightOf(...x.getImageData(0, 0, 1, 1).data);
  } catch { return null; }
}
/* name, height and the nearest climb, each when it is ready; the climb is as the crow flies */
async function pointFacts(p, paint) {
  const my = PT.seq, f = { road: roadHere(p), ele: null, near: null }, put = () => { if (my === PT.seq) paint(f); };
  put();
  await Promise.all([heightAt(p).then((e) => { f.ele = e; put(); }), loadIndex().then((st) => { f.near = nearest(p, st.climbs, 1, 25)[0] || null; put(); }).catch(() => {}),
    f.road ? null : new Promise((r) => { map.once("idle", r); setTimeout(r, 6000); }).then(() => { f.road = roadHere(p); put(); })]);
  return f;
}
const pointHead = (p, f) => `<b${f.road ? " data-noi18n" : ""}>${f.road ? esc(f.road) : "Punto sulla mappa"}</b><small data-noi18n>${coordText(p.lat, p.lon)}${f.ele != null ? ` · ${esc(f.ele)} m` : ""}</small>${f.near ? `<small data-noi18n>${esc(f.near.name)} · ${esc(fmtDist(f.near.km, LANG))}</small>` : ""}`;
function pointDo(k, p, f) {
  if (k === "share") return sharePoint(p, f);
  if (k === "copy") return navigator.clipboard.writeText(coordText(p.lat, p.lon)).then(() => toast("Coordinate copiate"), () => toast(coordText(p.lat, p.lon), 5000));
  if (k === "nav") return navTo(p);
  if (k === "live") return liveDialog();
  if (k === "giro") { addStop({ lat: p.lat, lon: p.lon, name: f.road || null }); if (!giroOn()) location.hash = "#/giro"; }
}
/* the computer's menu */
function pointMenu(p) {
  pinOff(); pinOn(p);
  // below the point; above it when there is no room below; else the map moves up a little. Never under the search bar or the list
  const box = map.getContainer().getBoundingClientRect(), at = map.project([p.lon, p.lat]), left = Math.max(0, panel.getBoundingClientRect().right - box.left), below = box.height - at.y, up = below < 360 && at.y > 530;
  if (below < 360 && !up) map.panBy([0, 360 - below], { duration: 250 });
  const anchor = (up ? "bottom" : "top") + (at.x - left < 150 ? "-left" : box.width - at.x < 220 ? "-right" : "");
  const pop = new maplibregl.Popup({ closeButton: false, className: "pop ptm", anchor, offset: up ? [0, -50] : [0, 10], maxWidth: "300px" }).setLngLat([p.lon, p.lat])
    .setHTML(`<div class="pth"></div>${[["share", ICON.share, "Condividi questo punto"], ["copy", icon("copy"), "Copia le coordinate"], ["giro", icon("add"), "Aggiungi al Giro"], ["nav", ICON.nav, "Naviga fin qui"], ["live", LIVE_ICON, "Condividi dove sono adesso"]].map(([k, ic, t]) => `<button type="button" data-pt="${k}">${ic}<span>${t}</span></button>`).join("")}`).addTo(map);
  PT.pop = pop; let f = {};
  pop.on("close", () => { if (PT.pop === pop) { PT.pop = null; pinOff(); } });
  pop.getElement().addEventListener("click", (e) => { const b = e.target.closest("[data-pt]"); if (!b) return; pinOff(); pointDo(b.dataset.pt, p, f); });
  pointFacts(p, (x) => { f = x; const h = pop.getElement() && pop.getElement().querySelector(".pth"); if (h) h.innerHTML = pointHead(p, x); });
}
/* the card: a long press, or a link received */
function openPoint(p) {
  const got = !(history.state && history.state.peek), was = map.getZoom ? map.getZoom() : 0;
  setMode("point"); panel.innerHTML = ""; S.cam = null;                                  // its own mode: in "list" the map redraws the list at every move
  document.body.classList.add("clmap"); pinOn(p);
  const card = document.createElement("section"); card.id = "mapCard"; card.className = "mapcard pt";
  card.innerHTML = `<button type="button" class="tolist" id="toPage">${ICON.back}<span>Torna alla mappa</span></button>
    ${got ? `<p class="ptgot">Ti hanno mandato un punto</p>` : ""}<div class="mcb"><div class="mct"></div><button type="button" class="ib" data-pt="copy" aria-label="Copia le coordinate" title="Copia le coordinate">${icon("copy")}</button></div>
    <div class="ptb">${(got ? [["nav", "Naviga fin qui"], ["giro", "Aggiungi al Giro"], ["share", "Condividi"]] : [["share", "Condividi"], ["nav", "Naviga fin qui"], ["giro", "Aggiungi al Giro"]]).map(([k, t], i) => `<button type="button" class="btn${i ? "" : " pri"}" data-pt="${k}">${t}</button>`).join("")}</div>
    ${got ? "" : `<button type="button" class="btn ptlive" data-pt="live">${LIVE_ICON}<span>Condividi dove sono adesso</span></button>`}`;
  document.body.appendChild(card);
  let f = {};
  const paint = (x) => { f = x; card.querySelector(".mct").innerHTML = pointHead(p, x); document.documentElement.style.setProperty("--card-h", Math.round(card.getBoundingClientRect().height) + "px"); };
  $("#toPage").addEventListener("click", () => { if (/^#\/mappa/.test((history.state && history.state.from) || "")) history.back(); else location.replace("#/mappa"); });
  card.addEventListener("click", (e) => { const b = e.target.closest("[data-pt]"); if (b) pointDo(b.dataset.pt, p, f); });
  pointFacts(p, paint);
  clearPad(); map.easeTo({ center: [p.lon, p.lat], zoom: Math.max(was, got ? 14 : 0), offset: DESKTOP() ? [0, 0] : [0, -Math.round(card.getBoundingClientRect().height / 2)], duration: got ? 0 : 700 });   // a link just opened: no flight, the first resize of the map would stop it half way
}
/* while navigating, and on the page of a group, the route is what it is: a finger on the map moves the map and nothing else
   (Rick 30/12/2026: a tap took the group's route away, a long press on the line moved it) */
const fixedMap = () => document.body.classList.contains("navon") || !!GRP.see || TRIP.on;
function pointTouch() {
  const free = () => !giroOn() && !GRP.see && !document.body.classList.contains("navon") && !mapEl.classList.contains("boxed");
  let t = null, at = null, touch = 0; const off = () => { clearTimeout(t); t = null; };
  map.on("contextmenu", (e) => { if (Date.now() - touch < 1500 || fixedMap() || mapEl.classList.contains("boxed")) return; e.preventDefault(); pointMenu({ lat: e.lngLat.lat, lon: e.lngLat.lng }); });
  map.on("touchstart", (e) => {
    touch = Date.now(); off(); if ((e.originalEvent.touches || []).length > 1 || !free()) return;
    at = e.point; const ll = e.lngLat;
    t = setTimeout(() => { t = null; PT.held = touch = Date.now(); try { navigator.vibrate && navigator.vibrate(12); } catch { /* no vibration */ }
      const h = placeHash(ll.lat, ll.lng); if (/^#\/p\//.test(location.hash) && history.state && history.state.peek) { history.replaceState(history.state, "", h); route(); } else { PEEK = true; location.hash = h; } }, 550);
  });
  map.on("touchmove", (e) => { if (t && ((e.originalEvent.touches || []).length > 1 || Math.hypot(e.point.x - at.x, e.point.y - at.y) > 10)) off(); });
  for (const k of ["touchend", "touchcancel"]) map.on(k, () => { off(); if (held()) PT.held = Date.now(); touch = Date.now(); });
}
/* ------------------------------------------------------------------ posizione in tempo reale (lib/live.mjs, cf/live.js, Rick 30/12/2026)
   The rider: 1, 3 or 6 hours, a link, a strip on top that says it is on and stops it. Only the last position exists, encrypted
   with the key of the link. It lives as long as the page does: the screen stays on (also black, in the pocket mode). */
const LIVE_ICON = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none"/><path d="M7.8 16.2a6 6 0 0 1 0-8.4M16.2 7.8a6 6 0 0 1 0 8.4M4.9 19.1a10 10 0 0 1 0-14.2M19.1 4.9a10 10 0 0 1 0 14.2"/></svg>`;
const GROUP_ICON = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 20l7-9 4 4 9-11"/><circle cx="6" cy="9" r="1.8" fill="currentColor" stroke="none"/><circle cx="12.5" cy="9.5" r="1.8" fill="currentColor" stroke="none"/><circle cx="17.5" cy="4" r="1.8" fill="currentColor" stroke="none"/></svg>`;
const LIVE_KEY = "lr_live", LIVE = { on: null, watch: null, lock: null, last: null, busy: false, sent: 0, bar: null, tick: 0 };
const liveUrl = () => location.origin + location.pathname + liveHash(LIVE.on.id, LIVE.on.key);
async function livePost(o, body) {
  const r = await fetch("/api/live/" + o.id, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t: o.tok, ...body }), signal: AbortSignal.timeout(12000) });
  return { ok: r.ok, status: r.status, j: await r.json().catch(() => ({})) };
}
async function firstFix() {
  if (ME.pos && Date.now() - ME.pos.t < 30000) return { coords: { latitude: ME.pos.lat, longitude: ME.pos.lon, accuracy: ME.pos.acc, speed: ME.pos.speed } };   // the blue dot is on: no second wait
  return new Promise((ok) => { if (!navigator.geolocation) return ok(null); navigator.geolocation.getCurrentPosition(ok, () => ok(null), { enableHighAccuracy: true, timeout: 20000, maximumAge: 5000 }); });
}
function liveDialog() {
  if (LIVE.on) return liveShare();
  let name = ""; try { name = localStorage.getItem("lr_livename") || ""; } catch { /* private mode */ }
  openDialog(`<form class="dform shr" id="lvForm"><div class="dh"><h2>Dove sono adesso</h2><button type="button" class="ib" data-close aria-label="Chiudi">${ICON.close}</button></div>
    <p class="note">Mandi un link: chi lo apre ti vede muovere sulla mappa. Lo fermi quando vuoi.</p>
    <span class="k">Per quanto tempo</span><div class="seg" role="group" aria-label="Per quanto tempo">${LIVE_HOURS.map((h) => `<button type="button" data-h="${h}" aria-pressed="${h === 3}">${h} ${h === 1 ? "ora" : "ore"}</button>`).join("")}</div>
    <label class="k" for="lvName">Il tuo nome (se vuoi)</label><input id="lvName" maxlength="24" autocomplete="off" value="${esc(name)}">
    <p class="note" id="lvMsg" role="status"></p><button type="submit" class="btn pri" id="lvGo">Crea il link</button>
    <button type="button" class="btn" id="lvGrp">Siete in più di uno? Segui il Gruppetto</button>
    <p class="note small">Funziona finché LocaRide resta aperta. Con il telefono in tasca usa Radio Corsa: schermo nero, posizione accesa. La posizione è cifrata: la legge solo chi ha il link, noi no.</p></form>`);
  $("#lvGrp").addEventListener("click", () => groupDialog());
  let h = 3; const seg = dlg.querySelectorAll("[data-h]");
  seg.forEach((b) => b.addEventListener("click", () => { h = +b.dataset.h; seg.forEach((x) => x.setAttribute("aria-pressed", String(x === b))); }));
  $("#lvForm").addEventListener("submit", async (e) => {
    e.preventDefault(); const go = $("#lvGo"), msg = $("#lvMsg"); go.disabled = true; msg.textContent = "Cerco il segnale GPS…";
    name = $("#lvName").value.trim(); try { localStorage.setItem("lr_livename", name); } catch { /* private mode */ }
    const say = (t) => { if (msg.isConnected) { msg.textContent = t; go.disabled = false; } };
    const g = await firstFix();
    if (!g) return say("Posizione non disponibile: attiva il GPS");
    const o = { id: secret(), tok: secret(), key: secret(), name }, fix = packFix({ lat: g.coords.latitude, lon: g.coords.longitude, acc: g.coords.accuracy, speed: g.coords.speed }, name);
    let r = null; try { r = await livePost(o, { h, d: await seal(o.key, fix) }); } catch { /* no signal */ }
    if (!r || !r.ok) return say("Non riesco a crearlo ora: riprova tra poco");
    o.exp = r.j.exp; LIVE.last = fix; liveOn(o); liveShare();
  });
}
function liveShare() {
  openDialog(`<div class="dform shr"><div class="dh"><h2>Dove sono adesso</h2><button type="button" class="ib" data-close aria-label="Chiudi">${ICON.close}</button></div>
    <p class="note"><span>Attiva fino alle</span> <b data-noi18n>${esc(hm(new Date(LIVE.on.exp).toISOString()))}</b></p>
    <button type="button" class="btn pri" id="lvSend">Manda il link</button><button type="button" class="btn danger" id="lvStop">Ferma</button>
    <p class="note small">Tieni aperta LocaRide: se la chiudi, gli altri vedono l'ultima posizione.</p></div>`);
  $("#lvSend").addEventListener("click", () => shareLink(tr("Seguimi sulla mappa"), liveUrl()));
  $("#lvStop").addEventListener("click", () => { closeDialog(); liveOff(true); });
}
function liveOn(o) {
  LIVE.on = o; try { localStorage.setItem(LIVE_KEY, JSON.stringify(o)); } catch { /* private mode */ }
  if (LIVE.watch == null && navigator.geolocation) LIVE.watch = navigator.geolocation.watchPosition(liveFix, () => {}, { enableHighAccuracy: true, maximumAge: 3000, timeout: 30000 });
  liveLock(); LIVE.tick = setInterval(livePaint, 30000); livePaint();
}
async function liveFix(g) {
  const o = LIVE.on; if (!o || LIVE.busy) return;
  if (Date.now() >= o.exp) return liveOff(false);
  const fix = packFix({ lat: g.coords.latitude, lon: g.coords.longitude, acc: g.coords.accuracy, speed: g.coords.speed }, o.name);
  if (fix.ac > 500 || !dueToSend(LIVE.last, fix)) return;
  LIVE.busy = true;
  try { const r = await livePost(o, { d: await seal(o.key, fix) }); if (r.ok) LIVE.last = fix; else if (r.status === 404 && LIVE.on === o) liveOff(false); } catch { /* no signal: the next one */ }
  LIVE.busy = false;
}
function liveOff(byHand) {
  const o = LIVE.on; if (!o) return;
  LIVE.on = null; LIVE.last = null; clearInterval(LIVE.tick); try { localStorage.removeItem(LIVE_KEY); } catch { /* private mode */ }
  if (LIVE.watch != null) navigator.geolocation.clearWatch(LIVE.watch); LIVE.watch = null;
  liveUnlock();
  livePaint();
  if (!byHand) { toast("Condivisione della posizione finita", 3500); return; }
  livePost(o, { stop: 1 }).then((r) => toast(r.ok ? "Fatto: nessuno ti vede più" : "Fermata. Il link scade da solo", 3000), () => toast("Fermata. Il link scade da solo", 3500));
}
function livePaint() {
  if (LIVE.on && Date.now() >= LIVE.on.exp) return liveOff(false);
  if (LIVE.bar) LIVE.bar.remove(); LIVE.bar = null; document.body.classList.toggle("liveon", !!LIVE.on);
  if (!LIVE.on) return;
  const b = LIVE.bar = document.createElement("button"); b.type = "button"; b.className = "livebar"; b.setAttribute("aria-label", "Posizione in tempo reale attiva");
  b.innerHTML = `<i></i><span>Ti vedono fino alle</span> <b data-noi18n>${esc(hm(new Date(LIVE.on.exp).toISOString()))}</b>`; b.addEventListener("click", liveShare); document.body.appendChild(b);
}
function liveLock() { try { if (navigator.wakeLock) navigator.wakeLock.request("screen").then((w) => { if (LIVE.on || GRP.on) LIVE.lock = w; else w.release().catch(() => {}); }).catch(() => {}); } catch { /* optional */ } }
function liveUnlock() { if (LIVE.on || GRP.on) return; if (LIVE.lock) LIVE.lock.release().catch(() => {}); LIVE.lock = null; }
document.addEventListener("visibilitychange", () => { if (needsWakeLock(!!(LIVE.on || GRP.on), document.hidden, LIVE.lock)) liveLock(); if (!document.hidden) groupSoon(300); });
/* the page was reloaded while sharing: it goes on, with its strip */
try { const o = JSON.parse(localStorage.getItem(LIVE_KEY) || "null"); if (o && o.exp > Date.now() && parseLiveHash(liveHash(o.id, o.key))) setTimeout(() => liveOn(o), 0); else localStorage.removeItem(LIVE_KEY); } catch { /* private mode */ }

/* ------------------------------------------------------------------ Segui il Gruppetto (lib/group.mjs, cf/group.js, Rick 30/12/2026)
   Up to ten friends on one map, each with the time he gets to the next summit. One link, no account. GRP.on = I am in it (it goes
   on under the navigator and the black screen, with its strip); GRP.see = the page of a group is open, in it or just watching. */
const GRP_KEY = "lr_group", GRP = { on: null, see: null, meta: null, s: 0, exp: 0, list: [], pick: null, watch: null, pos: null, st: {}, sent: 0, busy: false, t: 0, mk: new Map(), bar: null, fit: false };
const groupUrl = (o) => location.origin + location.pathname + groupHash(o.id, o.key);
async function groupCall(id, body) {
  const r = await fetch("/api/group/" + id + (body === "all" ? "?all=1" : ""), body && body !== "all" ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(12000) } : { cache: "no-store", signal: AbortSignal.timeout(12000) });
  return { ok: r.ok, status: r.status, j: await r.json().catch(() => ({})) };
}
const groupModel = (foot) => (side) => (foot ? footMinutes(side, "hike", 1, 4) : etaMinutes(side, myWkg() || 3));
const groupDay = (t) => { const d = new Date(t), k = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5); return (k === 0 ? tr("oggi") : k === 1 ? tr("domani") : d.toLocaleDateString(LOC, { weekday: "long" })) + " " + hm(d.toISOString()); };
const myName = () => { try { return localStorage.getItem("lr_livename") || ""; } catch { return ""; } };

/* the organiser: a name, when, how long, the route (the Giro that is open, a GPX, or none) */
function groupDialog(now = false) {
  if (GRP.on) { closeDialog(); location.hash = groupHash(GRP.on.id, GRP.on.key); toast("Sei già in un gruppo: per farne un altro, prima lascialo", 5000); return; }
  const giro = G.res && G.res.track && G.res.track.length > 1 ? { track: G.res.track, hints: G.res.hints, on: G.on || [], foot: !!sportOf(G.sport).foot, label: `${num(G.res.km, G.res.km < 100 ? 1 : 0)} km${G.res.gain != null ? " · +" + G.res.gain + " m" : ""}` } : null;
  let route = giro, h = giro && G.eta && G.eta[G.eta.length - 1] > 270 ? 12 : 6;
  const start = new Date(giro ? departIso(G.day, G.start) : Date.now()), late = now === true || +start < Date.now() + 1000, pad = (x) => String(x).padStart(2, "0");
  openDialog(`<form class="dform shr grpf" id="grForm"><div class="dh"><h2>Segui il Gruppetto</h2><button type="button" class="ib" data-close aria-label="Chiudi">${ICON.close}</button></div>
    <p class="note">Tutti sulla stessa mappa, ognuno col suo passo: vedi chi è avanti, chi è dietro e a che ora arriva in cima. Fino a ${MAX_RIDERS} persone, basta il link.</p>
    ${giro ? "" : `<label class="k" for="grPaste">Hai ricevuto il link di un gruppo?</label><input id="grPaste" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Incollalo qui"><p class="note small">Oppure fanne uno tu:</p>`}
    <label class="k" for="grName">Nome del giro</label><input id="grName" maxlength="40" autocomplete="off" value="${esc(G.title && giro ? G.title.slice(0, 40) : "")}" placeholder="Gavia di sabato">
    <span class="k">Quando si parte</span><div class="seg" role="group" aria-label="Quando si parte">${["Oggi", "Domani", "Dopodomani"].map((l, i) => `<button type="button" data-gd="${i}" aria-pressed="${i === (giro && !late ? G.day : 0)}">${l}</button>`).join("")}</div>
    <input type="time" id="grTime" aria-label="Ora di partenza" value="${late ? pad(new Date().getHours()) + ":" + pad(new Date().getMinutes()) : esc(giro ? G.start : "08:00")}">
    <span class="k">Quanto resta aperto dalla partenza</span><div class="seg" role="group" aria-label="Quanto resta aperto dalla partenza">${GROUP_HOURS.map((x) => `<button type="button" data-gh="${x}" aria-pressed="${x === h}">${x} ore</button>`).join("")}</div>
    <span class="k">Traccia</span><p class="note" id="grTrk"></p><label class="btn grfile"><span>Carica un GPX</span><input type="file" id="grFile" accept=".gpx,application/gpx+xml,text/xml" hidden></label>
    <p class="note" id="grMsg" role="status"></p><button type="submit" class="btn pri" id="grGo">Crea il gruppo</button>
    <p class="note small">Chi ha il link vede dove siete, quindi mandalo solo a chi viene. La posizione si accende da un'ora prima della partenza, è cifrata e alla fine sparisce tutto.</p></form>`);
  const ps = $("#grPaste"); if (ps) ps.addEventListener("input", () => { const m = /#\/gruppo\/[\w-]{22}\.[\w-]{22}/.exec(ps.value); if (m) { closeDialog(); location.hash = m[0]; } });
  let day = giro && !late ? G.day : 0;
  const trk = () => { const e = $("#grTrk"); if (e) e.innerHTML = route ? `<b data-noi18n>${esc(route.label)}</b> <span>${route === giro ? "dal Giro aperto" : "dal tuo GPX"}</span>` : "Nessuna: vi vedete sulla mappa, senza orari di arrivo."; }; trk();
  const seg = (sel, set) => dlg.querySelectorAll(sel).forEach((b) => b.addEventListener("click", () => { set(b); dlg.querySelectorAll(sel).forEach((x) => x.setAttribute("aria-pressed", String(x === b))); }));
  seg("[data-gd]", (b) => { day = +b.dataset.gd; }); seg("[data-gh]", (b) => { h = +b.dataset.gh; });
  $("#grFile").addEventListener("change", async (e) => {
    const f = e.target.files[0], msg = $("#grMsg"); if (!f) return; msg.textContent = "Leggo la traccia…";
    const t = f.size < 15e6 ? gpxTrack(await f.text().catch(() => "")) : []; if (t.length < 2) { msg.textContent = "Qui non trovo una traccia: prova con un altro GPX."; return; }
    const away = !inHome(t[0][0], t[0][1]), st = await (away ? indexAt(t[0][0], t[0][1]) : loadIndex()).catch(() => null), side = asSide(t, 300), km = side ? side.distance_km : 0;
    route = { track: t, on: climbsOnRoute(t, (st && st.climbs) || [], 0.25), foot: false, label: `${num(km, km < 100 ? 1 : 0)} km` }; msg.textContent = ""; trk();
  });
  $("#grForm").addEventListener("submit", async (e) => {
    e.preventDefault(); const go = $("#grGo"), msg = $("#grMsg"), name = $("#grName").value.trim() || tr("Il gruppetto"); go.disabled = true; msg.textContent = "Creo il gruppo…";
    if (route && !(route.hints || []).length) route.hints = await turnsFor(route.track, route.foot ? "hiking-mountain" : "fastbike", 12000);       // a GPX or an old saved ride: the turns are found now, for everybody
    const o = { id: secret(), key: secret(), t: secret() }; let r = null;
    try { r = await groupCall(o.id, { t: o.t, h, s: Date.parse(departIso(day, $("#grTime").value || "08:00")), d: await seal(o.key, groupMeta({ name, track: route && route.track, on: route && route.on, foot: route && route.foot, hints: route && route.hints })) }); } catch { /* no signal */ }
    if (!r || !r.ok) { if (msg.isConnected) { msg.textContent = "Non riesco a crearlo ora: riprova tra poco"; go.disabled = false; } return; }
    try { localStorage.setItem("lr_group_t", JSON.stringify({ id: o.id, t: o.t, exp: r.j.exp })); } catch { /* private mode */ }
    closeDialog(); G.res && G.res.track === (route && route.track) && (G.res.hints = route.hints); location.hash = groupHash(o.id, o.key); groupInvite(o, name);
  });
}
/* I made this group on this phone: I can close it for everybody */
function groupMine(id) { try { const o = JSON.parse(localStorage.getItem("lr_group_t") || "null"); return o && o.id === id ? o.t : null; } catch { return null; } }
function groupInvite(o, name) {
  const url = groupUrl(o), text = `${tr("Segui il Gruppetto")}: ${name}`;
  openDialog(`<div class="dform shr"><div class="dh"><h2>Invita il gruppetto</h2><button type="button" class="ib" data-close aria-label="Chiudi">${ICON.close}</button></div>
    <p class="note">Chi apre il link scrive il suo nome ed entra. Niente da installare, niente account.</p>
    <button type="button" class="btn pri" id="giSend">Manda il link</button>
    <a class="btn" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent(text + "\n" + url)}" data-noi18n>WhatsApp</a>
    <a class="btn" href="mailto:?subject=${encodeURIComponent(text)}&body=${encodeURIComponent(url)}" data-noi18n>Email</a></div>`);
  $("#giSend").addEventListener("click", () => shareLink(text, url));
}

function groupHide() {
  if (!GRP.see) return;
  GRP.see = null; GRP.fit = false; for (const m of GRP.mk.values()) m.remove(); GRP.mk.clear(); groupLine(false); groupPaintBar(); if (!GRP.on) { clearTimeout(GRP.t); GRP.meta = null; GRP.list = []; }
}
/* the route of the group, with its own source: the Giro stays as it is */
function groupLine(on) {
  if (!mapLoaded) { map.once("load", () => groupLine(!!GRP.see)); return; }
  const t = on && !NAV.on && GRP.meta && GRP.meta.track;      // the navigator draws it itself
  if (!t) { for (const l of ["grp-line", "grp-case"]) if (map.getLayer(l)) map.removeLayer(l); if (map.getSource("grp")) map.removeSource("grp"); return; }
  if (map.getSource("grp")) return;
  try { map.addSource("grp", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: t.map((q) => [q[1], q[0]]) } } }); } catch { map.once("styledata", () => groupLine(!!GRP.see)); return; }   // the style is still loading
  const lay = { "line-cap": "round", "line-join": "round" }, top = map.getLayer("c-glow") ? "c-glow" : undefined;
  map.addLayer({ id: "grp-case", type: "line", source: "grp", layout: lay, paint: { "line-color": "#0B0F14", "line-width": 8, "line-opacity": 0.85 } }, top);
  map.addLayer({ id: "grp-line", type: "line", source: "grp", layout: lay, paint: { "line-color": "#FFFFFF", "line-width": 4.5 } }, top);
}
async function openGroup({ id, key }) {
  if (GRP.see && GRP.see.id === id && GRP.see.key === key && $("#mapCard.grp")) return groupLine(true);   // the first load of the map asks for the page again: the name somebody is typing stays
  setMode("point"); panel.innerHTML = ""; S.cam = null; groupHide();
  const same = GRP.on && GRP.on.id === id, see = GRP.see = { id, key }; if (!same) { GRP.meta = null; GRP.list = []; GRP.pick = null; }
  document.body.classList.add("clmap");
  const card = document.createElement("section"); card.id = "mapCard"; card.className = "mapcard pt grp";
  card.innerHTML = `<button type="button" class="tolist" id="toPage">${ICON.back}<span>Torna alla mappa</span></button><div id="grBody"><div class="mcb"><div class="mct" role="status"><b>Cerco il gruppetto…</b></div></div></div>`;
  document.body.appendChild(card); $("#toPage").addEventListener("click", () => location.replace("#/mappa")); groupPaintBar();
  card.addEventListener("click", groupClick);
  let r = null; try { r = await groupCall(id, "all"); } catch { /* no signal */ }
  if (GRP.see !== see) return;
  if (!r || (!r.ok && r.status !== 404)) { groupSay("Non riesco a leggerlo ora", "Riprovo da solo tra poco."); clearTimeout(GRP.t); GRP.t = setTimeout(() => { if (GRP.see === see) openGroup(see); }, 8000); return; }
  if (r.status === 404) { if (same) groupForget(); return groupDone("È scaduto o è stato chiuso. Fatene un altro dal Giro."); }
  const o = await unseal(key, r.j.d); if (GRP.see !== see) return;
  const meta = o && readMeta(o, groupModel(o.f)); if (!meta) return groupSay("Link non valido", "Fatti rimandare il link: forse è stato tagliato.");
  GRP.meta = meta; if (!GRP.on) doorKeep(see); await groupTake(r.j); if (GRP.see !== see) return;
  groupLine(true); groupPaint(); groupFit(); groupSoon(TICK_MS);
}
function groupSay(t, sub) { const e = $("#grBody"); if (e) { e.innerHTML = `<div class="mcb"><div class="mct" role="status"><b>${t}</b><small>${sub}</small></div></div>`; cardSize(); } }
/* over: its names leave the map too */
function groupDone(sub) { GRP.list = []; for (const m of GRP.mk.values()) m.remove(); GRP.mk.clear(); groupSay("Gruppo finito", sub); }
function cardSize() { const c = $("#mapCard"); if (c) document.documentElement.style.setProperty("--card-h", Math.round(c.getBoundingClientRect().height) + "px"); }
/* an answer of the server -> GRP.list, with the times on this phone's clock */
async function groupTake(j) {
  const key = (GRP.see || GRP.on || {}).key; if (!key || !Array.isArray(j.riders)) return;
  GRP.s = j.s; GRP.exp = j.exp; GRP.heard = Date.now();
  const now = Date.now(), l = await Promise.all(j.riders.slice(0, MAX_RIDERS).map(async (r) => { const o = await unseal(key, r.d); return goodRider(o) ? { ...o, m: r.m, no: r.no % GCOL.length, n: String(o.n || "").slice(0, 24) || tr("Senza nome"), t: now - Math.max(0, j.now - r.at) } : null; }));
  GRP.list = l.filter(Boolean);
}
const groupHere = () => (GRP.on && GRP.pos) || ME.pos || null;
function groupPaint() {
  const box = $("#grBody"), meta = GRP.meta; if (!GRP.see || !box || !meta) return;
  const inIt = GRP.on && GRP.on.id === GRP.see.id, now = Date.now(), soon = now < GRP.s - EARLY, i = GRP.pick != null ? GRP.pick : nextMeet(GRP.list, meta.meet, now), rows = groupRows(GRP.list, meta, i, now, inIt ? GRP.on.m : "", groupHere());
  const live = rows.filter((r) => !r.old).length, old = box.querySelector(".grl"), y = old ? old.scrollTop : 0, typed = $("#grMe") ? $("#grMe").value : null, focus = document.activeElement && document.activeElement.id;
  const pt = meta.meet[i], label = (m) => (m.n ? esc(m.n) : tr("Arrivo"));
  const cell = (r) => (r.state === "there" ? `<em class="ok">${icon("check", 15)}<span>${pt && pt.end && !pt.n ? "arrivato" : "in cima"}</span></em>` : r.state === "off" ? `<em>fuori traccia</em>` : r.state === "start" ? `<em>verso la partenza</em>` : r.state === "free" ? (r.km != null ? `<span class="grk" data-noi18n>${esc(fmtDist(r.km, LANG))}</span>` : "") : `<span class="grk" data-noi18n>${num(r.km, 1)} km</span>${r.at ? `<b class="gra" data-noi18n>${hm(new Date(Math.max(now, r.at)).toISOString())}</b>` : ""}<i class="grg ${r.gap < 0 ? "up" : ""}" data-noi18n>${r.gap ? (r.gap > 0 ? "+" : "−") + Math.abs(r.gap) + "'" : ""}</i>`);
  box.innerHTML = `<div class="mcb"><div class="mct"><b data-noi18n>${esc(meta.name)}</b><small class="${live ? "liv" : ""}">${soon ? `<span>Si parte</span> <span data-noi18n>${esc(groupDay(GRP.s))}</span>` : `${live ? `<span data-noi18n>${live}</span> <span>in diretta, fino alle</span>` : `<span>Aperto fino alle</span>`} <span data-noi18n>${esc(hm(new Date(GRP.exp).toISOString()))}</span>`}</small></div>
      <button type="button" class="btn grinv" data-gr="invite">Invita</button></div>
    ${meta.meet.length > 1 ? `<div class="grm" role="group" aria-label="Punto di ritrovo">${meta.meet.map((m, k) => `<button type="button" data-gm="${k}" aria-pressed="${k === i}"${m.n ? " data-noi18n" : ""}>${label(m)}</button>`).join("")}</div>` : pt ? `<p class="note small grp1"><span>Ritrovo</span>: <b${pt.n ? " data-noi18n" : ""}>${label(pt)}</b></p>` : ""}
    ${rows.length ? `<ul class="grl">${rows.map((r) => `<li><button type="button" data-gw="${esc(r.m)}" class="${r.old ? "old" : ""}"><i style="background:${GCOL[r.no]}"></i><span class="grn"><b data-noi18n>${esc(r.n)}</b>${r.me ? ` <small>tu</small>` : ""}${r.old ? `<small data-noi18n>${esc(groupAge(r.t))}</small>` : ""}</span>${cell(r)}</button></li>`).join("")}</ul>`
      : `<p class="note">${soon ? "Il link è pronto. La posizione si accende da un'ora prima della partenza: riaprilo allora." : inIt ? "Per ora ci sei solo tu: manda il link agli altri." : "Ancora nessuno in strada."}</p>`}
    ${inIt ? `<div class="ptb">${meta.track ? `<button type="button" class="btn pri" data-gr="nav">Radio Gruppetto</button>` : ""}<button type="button" class="btn" data-gr="fit">Tutti</button><button type="button" class="btn danger" data-gr="leave">Lascia</button></div>${meta.track ? `<p class="note small">Telefono in tasca? La Radio Gruppetto ti dice a voce dove sono gli altri, chi si è fermato e chi è fuori traccia.</p>` : ""}`
      : soon ? (meta.track || groupMine(GRP.see.id) ? `<div class="ptb">${meta.track ? `<button type="button" class="btn" data-gr="giro">Traccia nel Giro</button>` : ""}${groupMine(GRP.see.id) ? `<button type="button" class="btn danger" data-gr="end">Annulla il gruppo</button>` : ""}</div>` : "")
      : `${groupDoor()}<form class="grj" id="grJoin"><input id="grMe" maxlength="24" autocomplete="nickname" placeholder="Il tuo nome" aria-label="Il tuo nome" value="${esc(typed != null ? typed : myName())}"><button type="submit" class="btn${doorNow().k === "app" ? " pri" : ""}">Entra</button></form><p class="note small" id="grJm" role="status">Entrando, chi ha il link vede dove sei finché non esci. Oppure resta qui a guardare.</p>`}`;
  const l = box.querySelector(".grl"); if (l) l.scrollTop = y;
  const f = $("#grJoin"); if (f) { f.addEventListener("submit", groupJoin); if (focus === "grMe") { const x = $("#grMe"); x.focus(); x.setSelectionRange(x.value.length, x.value.length); } }
  cardSize(); groupMarks(rows); groupPaintBar();
}
/* a link opened on a phone outside the app (lib/install.mjs linkDoor): the way into the app first, the browser stays possible */
const DOOR_KEY = "lr_group_open"; let appHere = false;
const doorNow = () => linkDoor({ ua: navigator.userAgent, standalone: standalone(), prompt: !!(window.LR_INSTALL && LR_INSTALL.prompt), installed: appHere || !!(window.LR_INSTALL && LR_INSTALL.installed), touch: navigator.maxTouchPoints, telegram: !!window.TelegramWebviewProxy });
function groupDoor() {
  const d = doorNow(), url = groupUrl(GRP.see); if (d.k === "app") return "";
  const box = (t, p, b) => `<div class="grin"><b>${t}</b><p class="note small">${p}</p>${b}</div><p class="note small gror">Oppure entra da qui:</p>`, copy = `<button type="button" class="btn" data-gr="copy">Copia il link</button>`;
  if (d.k === "inapp" && d.ios) return box("Aprilo in Safari", "Sei dentro un'altra app: qui la posizione può non funzionare. Tocca il menu della finestra e scegli «Apri in Safari».", copy);
  if (d.k === "inapp") return box("Aprilo in Chrome", "Sei dentro un'altra app: qui la posizione può non funzionare.", `<a class="btn pri" href="${esc(androidLink(url, true))}">Apri in Chrome</a>`);
  if (d.k === "open") return box("Hai già l'app", "Se il tasto non la apre, tocca l'icona di LocaRide: ti porta dritto in questo gruppo.", `<a class="btn pri" href="${esc(androidLink(url))}">Apri nell'app</a>`);
  if (d.k === "ios") return box("Meglio con l'app", "Installala, aprila, poi Giro, «Ho il link di un gruppo» e incolla.", `<button type="button" class="btn pri" data-gr="door">Installa l'app</button>${copy}`);
  return box("Entra con l'app", "Gratis, un minuto, senza store. Poi tocca l'icona di LocaRide: ti porta dritto in questo gruppo.", `<button type="button" class="btn pri" data-gr="door">Installa l'app</button>`);
}
async function groupInstall() { if (doorNow().k === "ios") { try { await navigator.clipboard.writeText(groupUrl(GRP.see)); } catch { /* the button Copia il link stays */ } } await doInstall(); if (GRP.see) groupPaint(); }
/* remembered for the app opened from its icon; the app looks here once, at its start */
function doorKeep(see) { if (!standalone()) try { localStorage.setItem(DOOR_KEY, JSON.stringify({ h: groupHash(see.id, see.key), t: Date.now() })); } catch { /* private mode */ } }
function doorTake() {
  if (!standalone() || (location.hash && location.hash !== "#/")) return; let h = null;
  try { h = doorHash(JSON.parse(localStorage.getItem(DOOR_KEY) || "null")); localStorage.removeItem(DOOR_KEY); } catch { /* private mode */ }
  if (h) location.hash = h;
}
addEventListener("lr-install", () => { if (GRP.see && !GRP.on) groupPaint(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden && !GRP.see && !GRP.on && !NAV.on) doorTake(); });
if (navigator.getInstalledRelatedApps) navigator.getInstalledRelatedApps().then((l) => { appHere = l.length > 0; if (appHere && GRP.see && !GRP.on) groupPaint(); }).catch(() => {});
function groupAge(t) { const a = ageOf(t); return a.unit === "now" ? tr("adesso") : a.n + " " + (a.unit === "s" ? "s" : a.unit) + (LANG === "en" ? " ago" : LANG === "es" ? "" : " fa"); }
function groupMarks(rows) {
  if (NAV.on) rows = rows.filter((r) => !r.me);                                              // me: the arrow
  const by = new Map(GRP.list.map((f) => [f.m, f]));
  for (const [m, k] of GRP.mk) if (!rows.some((r) => r.m === m)) { k.remove(); GRP.mk.delete(m); }
  for (const r of rows) {
    const f = by.get(r.m); let k = GRP.mk.get(r.m);
    if (!k) { const e = document.createElement("div"); e.className = "grpin"; e.innerHTML = "<i></i><span data-noi18n></span>"; k = new maplibregl.Marker({ element: e, anchor: "left", offset: [-13, 0] }).setLngLat([f.lo, f.la]).addTo(map); GRP.mk.set(r.m, k); }
    k.setLngLat([f.lo, f.la]); const e = k.getElement(); e.style.setProperty("--c", GCOL[r.no]); e.classList.toggle("old", r.old); e.classList.toggle("me", r.me); e.lastElementChild.textContent = r.n;
  }
  groupSpread();
}
/* friends side by side: every name stays readable, my arrow too (lib/group.mjs spread) */
function groupSpread() {
  if (!GRP.mk.size) return;
  const l = [...GRP.mk.values()], box = (m, w, h, dx) => { const p = map.project(m.getLngLat()); return { x: p.x + dx, y: p.y, w, h }; };
  const dy = spread(l.map((m) => { const w = m.getElement().offsetWidth || 60; return box(m, w, 28, w / 2 - 13); }), NAV.on && NAV.mk ? [box(NAV.mk, 26, 30, 0)] : []);
  l.forEach((m, i) => { const e = m.getElement(); m.setOffset([-13, dy[i]]); e.classList.toggle("up", dy[i] < 0); e.classList.toggle("dn", dy[i] > 0); e.style.setProperty("--l", Math.max(0, Math.abs(dy[i]) - 14) + "px"); });   // a moved name keeps a line to where he really is
}
map.on("moveend", groupSpread);
/* everybody and the route in view, above the card */
function groupFit(ms = 0) {
  const b = new maplibregl.LngLatBounds(), here = groupHere(); let n = 0;
  if (GRP.meta && GRP.meta.track) for (const q of GRP.meta.track) { b.extend([q[1], q[0]]); n++; }
  for (const f of GRP.list) { b.extend([f.lo, f.la]); n++; }
  if (!n && here) { b.extend([here.lon, here.lat]); n++; } if (!n) return;
  const h = Math.round(($("#mapCard") || document.body).getBoundingClientRect().height), pc = DESKTOP(); clearPad();
  map.fitBounds(b, { padding: pc ? { top: 90, bottom: 60, left: 510, right: 120 } : { top: 80, bottom: Math.min(h + 70, Math.round(innerHeight * 0.75)), left: 30, right: 100 }, maxZoom: 15, duration: ms });
}
async function groupClick(e) {
  const b = e.target.closest("[data-gr], [data-gm], [data-gw]"); if (!b || !GRP.see) return;
  if (b.dataset.gm) { const k = +b.dataset.gm; GRP.pick = GRP.pick === k ? null : k; return groupPaint(); }
  if (b.dataset.gw) { const f = GRP.list.find((x) => x.m === b.dataset.gw); if (f) map.easeTo({ center: [f.lo, f.la], zoom: Math.max(13, map.getZoom()), offset: DESKTOP() ? [200, 0] : [0, -Math.round($("#mapCard").getBoundingClientRect().height / 2)], duration: 700 }); return; }
  const k = b.dataset.gr, see = GRP.see;
  if (k === "invite") return groupInvite(see, GRP.meta.name);
  if (k === "fit") return groupFit(700);
  if (k === "nav") return groupNav();
  if (k === "door") return groupInstall(); if (k === "copy") { try { await navigator.clipboard.writeText(groupUrl(see)); toast("Link copiato"); } catch { toast(groupUrl(see), 6000); } return; }
  if (k === "giro") { const m = GRP.meta; openSaved({ name: m.name, track: encodeTrack(m.track), hints: m.hints, stops: [m.track[0], m.track[m.track.length - 1]].map((q) => ({ lat: q[0], lon: q[1] })), distKm: m.km, ascent: ascent(m.track) }); return; }
  if (k === "end") { if (await ask({ title: "Annullo il gruppo?", text: "Il link smette di funzionare per tutti.", yes: "Annulla il gruppo", no: "Tienilo" })) { closeDialog(); await groupEnd(see.id); } return; }
  if (k === "leave") {
    const t = groupMine(see.id); if (!t) return groupLeave();
    openDialog(`<div class="dform shr"><div class="dh"><h2>Esci dal gruppetto</h2><button type="button" class="ib" data-close aria-label="Chiudi">${ICON.close}</button></div><button type="button" class="btn" id="geMe">Esco solo io</button><button type="button" class="btn danger" id="geAll">Chiudi il gruppo per tutti</button></div>`);
    $("#geMe").addEventListener("click", () => { closeDialog(); groupLeave(); }); $("#geAll").addEventListener("click", () => { closeDialog(); groupEnd(see.id); });
  }
}
async function groupEnd(id) {
  let r = null; try { r = await groupCall(id, { t: groupMine(id), end: 1 }); } catch { /* no signal */ }
  if (!r || (!r.ok && r.status !== 404)) return toast("Non riesco ora: riprova tra poco", 3000);
  try { localStorage.removeItem("lr_group_t"); } catch { /* private mode */ }
  groupForget(); groupDone("Chiuso per tutti: nessuno vede più nessuno.");
}
async function groupJoin(e) {
  e.preventDefault(); const see = GRP.see, msg = $("#grJm"), name = $("#grMe").value.trim(); if (!see) return;
  if (!name) { msg.textContent = "Scrivi il tuo nome, così gli altri sanno chi sei."; $("#grMe").focus(); return; }
  try { localStorage.setItem("lr_livename", name); } catch { /* private mode */ }
  see.wait = true; msg.textContent = "Cerco il segnale GPS…"; e.submitter && (e.submitter.disabled = true);
  const g = await firstFix(), say = (t) => { see.wait = false; const m = $("#grJm"); if (m) m.textContent = t; const s = $("#grJoin button"); if (s) s.disabled = false; };
  if (GRP.see !== see) return; if (!g) return say("Posizione non disponibile: attiva il GPS");
  GRP.st = {}; GRP.sent = 0; GRP.on = { id: see.id, key: see.key, m: secret(), k: secret(), name, exp: GRP.exp }; groupFix(g);
  for (let i = 0; i < 130 && GRP.busy; i++) await new Promise((r) => setTimeout(r, 100));   // a look at the group is still on its way
  const st = await groupTick(true); see.wait = false;
  if (st !== 200) { GRP.on = null; return say(st === 409 ? "Il gruppetto è al completo: potete essere in dieci" : "Non riesco a entrare ora: riprova tra poco"); }
  groupStart(); groupPaint(); if (GRP.see === see) groupFit(700);
}
function groupStart() {
  try { localStorage.setItem(GRP_KEY, JSON.stringify(GRP.on)); } catch { /* private mode */ }
  if (GRP.watch == null && navigator.geolocation) GRP.watch = navigator.geolocation.watchPosition(groupFix, () => {}, { enableHighAccuracy: true, maximumAge: 3000, timeout: 30000 });
  liveLock(); groupPaintBar(); groupSoon(TICK_MS);
}
function groupFix(g) { const c = g.coords; if (GRP.on && !(c.accuracy > 500)) { GRP.pos = { lat: c.latitude, lon: c.longitude, acc: c.accuracy, speed: c.speed, t: Date.now() }; GRP.pr = GRP.meta ? progress(GRP.st, GRP.meta, GRP.pos, GRP.pos.t) : {}; } }
/* one request sends my position and brings back the others. Every 15 s while the page is in view or I move; a phone that
   stands still under another page says it is alive once a minute */
function groupSoon(ms) { if (!GRP.on && !GRP.see) return; clearTimeout(GRP.t); GRP.t = setTimeout(async () => { await groupTick(); groupSoon(TICK_MS); }, ms); }
async function groupTick(force = false) {
  const o = GRP.on, see = GRP.see, who = o && (!see || see.id === o.id) ? o : null; if (GRP.busy || (!o && !see)) return 0;
  if (!force && document.hidden && !o) return 0;
  GRP.busy = true; let r = null;
  try {
    if (o && Date.now() >= o.exp) { groupForget(); toast("Il gruppetto è finito", 3500); if (see) groupDone("È scaduto: la posizione non si vede più."); return 404; }
    if (o && GRP.pos) {
      const fix = { ...packFix(GRP.pos, o.name, GRP.pos.t), ...(GRP.pr || {}) };
      if (force || see || dueToSend(GRP.last, { ...fix, t: Date.now() })) { r = await groupCall(o.id, { m: o.m, k: o.k, d: await seal(o.key, fix) }); if (r.ok) GRP.last = { ...fix, t: Date.now() }; }
    }
    if (see && !who) r = await groupCall(see.id);                                         // looking at another group, or only watching
    if (o && r && r.status === 404 && who) { groupForget(); if (see) groupDone("È stato chiuso: la posizione non si vede più."); else toast("Il gruppetto è finito", 3500); return 404; }
    if (see && !who && r && r.status === 404) { groupDone("È scaduto o è stato chiuso. Fatene un altro dal Giro."); GRP.see = null; return 404; }
    if (r && r.ok && r.j.riders) await groupTake(r.j);
  } catch { /* no signal: the next round */ } finally { GRP.busy = false; }
  if (GRP.see && !(GRP.see.wait)) groupPaint(); else groupPaintBar();
  if (NAV.on && GRP.on) { groupMates(); navMates(); navFit(); }
  if (NAV.on && groupRadio()) { groupSpeak(NAV.near); pocketPaint(); }          // waiting at the top the phone gives no new position: the news come from the others
  return r ? r.status : 0;
}
/* out: here at once; on the server the row goes too */
function groupForget() {
  GRP.on = null; GRP.pos = null; GRP.pr = null; GRP.last = null; GRP.st = {}; try { localStorage.removeItem(GRP_KEY); } catch { /* private mode */ }
  if (GRP.watch != null) navigator.geolocation.clearWatch(GRP.watch); GRP.watch = null; liveUnlock(); groupPaintBar();
}
async function groupLeave() {
  const o = GRP.on; if (!o) return; groupForget(); GRP.list = GRP.list.filter((f) => f.m !== o.m); if (GRP.see) groupPaint();
  let ok = false; try { ok = (await groupCall(o.id, { m: o.m, k: o.k, stop: 1 })).ok; } catch { /* no signal */ }
  toast(ok ? "Fatto: nessuno ti vede più" : "Sei fuori. L'ultima posizione sparisce alla fine del giro", 3500);
}
function groupPaintBar() {
  if (GRP.bar) GRP.bar.remove(); GRP.bar = null; document.body.classList.toggle("groupon", !!GRP.on);
  if (!GRP.on || (GRP.see && GRP.see.id === GRP.on.id)) return;
  const b = GRP.bar = document.createElement("button"); b.type = "button"; b.className = "livebar grbar" + (LIVE.on ? " two" : ""); b.setAttribute("aria-label", "Segui il Gruppetto");
  b.innerHTML = `<i></i><span>Gruppetto</span> <b data-noi18n>${GRP.list.length || 1}</b>`; b.addEventListener("click", () => { location.hash = groupHash(GRP.on.id, GRP.on.key); }); document.body.appendChild(b);
}
/* the page was reloaded in the middle of the ride: still in */
try { const o = JSON.parse(localStorage.getItem(GRP_KEY) || "null");
  if (o && o.exp > Date.now() && parseGroupHash(groupHash(o.id, o.key))) setTimeout(async () => { GRP.on = o; groupStart(); if (!GRP.meta) { try { const r = await groupCall(o.id, "all"), m = r.ok && await unseal(o.key, r.j.d); if (r.status === 404) return groupForget(); if (m && !GRP.meta) GRP.meta = readMeta(m, groupModel(m.f)); } catch { /* no signal: the positions go up anyway */ } } }, 0); else localStorage.removeItem(GRP_KEY); } catch { /* private mode */ }

/* who opened the link */
const SEE = { t: 0, seq: 0, mk: null, el: null };
function seeStop() { SEE.seq++; clearTimeout(SEE.t); if (SEE.mk) SEE.mk.remove(); SEE.mk = SEE.el = null; }
function openLive({ id, key }) {
  setMode("point"); panel.innerHTML = ""; S.cam = null; seeStop();
  const my = SEE.seq; document.body.classList.add("clmap");
  const card = document.createElement("section"); card.id = "mapCard"; card.className = "mapcard pt";
  card.innerHTML = `<button type="button" class="tolist" id="toPage">${ICON.back}<span>Torna alla mappa</span></button><div class="mcb"><div class="mct" role="status"><b>Cerco la posizione…</b></div></div>
    <div class="ptb" hidden><button type="button" class="btn pri" id="seeNav">Raggiungi</button><button type="button" class="btn" id="seeC">Centra</button><button type="button" class="btn" id="seeCopy">Copia le coordinate</button></div>`;
  document.body.appendChild(card); $("#toPage").addEventListener("click", () => location.replace("#/mappa"));
  let fix = null, exp = 0, first = true, follow = true; const mct = card.querySelector(".mct"), btns = card.querySelector(".ptb"), size = () => document.documentElement.style.setProperty("--card-h", Math.round(card.getBoundingClientRect().height) + "px");
  const words = (a) => (a.unit === "now" ? "adesso" : a.unit === "s" ? `${a.n} secondi fa` : a.unit === "min" ? (a.n === 1 ? "un minuto fa" : `${a.n} minuti fa`) : a.n === 1 ? "un'ora fa" : `${a.n} ore fa`);
  const paint = () => {
    const old = Date.now() - fix.t > OLD_MS, kmh = Math.round(fix.v * 3.6);
    mct.innerHTML = `<b${fix.n ? " data-noi18n" : ""}>${fix.n ? esc(fix.n) : "In giro in bici"}</b><small class="${old ? "old" : "liv"}">${words(ageOf(fix.t))}</small>${old ? `<small>Forse non c'è campo: questa è l'ultima posizione.</small>` : kmh >= 3 ? `<small data-noi18n>${esc(kmh)} km/h</small>` : ""}<small><span>Condivisa fino alle</span> <span data-noi18n>${esc(hm(new Date(exp).toISOString()))}</span></small>`;
    btns.hidden = false; size();
    if (!SEE.mk) { SEE.el = document.createElement("div"); SEE.el.className = "seedot"; SEE.el.innerHTML = "<i></i>"; SEE.mk = new maplibregl.Marker({ element: SEE.el }).setLngLat([fix.lo, fix.la]).addTo(map); }
    SEE.mk.setLngLat([fix.lo, fix.la]); SEE.el.classList.toggle("old", old);
  };
  const go = (ms) => map.easeTo({ center: [fix.lo, fix.la], zoom: first ? 14 : map.getZoom(), offset: DESKTOP() ? [0, 0] : [0, -Math.round(card.getBoundingClientRect().height / 2)], duration: ms });
  const end = (t, sub) => { mct.innerHTML = `<b>${t}</b><small>${sub}</small>`; btns.hidden = true; size(); if (SEE.mk) SEE.mk.remove(); SEE.mk = null; };
  $("#seeNav").addEventListener("click", () => fix && navTo({ lat: fix.la, lon: fix.lo }));
  $("#seeC").addEventListener("click", () => { follow = true; if (fix) go(600); });
  $("#seeCopy").addEventListener("click", () => fix && navigator.clipboard.writeText(coordText(fix.la, fix.lo)).then(() => toast("Coordinate copiate"), () => toast(coordText(fix.la, fix.lo), 5000)));
  const drag = () => { if (my === SEE.seq) follow = false; else map.off("dragstart", drag); }; map.on("dragstart", drag);
  const ask = async () => {
    if (my !== SEE.seq) return;
    let r = null, j = null;
    if (!document.hidden || first) try { r = await fetch("/api/live/" + id, { cache: "no-store", signal: AbortSignal.timeout(12000) }); if (r.ok) j = await r.json(); } catch { /* no signal: the next round */ }
    if (my !== SEE.seq) return;
    if (r && r.status === 404) return end("Condivisione finita", "Chi ti ha mandato il link non la condivide più.");
    if (j) { const o = await unseal(key, j.d); if (my !== SEE.seq) return; if (!goodFix(o)) return end("Link non valido", "Fatti rimandare il link: forse è stato tagliato."); const moved = !fix || fix.la !== o.la || fix.lo !== o.lo; fix = o; exp = j.exp; paint(); if (follow && moved) { clearPad(); go(first ? 0 : 900); } first = false; }
    else if (fix) paint(); else if (r) mct.innerHTML = `<b>Non riesco a leggerla ora</b><small>Riprovo da solo tra poco.</small>`;
    SEE.t = setTimeout(ask, POLL_MS);
  };
  ask();
}

/* the picture: the light map from above, north up, with contour lines (a second hidden map, as in "Crea post") */
async function snapPoint(p) {
  const pr = 2, side = PLACE / pr, box = document.createElement("div");
  box.style.cssText = `position:fixed;left:-${PLACE + 200}px;top:0;width:${side}px;height:${side}px;pointer-events:none;opacity:0`; document.body.appendChild(box);
  let m = null;
  try {
    m = new maplibregl.Map({ container: box, style: basemap("chiara").style, center: [p.lon, p.lat], zoom: 13.6, interactive: false, attributionControl: false, canvasContextAttributes: { preserveDrawingBuffer: true }, pixelRatio: pr, fadeDuration: 0 });
    if (!await new Promise((res) => { m.once("load", () => res(true)); setTimeout(() => res(false), 15000); })) return null;
    const top = m.getStyle().layers.find((l) => l.type === "symbol"), under = top && top.id;
    m.addSource("dem", TERRAIN); m.addLayer({ id: "hs", type: "hillshade", source: "dem", paint: { "hillshade-exaggeration": 0.35 } }, under);
    m.addSource("contours", contourSource());
    for (const l of contourLayers(false)) m.addLayer(l, l.type === "line" ? under : undefined);
    await new Promise((res) => { m.once("idle", res); setTimeout(res, 15000); });
    const out = document.createElement("canvas"); out.width = out.height = PLACE; out.getContext("2d").drawImage(m.getCanvas(), 0, 0, PLACE, PLACE);
    const sc = scaleBar(metresPerPx(p.lat, m.getZoom()), 120);
    return { bg: out, scale: sc && { px: sc.px * pr, text: sc.text } };
  } catch { return null; } finally { try { if (m) m.remove(); } catch { /* gone */ } box.remove(); }
}
async function sharePoint(p, f) {
  const url = location.origin + location.pathname + placeHash(p.lat, p.lon);
  openDialog(`<div class="dform shr"><div class="dh"><h2>Condividi questo punto</h2><button type="button" class="ib" data-close aria-label="Chiudi">${ICON.close}</button></div><div id="ptOut"><p class="note">Preparo l'immagine…</p></div>
    <button type="button" class="btn" id="ptLink">Copia il link</button><p class="note small">Chi apre il link vede questo punto. Noi non lo salviamo.</p></div>`);
  $("#ptLink").addEventListener("click", async () => { try { await navigator.clipboard.writeText(url); toast("Link copiato"); } catch { toast(url, 6000); } });
  const box = $("#ptOut");
  try { await Promise.all([document.fonts.load("italic 800 60px 'Barlow Condensed'"), document.fonts.load("600 34px Barlow"), document.fonts.load("700 34px Barlow")]); } catch { /* system font */ }
  const s = await snapPoint(p); if (!box.isConnected) return;                    // meanwhile the height and the road are ready too
  const title = f.road || tr("Punto sulla mappa"), text = title + " · " + coordText(p.lat, p.lon) + (f.ele != null ? ` · ${f.ele} m` : "");
  const cv = document.createElement("canvas"); cv.width = cv.height = PLACE;
  drawPlace(cv.getContext("2d"), { bg: s && s.bg, scale: s && s.scale, title, sub: coordText(p.lat, p.lon) + (f.ele != null ? ` · ${f.ele} m` : ""), note: f.near ? `${f.near.name} · ${fmtDist(f.near.km, LANG)}` : "", credit: "© OpenStreetMap · OpenMapTiles · " + tr("rilievo") + ": AWS Terrain Tiles" });
  const blob = await new Promise((r) => cv.toBlob(r, "image/jpeg", 0.9)); if (!blob || !box.isConnected) return;
  const file = new File([blob], "locaride_" + coordText(p.lat, p.lon).replace(", ", "_") + ".jpg", { type: "image/jpeg" }), src = URL.createObjectURL(blob), can = !!(navigator.canShare && navigator.canShare({ files: [file] }));
  box.innerHTML = `<img class="shimg" src="${src}" alt="Anteprima del punto">${can ? `<button type="button" class="btn pri" id="ptGo">Condividi</button>` : `<a class="btn pri" href="${src}" download="${esc(file.name)}">Scarica l'immagine</a>`}`;
  // the link goes in the text too: with a picture some apps drop the url field
  if (can) $("#ptGo").addEventListener("click", async () => { try { await navigator.share({ files: [file], title, text: text + "\n" + url }); } catch { /* cancelled */ } });
}

/* ------------------------------------------------------------------ phone sheet: three heights
   On phones the ride builder opens LOW ("peek"), so the map stays the main thing; drag the handle (or the
   title) to half and to full screen. Desktop: side panel as before. The map keeps the ride in view above
   the sheet (padding = sheet height). The climb page left the sheet on 24/12/2026: it is a full page. */
const SHEETS = ["peek", "half", "full"];
function sheetHeights() {
  const tabs = $(".tabs").getBoundingClientRect().height, full = innerHeight - tabs - 12;
  const mk = panel.querySelector("[data-peek]");
  const peek = mk ? Math.round(mk.getBoundingClientRect().bottom - panel.getBoundingClientRect().top + panel.scrollTop + 14) : 170;
  const p = Math.max(120, Math.min(peek, Math.round(full * 0.45)));
  return { peek: p, half: Math.max(p + 60, Math.round(full * 0.55)), full };
}
/* the sheet sets a persistent map padding while dragged; fitBounds adds its own on top, so clear first */
/* only when there is padding to clear: setPadding moves the camera and fires "moveend", which
   re-renders the list, which called clearPad again - an endless loop that froze the page (31/10) */
function clearPad() {
  try {
    if (!mapLoaded) return;
    const p = map.getPadding();
    if (p.top || p.bottom || p.left || p.right) map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });
  } catch { /* old map */ }
}
function sheetPx() { return DESKTOP() ? 0 : (panel.getBoundingClientRect().height || 232); }
function sheetVar() { document.documentElement.style.setProperty("--sheet-h", (DESKTOP() ? 0 : Math.round(panel.getBoundingClientRect().height || 232)) + "px"); }
function setSheet(state, keepMap) {
  if (DESKTOP() || panel.dataset.mode !== "giro") { panel.style.height = ""; sheetVar(); return; }
  S.sheet = SHEETS.includes(state) ? state : "peek";
  panel.dataset.sheet = "peek";                      // the peek height is measured in its compact layout
  const h = sheetHeights()[S.sheet];
  panel.dataset.sheet = S.sheet; panel.style.height = h + "px";
  if (S.sheet !== "full") panel.scrollTop = 0;
  document.documentElement.style.setProperty("--sheet-h", h + "px");
  if (!keepMap && mapLoaded) map.easeTo({ padding: { top: 70, bottom: h + 10, left: 0, right: 0 }, duration: 350 });
}
(function sheetDrag() {
  /* Rick 12/11/2026: "scrolling the sheets down does not work much". Low or half open, a vertical swipe
     anywhere on the sheet moves the sheet (as the big map apps do); only full height scrolls the content.
     Grab zones (handle, title, numbers) start at once; elsewhere the drag starts after 8 px, so a tap on a
     button stays a click. Sliders, carousels and the profile keep their own gestures. */
  let y0 = 0, h0 = 0, t0 = 0, drag = false, moved = false, onHandle = false, cand = null;
  const zone = (t) => t.closest(".handle, .cl-top, .ph, .ov, .cl h1, .sub, .strip") && !t.closest("a, button, input, select, label");
  const own = (t) => t.closest("input, select, textarea, .cards, .sides, svg.pf, .seg, .grip");
  const begin = (e) => {
    drag = true; y0 = cand.y; t0 = cand.t; h0 = panel.getBoundingClientRect().height;
    panel.classList.add("dragging"); try { panel.setPointerCapture(e.pointerId); } catch { /* pointer gone */ }
  };
  panel.addEventListener("pointerdown", (e) => {
    cand = null; drag = false;
    if (DESKTOP() || !panel.dataset.sheet) return;
    const t = e.target, z = zone(t), full = panel.dataset.sheet === "full";
    if (full && panel.scrollTop > 0 && !t.closest(".handle")) return;   // reading: the content scrolls
    if (!z && (full || own(t))) return;
    cand = { y: e.clientY, t: performance.now() }; moved = false; onHandle = !!t.closest(".handle");
    if (z) begin(e);
  });
  panel.addEventListener("pointermove", (e) => {
    if (!cand) return;
    const dy = e.clientY - cand.y;
    if (!drag) { if (Math.abs(dy) < 8) return; begin(e); }
    if (Math.abs(dy) > 6) moved = true;
    const H = sheetHeights(); panel.style.height = Math.max(H.peek * 0.8, Math.min(H.full, h0 - dy)) + "px";
  });
  const end = (e) => {
    const was = drag; drag = false; cand = null;
    if (!was) return;
    panel.classList.remove("dragging");
    const i = SHEETS.indexOf(S.sheet);
    if (!moved) { if (onHandle) setSheet(SHEETS[(i + 1) % 3]); else setSheet(S.sheet, true); return; }
    const H = sheetHeights(), h = panel.getBoundingClientRect().height, v = (e.clientY - y0) / Math.max(1, performance.now() - t0);
    let next;
    if (v < -0.5) next = SHEETS[Math.min(2, SHEETS.indexOf(nearest(H, h)) + (nearest(H, h) === S.sheet ? 1 : 0))];
    else if (v > 0.5) next = SHEETS[Math.max(0, SHEETS.indexOf(nearest(H, h)) - (nearest(H, h) === S.sheet ? 1 : 0))];
    else next = nearest(H, h);
    setSheet(next);
  };
  const nearest = (H, h) => SHEETS.reduce((a, b) => (Math.abs(H[b] - h) < Math.abs(H[a] - h) ? b : a));
  panel.addEventListener("pointerup", end); panel.addEventListener("pointercancel", end);
  addEventListener("resize", () => { if (panel.dataset.sheet) setSheet(S.sheet, true); else sheetVar(); });
})();

/* ------------------------------------------------------------------ start page (Rick 24/12/2026: "Pedala come un local")
   One look: a box that finds everything, the climbs with good weather near the rider today, the map, the classics,
   the rides of the season, the next events. The position is asked only when the rider taps the button; then it is
   remembered on the device (about 1 km). Everything is drawn from small files: the big index is not waited for. */
const HOME_T = { it: ["Pedala<br>come un local", "Accedi"], en: ["Ride<br>like a local", "Sign in"], es: ["Pedalea como<br>los de aquí", "Entrar"] }[LANG] || ["Pedala<br>come un local", "Accedi"];
const HERE_KEY = "lr_here";
function saveHere(p) { try { localStorage.setItem(HERE_KEY, packHere(p)); } catch { /* private mode */ } }
function knownHere() {
  if (ME.pos && Date.now() - ME.pos.t < 600000) return { lat: ME.pos.lat, lon: ME.pos.lon };
  try { return unpackHere(localStorage.getItem(HERE_KEY)); } catch { return null; }
}
let CARDS = null, HOMEW = null;   // HOMEW: { key, t, near, famous } - the weather asked in the last half hour
function loadCards() {
  if (!CARDS) CARDS = fetch(new URL("../salite/schede.json", import.meta.url)).then((r) => { if (!r.ok) throw new Error("schede " + r.status); return r.json(); }).then(readCards).catch((e) => { CARDS = null; throw e; });
  return CARDS;
}
const cardHref = (c) => climbHash(c.id) + (c.side && c.side !== "Versante" ? "?da=" + encodeURIComponent(c.side) : "");
const mmHtml = (t) => (t ? `<span class="mm" role="group" aria-label="Massima e minima in cima"><span><b data-noi18n>${esc(t.max)}°</b><small>max</small></span><span class="lo"><b data-noi18n>${esc(t.min)}°</b><small>min</small></span></span>` : "");
function renderHome() {
  const back = wentBack && S.homeY;
  setMode("home");
  const here = knownHere(), day = rideDay(new Date().getHours()), more = (h, t) => `<a class="hmore" href="${h}">${t}</a>`;
  panel.innerHTML = `<div class="hm">
    <header class="hero">
      <div class="htop"><span class="hlogo" data-noi18n><i></i>LocaRide</span>
        <div class="clr"><button type="button" class="hlang" id="hLang" data-noi18n aria-label="${esc($("#blang").getAttribute("aria-label"))}">${esc(NEXT_LANG.toUpperCase())}</button><span id="hUser">${homeUser(S.user)}</span></div></div>
      <div class="hsay"><h1>${HOME_T[0]}</h1>
      <p>Trova la salita o il giro per oggi, il meteo sul passo e dove riempire la borraccia. Gratis, senza registrarti.</p>
      <a class="hguide" href="#/guida" data-noi18n>${icon("star", 20)}<span>${esc(guide(LANG).link)}</span></a></div>
      <div class="hfind"><form class="search hs" role="search" autocomplete="off">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
        <input id="hq" type="search" enterkeyhint="search" placeholder="Salita, giro, evento o paese" aria-label="Cerca una salita, un giro, un evento o un paese"></form>
      <ul id="hres" class="results" hidden></ul>
      <div class="hex"><span>Prova con</span>${(SEARCH_EXAMPLES[LANG] || SEARCH_EXAMPLES.it).map((x) => `<button type="button" data-ex="${esc(x)}" data-noi18n>${esc(x)}</button>`).join("")}</div>
      <button type="button" class="btn pri hnear" id="hLoc"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg><span>Trova salite vicino a me</span></button></div>
    </header>
    <div class="hbody">
    <section class="hsec" id="hNear"${here ? "" : " hidden"}><h2>${day ? "Buone per domani" : "Buone per oggi"}</h2><p class="hsub">Carico il meteo…</p><div class="hlist"></div></section>
    <a class="htrip" id="hTrip" href="#/cicloviaggio"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="3" width="12" height="13" rx="3"/><path d="M6 10h12M9 13h.01M15 13h.01M8 20l1.5-4M16 20l-1.5-4M7.5 20h9"/></svg><span><b>Crea il tuo CicloViaggio</b><small>Bici, treno e bus insieme, anche in più giorni. Col road book da stampare.</small></span><span class="go" aria-hidden="true">›</span></a>
    <section class="hsec mapsec"><h2>Guardale sulla mappa</h2><div class="mapbox" id="mapBox"><a href="#/mappa" aria-label="Apri la mappa"><span class="btn pri">Apri la mappa</span></a></div></section>
    <section class="hsec" id="hFam"><h2>I passi famosi</h2><div class="hlist"></div></section>
    <section class="hsec" id="hGiri" hidden><h2>Giri di stagione</h2><div class="hlist"></div>${more("#/giri", "Tutti i giri")}</section>
    <section class="hsec" id="hEv" hidden><h2>Prossimi eventi</h2><div class="hlist"></div>${more("#/eventi", "Tutti gli eventi")}</section>
    <p class="hfoot"><a href="/salite/">Tutte le salite dalla A alla Z</a><a href="/giri/">Tutti i giri consigliati</a></p>
    </div>
  </div>`;
  const box = searchBox($("#hq"), $("#hres"), $(".hs"));
  panel.querySelectorAll("[data-ex]").forEach((b) => b.addEventListener("click", () => { const i = $("#hq"); i.value = b.dataset.ex; i.focus(); i.dispatchEvent(new Event("input")); box.paint(); }));
  $("#hLang").addEventListener("click", () => { setLang(NEXT_LANG); location.reload(); });
  $("#hLoc").addEventListener("click", homeLocate);
  wireHomeUser();
  mapToBox();
  if (here) homeBox(here);
  homeWeather(here, day).then(() => { if (back && panel.dataset.mode === "home") panel.scrollTop = S.homeY; });
  homeEvents(); homeGiri(here);
  if (back) panel.scrollTop = S.homeY;
  // already allowed: refresh the place in silence (nothing is ever asked at opening)
  if (navigator.permissions && navigator.permissions.query) navigator.permissions.query({ name: "geolocation" }).then((p) => {
    if (p.state !== "granted" || S.homeGps) return;
    S.homeGps = true;
    hereNow().then((h) => { if (!h) return; saveHere(h); if (panel.dataset.mode === "home" && (!here || distKm(here.lat, here.lon, h.lat, h.lon) > 5)) { homeBox(h); homeWeather(h, day); homeGiri(h); } });
  }).catch(() => { /* not supported */ });
}
/* the guide to every function (lib/guide.mjs): the radios to hear, the group in three steps, then a list with the way to each page */
function renderGuide() {
  setMode("diario");
  const g = guide(LANG), says = radioSamples(LANG), row = ([ic, t, p, h]) => `<a class="hrow gu" href="${esc(h)}">${icon(ic, 24)}<span class="ht"><b>${esc(t)}</b><small>${esc(p)}</small></span><span class="go" aria-hidden="true">›</span></a>`;
  panel.innerHTML = `<div class="hm guide" data-noi18n>
    <header class="hero"><div class="hsay"><a class="gback" href="#/">${ICON.back}<span>${esc(g.back)}</span></a><h1>${esc(g.title)}</h1><p>${esc(g.intro)}</p></div>
      <section class="gvoice"><h2>${esc(g.voice[0])}</h2><p>${esc(g.voice[1])}</p>
        ${says.map(([k, name, say]) => `<div class="gradio"><h3>${esc(name)}</h3><button type="button" data-say="${esc(k)}" aria-label="${esc(g.play + ": " + name)}">${NAV_ICON.voice(true)}<q>${esc(say)}</q></button><p>${esc(g.radio[k])}</p></div>`).join("")}
        <p class="gwhere">${NAV_ICON.pocket}<span>${esc(g.where)}</span></p></section></header>
    <div class="hbody">
      <section class="hsec ggroup"><h2>${esc(g.group[0])}</h2><p class="hsub">${esc(g.group[1])}</p><ol>${g.steps.map((x) => `<li>${esc(x)}</li>`).join("")}</ol><button type="button" class="btn pri" id="guGroup">${esc(g.go)}</button></section>
      ${g.parts.map(([t, l]) => `<section class="hsec"><h2>${esc(t)}</h2><div class="hlist">${l.map(row).join("")}</div></section>`).join("")}
    </div></div>`;
  $("#guGroup").addEventListener("click", () => groupDialog(true));
  panel.querySelectorAll("[data-say]").forEach((b) => b.addEventListener("click", () => {          // a tap here wants to hear it, also with the navigator's voice off
    if (typeof speechSynthesis === "undefined") return; speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(says.find((x) => x[0] === b.dataset.say)[2]); u.lang = LOC; u.rate = 1.05;
    panel.querySelectorAll("[data-say]").forEach((x) => x.classList.toggle("on", x === b)); u.onend = u.onerror = () => b.classList.remove("on"); speechSynthesis.speak(u);
  }));
}
const homeUser = (u) => (u ? `<a class="hav" href="#/profilo" aria-label="Il tuo profilo">${avatarHtml(u, "tav")}</a>` : `<button type="button" class="hin" id="hIn" data-noi18n>${esc(HOME_T[1])}</button>`);
function wireHomeUser() { const b = $("#hIn"); if (b) b.addEventListener("click", () => openAccount(async () => { S.user = await currentUser(); paintTabAvatar(S.user); paintHomeUser(); })); }
function paintHomeUser() { const el = $("#hUser"); if (el) { el.innerHTML = homeUser(S.user); wireHomeUser(); } }
/* the map around the rider, flat, wide enough to hold the climbs suggested above it */
function homeBox(h, list = []) {
  if (S.three) set3d(false);
  const pts = [h, ...list], la = pts.map((p) => p.lat), lo = pts.map((p) => p.lon), m = 0.12;
  map.fitBounds([[Math.min(...lo) - m, Math.min(...la) - m], [Math.max(...lo) + m, Math.max(...la) + m]], { padding: 10, maxZoom: 10, pitch: 0, bearing: 0, duration: 0 });
}
async function homeLocate() {
  const b = $("#hLoc"), lab = b && b.querySelector("span"); if (!b || b.disabled) return;
  const was = lab.textContent; b.disabled = true; lab.textContent = tr("Cerco la tua posizione…");
  const h = await hereNow();
  if (!b.isConnected) return;
  b.disabled = false; lab.textContent = was;
  if (!h) { toast(tr("Posizione non disponibile: cerca un paese qui sopra"), 4000); $("#hq").focus(); return; }
  saveHere(h); S.homeGps = true; homeBox(h);
  const sec = $("#hNear"); sec.hidden = false; sec.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  homeWeather(h, rideDay(new Date().getHours())); homeGiri(h);
}
/* one request for the climbs near the rider and the classics; the answer is kept half an hour */
async function homeWeather(here, day) {
  let cards; try { cards = await loadCards(); } catch { cards = []; }
  await wcReady;
  const date = isoDay(new Date(Date.now() + day * 864e5)), byId = new Map(cards.map((c) => [c.id, c]));
  const shutOn = (c) => { const p = closureFor(WC, c.lat, c.lon); return !!(p && blocked(p, date)); };
  const maybeOn = (c) => { const p = closureFor(WC, c.lat, c.lon), i = p && closureInfo(p, date, LANG); return !!(i && i.state); };
  let near = here ? nearCards(cards, here, distKm, { ok: (c) => !shutOn(c) }) : [];
  if (here && near.length < 3) {                      // no static pages there (abroad): the index, without the little profile
    const st = await indexAt(here.lat, here.lon).catch(() => null);
    if (st) near = nearCards(st.climbs, here, distKm, { km: 100, ok: (c) => !shutOn(c) && !c.q });
  }
  const fam = FAMOUS.map((id) => byId.get(id)).filter(Boolean).map((c) => ({ ...c, shut: shutOn(c) }));
  const ask = near.concat(fam.filter((c) => !c.shut)), key = day + "|" + ask.map((c) => c.id).join();
  if (!HOMEW || HOMEW.key !== key || Date.now() - HOMEW.t > 18e5) {
    let hs = null; try { hs = await fetchForecast(ask.map((c) => ({ lat: c.lat, lon: c.lon, ele: c.elevation })), day + 1); } catch { hs = null; }
    HOMEW = { key, t: hs ? Date.now() : 0, by: new Map(ask.map((c, i) => [c.id, hs && hs[i] ? { v: dayVerdict(hs[i], day), t: dayTemps(hs[i], day) } : null])) };
  }
  if (panel.dataset.mode !== "home") return;
  HOMEW.here = here;
  paintHomeFamous(fam, HOMEW.by);
  if (here) paintHomeNear(near.map((c) => ({ c, maybe: maybeOn(c), ...(HOMEW.by.get(c.id) || { v: { tone: "na" } }) })), day);
}
function paintHomeNear(rows, day) {
  const sec = $("#hNear"); if (!sec) return;
  const { list, good } = bestToday(rows), any = list.length ? list : rows.slice(0, 3);
  sec.hidden = false;
  HOMEW.show = any.map((x) => x.c); if (HOMEW.here) homeBox(HOMEW.here, HOMEW.show);
  sec.querySelector("h2").textContent = tr(good || !list.length ? (day ? "Buone per domani" : "Buone per oggi") : "Vicino a te");
  sec.querySelector(".hsub").innerHTML = !any.length ? `<span>Entro 60 km non abbiamo ancora salite.</span>` : !list.length ? `<span>Meteo non disponibile ora.</span>`
    : good ? `<span>Vicino a te, con i gradi che trovi in cima.</span>` : `<span>${day ? "Domani" : "Oggi"} il tempo non aiuta: queste sono le migliori.</span>`;
  sec.querySelector(".hlist").innerHTML = any.map(({ c, v, t, maybe }) => `<a class="hrow" href="${esc(cardHref(c))}">
      <span class="ht"><b data-noi18n>${esc(c.name)}</b><small><span data-noi18n>${c.km ? `${esc(num(c.km))} km · ${esc(num(c.avg))}%` : `${esc(c.elevation || "")} m`}</span> · <span>a ${esc(Math.max(1, Math.round(c.dist)))} km</span></small>${v.tone === "bad" || v.tone === "warn" ? `<span class="pill ${v.tone}">${esc(v.label)}</span>` : maybe ? `<span class="shut warn">Forse chiuso</span>` : ""}</span>
      ${c.p ? `<svg class="mini" width="80" height="40" viewBox="0 0 80 40" aria-hidden="true">${miniProfile(c)}</svg>` : "<span></span>"}${mmHtml(t)}</a>`).join("")
    + (any.length ? `<a class="hmore" href="#/oggi" id="hAll">${day ? "Tutte le salite di domani, ora per ora" : "Tutte le salite di oggi, ora per ora"}</a>` : "");
  const all = $("#hAll"); if (all) all.addEventListener("click", () => { S.day = day; });   // the list opens on the day the home talks about
}
function paintHomeFamous(fam, by) {
  const el = $("#hFam .hlist"); if (!el) return;
  if (!fam.length) { $("#hFam").hidden = true; return; }
  el.innerHTML = fam.sort((a, b) => a.shut - b.shut).map((c) => { const w = by.get(c.id);
    return `<a class="hrow fam" href="${esc(cardHref(c))}"><span class="ht"><b data-noi18n>${esc(c.name)}</b><small data-noi18n>${esc(num(c.km))} km · ${esc(num(c.avg))}%</small></span><svg class="mini" width="80" height="40" viewBox="0 0 80 40" aria-hidden="true">${miniProfile(c)}</svg>${c.shut ? `<span class="hshut">Chiuso d'inverno</span>` : mmHtml(w && w.t)}</a>`; }).join("");
}
async function homeEvents() {
  await evReady;
  const el = $("#hEv"); if (!el) return;
  const list = upcoming(EV, isoDay(new Date()), 400).slice(0, 3);
  if (!list.length) return;
  el.hidden = false;
  el.querySelector(".hlist").innerHTML = list.map((e) => { const [, m, d] = e.date.split("-").map(Number), mo = new Date(2027, m - 1, 1).toLocaleDateString(LOC, { month: "short" });
    return `<a class="hrow ev" href="#/eventi?e=${esc(encodeURIComponent(e.id))}"><span class="hd" data-noi18n><b>${d}</b><small>${esc(mo)}</small></span><span class="ht"><b data-noi18n>${esc(e.name)}</b><small>${e.where ? `<span data-noi18n>${esc(e.where)}</span> · ` : ""}<span>${esc(EVENT_TYPES[e.type].label)}</span></small></span></a>`; }).join("");
}
/* the rides file (0.9 MB) is fetched only when the rider scrolls towards them */
async function homeGiri(here) {
  const el = $("#hGiri"), before = $("#hFam"); if (!el) return;
  if (!GIRI) await new Promise((res) => { const io = new IntersectionObserver((x) => { if (x.some((k) => k.isIntersecting)) { io.disconnect(); res(); } }, { root: panel, rootMargin: "600px" }); io.observe(before); });
  if (!GIRI) { try { GIRI = await loadGiri(); } catch { return; } }
  if (!el.isConnected) return;
  const sea = seasonOf(), rows = homeRides(pickGiri(GIRI, { stagione: sea, here, dist: (a, b) => distKm(a.lat, a.lon, b.lat, b.lon) }), here);
  if (!rows.length) return;
  el.hidden = false;
  el.querySelector(".hlist").innerHTML = rows.map(({ g, km }) => `<a class="hrow gi" href="${esc(giroHash(g))}"><span class="ht"><b data-noi18n>${esc(g.nome)}</b><small><span data-noi18n>${esc(num(g.calcolo.km, 0))} km · +${esc(num(g.calcolo.disl, 0))} m</span>${g.calcolo.livello ? ` · <span>${esc(g.calcolo.livello)}</span>` : ""}${here ? ` · <span>a ${esc(Math.max(1, Math.round(km)))} km</span>` : ""}</small></span><span class="go" aria-hidden="true">›</span></a>`).join("");
}

/* ------------------------------------------------------------------ small tips (Rick 24/12/2026): no tour at the opening.
   One line where it is needed, one per visit, gone for good once closed or once the rider has done the thing. */
const tipSeen = (k) => { try { return localStorage.getItem("lr_tip_" + k) === "1"; } catch { return true; } };
function tipDone(k) { try { localStorage.setItem("lr_tip_" + k, "1"); } catch { /* private mode */ } const t = $(`[data-tip="${k}"]`); if (t) t.remove(); }
function tip(k, anchor, text) {
  if (!anchor || tipSeen(k) || (S.tip && S.tip !== k) || $(`[data-tip="${k}"]`)) return;
  S.tip = k;
  const d = document.createElement("div"); d.className = "tipb"; d.dataset.tip = k; d.setAttribute("role", "note");
  d.innerHTML = `<span>${esc(text)}</span><button type="button" aria-label="Chiudi il consiglio">${ICON.close}</button>`;
  d.querySelector("button").addEventListener("click", () => tipDone(k));
  anchor.after(d);
}

/* ------------------------------------------------------------------ climbs in view */
function renderList() {
  setMode("list");
  const b = map.getBounds(), r = inBounds({ s: b.getSouth(), n: b.getNorth(), w: b.getWest(), e: b.getEast() }, Infinity);
  const all = (r.list || []).filter(passesFilter), list = all.slice(0, 30);
  const total = all.length;   // what the filters leave, not every climb in view
  panel.innerHTML = `<div class="handle"></div>
    <div class="ph"><h2>${total ? esc(total.toLocaleString(LOC)) + " salite qui" : "Nessuna salita qui"}</h2><small>${list.length ? "le più dure" : "sposta o allarga la mappa"}</small></div>
    ${list.length ? `<div class="cards">${list.map(card).join("")}</div>` : `<p class="empty">Zoom indietro o cambia filtro.</p>`}`;
  sheetVar();   // measured now that the cards are there: before, the map's buttons ended up under them
  if (list.length) tip("dots", $(".top"), "Tocca un puntino: è una salita. Il colore dice quanto è dura, dal blu al viola.");
}
function card(c) {
  const d = c.difficulty || 0;
  return `<a class="card" href="${esc(climbHash(c.id))}" style="text-decoration:none;color:inherit">
    <span class="badge" style="background:${difficultyColor(d)}">${d ? d + "/10" : "–"}</span>
    <span class="nm">${esc(c.name)}</span>
    <span class="mt">${c.elevation ? esc(c.elevation) + " m" : ""}${c.cat ? " · cat. " + esc(c.cat) : ""}</span>${shutTag(c)}</a>`;
}
/* "Chiuso" / "Forse chiuso" on every list that shows or suggests a climb (Rick 12/11/2026) */
function shutTag(c, day = isoDay(new Date())) {
  const t = closureTag(closureFor(WC, c.lat, c.lon), day);
  return t ? ` <span class="shut ${t.tone}">${esc(t.text)}</span>` : "";
}

/* ------------------------------------------------------------------ climb */
async function openClimb(id, da = "") {
  setMode("climb");
  if (S.view === "map") document.body.classList.add("clmap");   // the map stays while the climb loads, no page in between
  panel.innerHTML = `<div class="loading">Carico la salita…</div>`;
  let c; tryGear = null;
  try { await loadIndex(); c = await getClimb(id); } catch { c = null; }
  const now = parseClimbHash(location.hash); if (!now || ![String(id), c && String(c.id)].includes(now.id)) return;   // another dot was tapped in the meantime
  if (!c) { closeMapCard(); panel.innerHTML = `<div class="loading">Salita non trovata. <a href="#/mappa">Torna alla mappa</a></div>`; return; }
  const named = location.hash.replace(/^#\/s\/[^?]+/, climbHash(c.id));
  if (named !== location.hash) { history.replaceState(history.state, "", named); lastHash = location.hash; }   // an old link, by id: from here on the address has the name
  if (S.sel !== c) { S.sel = c; S.side = 0; }
  const want = sideIndex((c.versanti || []).filter((v) => v.distance_km > 0), da); if (want >= 0) S.side = want;   // the side of the page the rider comes from
  renderClimb();
  loadVerdict(c);
  addClimb(USE, String(c.id));                      // anonymous count of opened climbs (lib/stats.mjs)
  S.engaged = true;                                 // someone reading a climb: suggest the app when back on the map, never on top of the climb
}

function renderClimb() {
  const c = S.sel, vs = (c.versanti || []).filter((v) => v.distance_km > 0);
  const v = vs[S.side] || vs[0];
  const d = c.difficulty || 0, top = esc(c.name);
  const wc = closureFor(WC, c.lat, c.lon), head = (sub) => `<header class="chd">
    <div class="cl-top"><button type="button" class="ib" id="clBack" aria-label="Indietro">${ICON.back}</button>
      <div class="clr"><button type="button" class="ib navgo" id="navTop" aria-label="Naviga fino alla salita" title="Naviga fino alla salita"${v ? "" : " hidden"}>${ICON.nav}</button><button type="button" class="ib" id="share" aria-label="Condividi">${ICON.share}</button></div></div>
    <h1>${top}</h1>
    <p class="sub">${sub}</p>
    ${coppiHtml(c)}
    ${vs.length > 1 ? `<div class="sides" role="group" aria-label="Versante">${vs.map((x, i) => `<button type="button" data-side="${i}" aria-pressed="${x === v}">${esc(x.side || "Versante " + (i + 1))}${x.shut ? ` <i class="shut">chiusa</i>` : ""}</button>`).join("")}</div>` : v && v.side ? `<p class="sub one">${esc(v.side)}</p>` : ""}
  </header>`;
  const tops = (v && sideStats(v).top) ?? c.elevation;   // the number under the name is the one on the profile
  const facts = [tops ? `<span data-noi18n>${esc(tops)} m</span>` : "", d ? `<span>difficoltà ${esc(d)} su 10</span>` : "", c.cat ? `<span>cat. ${esc(c.cat)}</span>` : "",
    wc && blocked(wc, isoDay(new Date())) ? `<span class="wck">chiuso d'inverno</span>` : c.status === "seasonal" ? "<span>stagionale</span>" : ""].filter(Boolean).join(" · ");
  const wireHead = () => { $("#clBack").addEventListener("click", () => goBack()); $("#share").addEventListener("click", () => share(c)); };
  if (!v) {
    panel.innerHTML = `<div class="cl cp">${head(facts)}<p class="note">Di questa salita non abbiamo ancora i versanti.</p>${mapBoxHtml(c)}</div>`;
    wireHead(); setClimbView(S.view || "page"); return;
  }
  const st = sideStats(v), rows = kmTable(v), hard = hardestKm(rows);
  const maxG = Math.max(12, ...rows.map((r) => r.g));
  const acc = (id, ic, title, body, open = false) => (body ? `<details class="acc" id="${id}"${open ? " open" : ""}><summary>${icon(ic)}<span>${title}</span></summary>${body}</details>` : "");
  panel.innerHTML = `<div class="cl cp">${head(facts)}
    <div class="cla">
    ${shutHtml(v)}${roughHtml(v)}
    <div class="strip">
      <div><b>${num(st.km)}</b><span>km</span></div>
      <div><b>+${esc(st.gain)}</b><span>dislivello</span></div>
      <div><b>${num(st.avg)}%</b><span>media</span></div>
      ${hardKm(v) != null ? `<div class="mx"><b>${num(hardKm(v))}%</b><span>km più duro</span></div>` : ""}
    </div>
    <figure class="prof" id="climbProf">
      ${profSvg(v, ...profSize().slice(0, 2), "Profilo altimetrico " + c.name, [], null, profSize()[2], true)}
      <figcaption><span>0 km</span><span>pendenza km per km, in %</span><span>${num(st.km)} km</span></figcaption>
      <div class="gleg">${GRADE_STOPS.map((g) => `<span style="--c:${g.color}">${esc(g.label)}</span>`).join("")}</div>
    </figure>
    ${implausible(v) && !v.shut ? `<div class="warnbox"><b>Dati da verificare</b><p>Pendenze non credibili per una strada asfaltata (${v.maxGradient >= 30 ? "max " + num(v.maxGradient, 0) + "%" : "media " + num(v.avgGradient) + "% su " + num(v.distance_km) + " km"}): probabile errore del modello del terreno (galleria, ponte) o un tratto che non è una strada asfaltata. Per questo non compare tra le salite più dure.</p><button type="button" class="btn" id="warnRep">Segnala com'è davvero</button></div>` : ""}
    </div>
    <div class="clside">
    ${closureHtml(c)}
    <div class="verdict" id="verdict"><p>Carico il meteo…</p></div>
    ${eventsHtml(c)}
    <section class="sec" id="news" hidden></section>
    ${mapBoxHtml(c)}
    </div>
    <div class="accs">
      ${acc("aWater", "water", "Acqua e bar lungo la strada", `<section class="sec" id="water"><h3>Acqua e ristori sulla salita</h3><p class="note">Cerco fontane e bar lungo la strada…</p></section>`)}
      ${acc("aKm", "slope", "Pendenza chilometro per chilometro", `<table class="rb"><caption>Road book</caption>
      <thead><tr><th scope="col">KM</th><th scope="col">PENDENZA</th><th scope="col" style="text-align:right">QUOTA</th></tr></thead>
      <tbody>${rows.map((r, i) => `<tr class="${i === hard ? "hard" : ""}"><td>${num(r.k, r.k % 1 ? 1 : 0)}</td><td><div class="bar"><i style="width:${Math.max(4, Math.min(70, r.g / maxG * 70)).toFixed(0)}%;background:${gradeColor(r.g)}"></i><b>${num(r.g)}%</b></div></td><td>${esc(r.e)}</td></tr>`).join("")}
      <tr class="summit"><td>${icon("peak", 18)}</td><td>${top}</td><td>${esc(st.top ?? c.elevation)}</td></tr></tbody></table>`)}
      ${acc("aGears", "gear", "Con i tuoi rapporti", gearsHtml(c, v))}
      ${acc("aTimes", "clock", "Quanto ci metti", timesHtml(c, vs))}
      ${acc("aWeek", "weather", meteoTitle(c) + ", 7 giorni", `<section class="sec" id="week"><h3>Meteo 7 giorni in cima</h3><p class="note">Carico…</p></section>`)}
      ${acc("aGiri", "route", "I giri che passano di qui", `<section class="sec" id="giriSal" hidden></section>`)}
      ${acc("aCmp", "compare", "Versanti a confronto", vs.length > 1 ? compareHtml(c, vs) : "")}
      ${acc("aShade", "sun", "Sole e ombra", `<section class="sec" id="shade" hidden></section>`)}
      ${acc("aFacts", "road", "Strada, traffico e altro", `<div class="facts">
      ${st.start != null ? `<div><span>Quota</span><b data-noi18n>${esc(st.start)} → ${esc(st.top)} m</b></div>` : ""}
      ${v.exposure ? `<div><span>Esposizione</span><b>${esc(v.exposure)}</b></div>` : ""}
      ${c.surfaceLabel ? `<div><span>Fondo</span><b>${esc(cleanLabel(c.surfaceLabel))}</b></div>` : ""}
      ${trafficFacts(v, c)}
      ${hard >= 0 && hardKm(v) != null ? `<div><span>Km più duro</span><b>${num(rows[hard].g)}% al km ${num(rows[hard].k, rows[hard].k % 1 ? 1 : 0)}</b></div>` : ""}
    </div>
    ${c.description || (c.tips && c.tips.length) ? `<section class="sec tip"><h3>Da sapere</h3>${c.description ? `<p class="note" lang="it" data-noi18n>${esc(c.description)}</p>` : ""}${c.tips && c.tips.length ? `<ul class="tips" lang="it" data-noi18n>${c.tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}</section>` : ""}
    ${stravaHtml(c)}`)}
      ${acc("aRate", "star", "Voti e commenti", `<section class="sec" id="rating"><h3>Valutazioni della community</h3><p class="note">Carico…</p></section>`)}
      <button type="button" class="accb" id="sendBtn">${icon("device")}<span>Manda a Garmin, Wahoo o Karoo</span></button>
      <button type="button" class="accb" id="postBtn">${icon("image")}<span>Crea un post con questa salita</span></button>
    </div>
    <div class="actions clbar"><button type="button" class="btn pri" id="gpxBtn">${icon("download")}<span>Scarica GPX</span></button><button type="button" class="btn" id="navBtn">${ICON.nav}<span>Naviga</span></button><button type="button" class="btn" id="giroAdd">${icon("add")}<span>Al giro</span></button></div>
  </div>`;
  wireHead();
  paintGiriSal(c);
  panel.querySelectorAll("[data-side]").forEach((b) => b.addEventListener("click", () => { S.side = +b.dataset.side; const y = panel.scrollTop; mapOut(); renderClimb(); panel.scrollTop = y; panel.querySelector(`[data-side="${S.side}"]`)?.focus({ preventScroll: true }); }));
  $("#gpxBtn").addEventListener("click", () => downloadGpx(c, v));
  $("#postBtn").addEventListener("click", () => postDialog(c, v));
  $("#navBtn").addEventListener("click", () => navPickSide(c, vs, v));
  $("#navTop").addEventListener("click", () => navPickSide(c, vs, v));
  $("#sendBtn").addEventListener("click", () => { const f = climbGpx(c, v); sendToDevice(c.name + (v.side ? " · " + v.side : ""), f.name, f.text); });
  const wr = $("#warnRep"); if (wr) wr.addEventListener("click", () => openReport(c, v.shut ? "strada" : undefined));
  $("#giroAdd").addEventListener("click", async () => {
    if (G.old && await ask({ title: "Hai un giro a metà", text: "È di un altro giorno. Aggiungo la salita a quello o ne comincio uno nuovo?", yes: "Comincia un giro nuovo", no: "Aggiungi a quello" })) dropGiro();
    if (addStop({ lat: c.lat, lon: c.lon, id: String(c.id), name: c.name })) toast(`Nel giro · ${G.stops.length} ${G.stops.length === 1 ? "tappa" : "tappe"}`); });
  if (S.verdict && S.verdict.id === c.id) paintVerdict(S.verdict);
  wireTimes(c, vs); wireGears();
  if (!WC.length) wcReady.then(() => { const vd = $("#verdict"), h = closureHtml(c); if (S.sel === c && vd && h && !panel.querySelector(".wc,.wcline")) { vd.insertAdjacentHTML("beforebegin", h); if (S.verdict && S.verdict.id === c.id) paintVerdict(S.verdict); } });
  fillWater(c, v); fillWeek(c); fillRating(c); fillNews(c); fillShade(c, v);
  setClimbView(S.view || "page");                    // the map in its box or on the whole screen, the profile's cursor, the camera
}
/* the live map in a box, a tap opens it on the whole screen */
function mapBoxHtml(c) {
  return `<section class="sec mapsec"><h3>La strada</h3><div class="mapbox" id="mapBox"><a href="${esc(climbHash(c.id, { map: true }))}" aria-label="Apri la mappa 3D"><span class="btn pri">Apri la mappa 3D</span></a></div></section>`;
}

/* ------------------------------------------------------------------ climb sections (parity with v1) */
const WKG_KEY = "lr_wkg";                     // same key as the classic app: one setting for both
function myWkg() { try { const x = parseFloat(localStorage.getItem(WKG_KEY)); return x > 0.5 && x < 9 ? x : null; } catch { return null; } }
function timesHtml(c, vs) {
  const cols = vs.slice(0, 3), my = myWkg();
  const rows = [2, 3, 4, 5].map((w) => `<tr><td>${w} W/kg</td>${cols.map((v) => `<td>${esc(clock(climbMinutes(v, w)))}</td>`).join("")}</tr>`).join("");
  return `<section class="sec"><h3>Tornanti e tempi di salita</h3>
    <table class="vt"><thead><tr><th></th>${cols.map((v) => `<th>${esc(v.side || "")}</th>`).join("")}</tr></thead><tbody>
      <tr><td>Tornanti</td>${cols.map((v) => `<td>${v.track && v.track.length > 2 ? "≈" + hairpins(v.track) : "–"}</td>`).join("")}</tr>
      ${rows}
      <tr class="me"><td>Tu <input id="wkg" type="number" inputmode="decimal" step="0.1" min="1" max="8" value="${my ?? ""}" placeholder="3,0" aria-label="I tuoi W/kg"></td>${cols.map((v) => `<td data-my>${my ? esc(clock(climbMinutes(v, my))) : "–"}</td>`).join("")}</tr>
    </tbody></table>
    <p class="note small">Stima: VAM da W/kg (formula di Ferrari) e velocità tratto per tratto sul profilo. Vento, peso e stanchezza non contano.</p></section>`;
}
function wireTimes(c, vs) {
  const inp = $("#wkg"); if (!inp) return;
  inp.addEventListener("input", () => {
    const w = parseFloat(String(inp.value).replace(",", "."));
    if (w > 0.5 && w < 9) { try { localStorage.setItem(WKG_KEY, String(w)); } catch { /* private mode */ } }
    panel.querySelectorAll("td[data-my]").forEach((td, i) => { td.textContent = w > 0.5 && w < 9 ? clock(climbMinutes(vs[i], w)) : "–"; });
    paintGearMe(w > 0.5 && w < 9 ? w : null);
  });
}
/* ------------------------------------------------------------------ rapporti consigliati (Rick 14/11/2026)
   The easiest gear each W/kg needs on the side shown (lib/gears.mjs): hardest km and average, each at
   its cadence floor; the smallest development wins. The gear is picked among what the rider can fit (Rick, second
   pass): road or gravel, Shimano or SRAM, double or single chainring and its teeth - remembered on this device.
   First number = the small chainring, second = the biggest cog of the cassette. */
const GEARSET_KEY = "lr_gearset", BIKE_KEY = "lr_bike";   // lr_gearset: the selectors before v107 (kind and ring only), read once to guess the bike
/* the rider's own bike (lib/bike.mjs), or null until it is saved */
function myBike() { try { return cleanBike(JSON.parse(localStorage.getItem(BIKE_KEY) || "null")); } catch { return null; } }
function bikeOr() {
  const b = myBike(); if (b) return b;
  let o = null; try { o = JSON.parse(localStorage.getItem(GEARSET_KEY) || "null"); } catch { /* private mode */ }
  if (!o || o.bike !== "gravel") return firstBike("road");
  const f = firstBike(o.crank === "1x" ? "gravel1x" : "gravel2x");
  return cleanBike(o.crank === "1x" ? { ...f, front: String(o.ring) } : f) || f;
}
async function saveBike(b) {
  try { localStorage.setItem(BIKE_KEY, JSON.stringify(b)); } catch { /* private mode */ }
  if (S.user) saveBikeCloud(S.user, b).catch(() => { /* it stays on this device */ });
}
/* signed in: the bike saved here goes to the account the first time, otherwise the account's one comes here */
async function syncBike(u) {
  if (!u) return;
  try {
    const cloud = cleanBike(await loadBikeCloud(u)), mine = myBike();
    if (!mine && cloud) localStorage.setItem(BIKE_KEY, JSON.stringify(cloud)); else if (mine && !cloud) await saveBikeCloud(u, mine);
  } catch { /* offline: it stays as it is */ }
}
const bikeLine = (b) => `<span>${esc(KINDS[b.kind].label)}</span> <span data-noi18n>${esc(b.front)} · ${esc(b.cas)}</span>`;
let gearSide = null, gearClimb = null;
/* the bike as gears.mjs wants it, for the table by W/kg: cassettes from 10 teeth are SRAM's (GRX 10-45 / 10-51 aside) */
function gearSet() {
  const b = bikeOr(), [lo] = readCassette(b.cas), grx = b.kind === "gravel1x" && /-(45|51)$/.test(b.cas);
  return cleanSet({ bike: b.kind === "road" ? "road" : "gravel", crank: b.kind === "gravel1x" ? "1x" : "2x", brand: lo === 10 && !grx ? "sram" : "shimano", ring: readFront(b.front).pop() });
}
function gearOpts() { return { unpaved: !!(gearClimb && isGravel(gearClimb)) }; }
function gearCell(r) {
  if (!r) return "<td>–</td><td>–</td>";
  const g = r.gear;
  const lab = g.none ? `<span>più agile di</span> ${g.easiest.f}×${g.easiest.r}`
    : g.any ? `<span>qualsiasi</span> <small class="mu">(<span>anche</span> ${g.f}×${g.r})</small>`
    : `<b>${g.f}×${g.r}</b> <small class="mu">${num(g.dev, 2)} m</small>`;
  return `<td>${num(r.dev, 2)} m</td><td>${lab}</td>`;
}
function gearsHtml(c, v) {
  gearSide = null; gearClimb = c;
  if (!v || implausible(v)) return "";
  const ck = gearChecks(v); if (!ck.length) return "";
  gearSide = v;
  const set = gearSet(), key = setupKey(set), st = SETUPS[key], pt = parts(set), opt = gearOpts();
  const my = myWkg(), by = Object.fromEntries(ck.map((x) => [x.k, x]));
  const rows = GEAR_WKG.map((w) => `<tr><td>${num(w, w % 1 ? 1 : 0)} W/kg</td>${gearCell(gearsFor(v, w, set, opt))}</tr>`).join("");
  const why = [by.hard ? `<span>km più duro</span> ${num(by.hard.g)}% <span>a</span> ${CADENCE.hard} rpm` : "",
    by.avg ? `<span>media</span> ${num(by.avg.g)}% <span>a</span> ${CADENCE.avg} rpm` : ""].filter(Boolean).join(" · ");
  return `<section class="sec" id="gears"><h3>Rapporti</h3>${myGearsHtml(c, v)}
    <details class="gtab"><summary>Che rapporto serve, da 2 a 5 W/kg</summary>
    <table class="vt gr"><thead><tr><th>W/kg</th><th>Sviluppo minimo</th><th>Rapporto</th></tr></thead><tbody>${rows}
      <tr class="me" id="gearMe"><td>Tu</td>${my ? gearCell(gearsFor(v, my, set, opt)) : "<td>–</td><td>–</td>"}</tr></tbody></table>
    <p class="note small"><span>Versante</span> <span data-noi18n>${esc(v.side || "")}</span>: ${why}.</p>
    <p class="note small"><span>Il primo numero è la corona piccola, il secondo il pignone più grande della cassetta.</span> <span>Corone</span> ${pt.rings.join(", ")} · <span>pignoni</span> ${pt.cogs.join(", ")}.</p>
    <p class="note small"><span>Sviluppo = metri percorsi a ogni giro di pedali.</span> <span>Ruota</span> ${key === "road" ? "700×28" : "700×40"}, <span>bici di</span> ${num(st.bikeKg, st.bikeKg % 1 ? 1 : 0)} kg, <span>corridore di</span> 70 kg${opt.unpaved ? ", <span>fondo sterrato</span>" : ""}. <span>È il rapporto più duro che basta: uno più agile non guasta, e sulle rampe brevi ci si può alzare sui pedali.</span></p></details></section>`;
}
/* "Con la tua bici" (Rick 29/12/2026, sheets B + C): the profile coloured by cadence in the easiest gear, and the ladder
   of gears under it. A tap on a gear tries it here; the bike changes only from "Cambia bici" */
let tryGear = null;
function myGears() {
  const b = bikeOr(), w = myWkg() || 3, list = gearLadder(b), own = list.find((x) => x.own), g = list.find((x) => tryGear && x.f === tryGear.f && x.r === tryGear.r) || own;
  const view = (x) => climbInGear(gearSide, w, x.dev, { kind: x.kind || b.kind, unpaved: gearOpts().unpaved });
  return { b, w, list, g, x: view(g), own, view };
}
function myGearsHtml() {
  return `<div class="myg" id="myg">${myGearsBody()}</div>
    <label class="gw"><span>I tuoi watt per chilo</span> <b id="gwV" data-noi18n>${num(myWkg() || 3)}</b><input type="range" id="gwR" min="1.5" max="6" step="0.1" value="${myWkg() || 3}"></label>
    ${myWkg() ? "" : `<p class="note small">3 W/kg è un esempio: sposta il cursore sui tuoi.</p>`}`;
}
function myGearsBody() {
  const { b, w, list, g, x, view } = myGears(); if (!x) return "";
  const W = DESKTOP() ? 680 : 350, H = DESKTOP() ? 230 : 190, top = 46, n = x.kms.length, L = x.kms[n - 1].b;
  const h = [0]; x.kms.forEach((k) => h.push(h[h.length - 1] + k.g * (k.b - k.a)));
  const lo = Math.min(...h), sp = Math.max(...h) - lo || 1, X = (km) => +(km / L * W).toFixed(1), Y = (i) => +(H - 14 - (h[i] - lo) / sp * (H - 14 - top)).toFixed(1);
  const mid = Math.min(L, x.hard.from + x.hard.len / 2), k = Math.max(0, x.kms.findIndex((q) => mid <= q.b)), q = x.kms[k];
  const mx = X(mid), my = Y(k) + (Y(k + 1) - Y(k)) * (mid - q.a) / (q.b - q.a), tx = Math.max(20, Math.min(W - 20, mx)), t = gearWords(x, g, w), max = list[0].dev;
  return `<div class="gh"><span>${bikeLine(b)}</span><button type="button" class="linkbtn" id="bikeBtn">${myBike() ? "Cambia bici" : "Metti la tua bici"}</button></div>
    <h4 class="gt ${x.band}">${esc(t.title)}</h4>${t.lines.map((l) => `<p>${esc(l)}</p>`).join("")}
    <svg class="gsvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Pedalate al minuto, chilometro per chilometro"><title>Pedalate al minuto, chilometro per chilometro</title>
      ${x.kms.map((s, i) => `<path class="${band(s.rpm)}" d="M${X(s.a)} ${H}L${X(s.a)} ${Y(i)}L${X(s.b)} ${Y(i + 1)}L${X(s.b)} ${H}Z"/>`).join("")}
      <path class="ln" d="M${h.map((_, i) => `${i < n ? X(x.kms[i].a) : W} ${Y(i)}`).join("L")}"/><path class="mk" d="M${mx - 6} ${(my - 15).toFixed(1)}h12l-6 9z"/><text x="${tx}" y="${(my - 20).toFixed(1)}" text-anchor="middle">${x.hard.rpm}</text></svg>
    <div class="gk"><span class="ok">60 o più, giri bene</span><span class="mid">da 48 a 59, dura</span><span class="low">sotto 48, molto dura</span></div>
    <p class="gl">Metri a ogni pedalata. Tocca un rapporto per provarlo su questa salita.</p>
    <div class="glad">${list.map((r) => { const y = view(r); return `<button type="button" data-g="${r.f}x${r.r}" aria-pressed="${r === g}"><span class="gn"><b data-noi18n>${r.f}×${r.r}</b><small>${esc(r.label)}</small></span><span class="gb"><i class="${y.band}" style="width:${(r.dev / max * 100).toFixed(1)}%" data-noi18n>${num(r.dev, 2)} m</i></span><span class="gr" data-noi18n>${y.hard.rpm}</span></button>`; }).join("")}</div>`;
}
/* the short answer on the closed row of the page */
function gearChip() { const m = gearSide && myBike() ? myGears() : null; const x = m && m.view(m.own); return x ? `<em class="gchip ${x.band}"><b data-noi18n>${x.hard.rpm}</b> <span>al minuto</span></em>` : ""; }
/* the bike: kind, chainrings, cassette, and at once how far it goes for each turn of the pedals */
function bikeDialog(onDone) {
  let b = bikeOr();
  const typed = { front: !KINDS[b.kind].fronts.includes(b.front), cas: !KINDS[b.kind].cas.includes(b.cas) };
  const row = (key, label, opts) => `<div class="bg" role="group" aria-label="${label}"><span class="k">${label}</span><div class="bo">${opts.map(([v, l]) => `<button type="button" data-b="${key}:${v}" aria-pressed="${v === "altro" ? typed[key] : !typed[key] && b[key] === v}">${l}</button>`).join("")}</div>
      ${typed[key] ? `<label class="bt">${key === "front" ? "Denti delle corone" : "Primo e ultimo pignone"}<input data-t="${key}" value="${esc(b[key])}" maxlength="7" autocomplete="off" placeholder="${key === "front" ? (b.kind === "gravel1x" ? "42" : "48/32") : "11-29"}"></label>` : ""}</div>`;
  const live = () => {
    const c = cleanBike(b), out = $("#bLive"), ok = $("#bSave"); ok.disabled = !c;
    if (!c) { out.innerHTML = `<p class="note">${b.kind === "gravel1x" ? "Scrivi la corona così: 42. La cassetta così: 11-29." : "Scrivi le corone così: 48/32. La cassetta così: 11-29."}</p>`; return; }
    const g = gearRange(c), l = ringLadder(c), max = l[l.length - 1].dev;
    out.innerHTML = `<div class="bbig"><b data-noi18n>${num(g.low.dev, 2)} m</b><span>a ogni pedalata col rapporto più agile, <span data-noi18n>${g.low.f}×${g.low.r}</span></span></div>
      <details><summary>Tutti i pignoni</summary><ul class="blad">${l.map((r) => `<li data-noi18n><span>${r.f}×${r.r}</span><i style="width:${(r.dev / max * 100).toFixed(1)}%"></i><small>${num(r.dev, 2)} m</small></li>`).join("")}</ul></details>`;
  };
  const draw = () => {
    openDialog(`<div class="dform bike"><div class="dh"><h2>La tua bici</h2><button type="button" class="ib" data-close aria-label="Chiudi">${ICON.close}</button></div>
      ${row("kind", "Tipo", Object.entries(KINDS).map(([k, v]) => [k, v.label]))}
      ${row("front", b.kind === "gravel1x" ? "Corona" : "Corone", [...KINDS[b.kind].fronts.map((x) => [x, x]), ["altro", "Altro"]])}
      ${row("cas", "Cassetta", [...KINDS[b.kind].cas.map((x) => [x, x]), ["altro", "Altro"]])}
      <div id="bLive" aria-live="polite"></div>
      <button type="button" class="btn pri" id="bSave">Salva la bici</button></div>`);
    dlg.querySelectorAll("[data-b]").forEach((el) => el.addEventListener("click", () => {
      const [k, v] = el.dataset.b.split(":");
      if (k === "kind") { if (v !== b.kind) { b = firstBike(v); typed.front = typed.cas = false; } }
      else { typed[k] = v === "altro"; if (v !== "altro") b = { ...b, [k]: v }; }
      const y = dlg.scrollTop; draw(); dlg.scrollTop = y;
      const f = v === "altro" ? dlg.querySelector(`[data-t="${k}"]`) : dlg.querySelector(`[data-b="${k}:${v}"]`); if (f) { f.focus(); if (f.select) f.select(); }
    }));
    dlg.querySelectorAll("[data-t]").forEach((el) => el.addEventListener("input", () => { b = { ...b, [el.dataset.t]: el.value.trim() }; live(); }));
    $("#bSave").addEventListener("click", async () => { const c = cleanBike(b); if (!c) return; await saveBike(c); tryGear = null; closeDialog(); toast("Bici salvata"); if (onDone) onDone(); });
    live();
  };
  draw();
}
function wireGears() {
  const box = $("#myg"); if (!box) return;
  const wire = () => {
    $("#bikeBtn").addEventListener("click", () => bikeDialog(() => { const n = $("#gears"); if (!n || !gearSide) return; n.outerHTML = gearsHtml(gearClimb, gearSide); wireGears(); }));
    box.querySelectorAll("[data-g]").forEach((b) => b.addEventListener("click", () => { const [f, r] = b.dataset.g.split("x").map(Number); tryGear = { f, r }; paint(); box.querySelector(`[data-g="${b.dataset.g}"]`)?.focus({ preventScroll: true }); }));
  };
  const chip = () => { const s = $("#aGears > summary"), e = s && s.querySelector(".gchip"); if (e) e.remove(); if (s) s.insertAdjacentHTML("beforeend", gearChip()); };
  const paint = () => { box.innerHTML = myGearsBody(); wire(); chip(); };
  wire(); chip();
  $("#gwR").addEventListener("input", (e) => {
    const w = +e.target.value; try { localStorage.setItem(WKG_KEY, String(w)); } catch { /* private mode */ }
    $("#gwV").textContent = num(w); paint();
    const t = $("#wkg"); if (t) { t.value = String(w); t.dispatchEvent(new Event("input")); } else paintGearMe(w);
  });
}
function paintGearMe(w) {
  const row = $("#gearMe"); if (!row || !gearSide) return;
  row.innerHTML = `<td>Tu</td>${w ? gearCell(gearsFor(gearSide, w, gearSet(), gearOpts())) : "<td>–</td><td>–</td>"}`;
}
function compareHtml(c, vs) {
  const cols = vs.slice(0, 3), row = (l, f) => `<tr><td>${l}</td>${cols.map((v) => `<td>${f(v)}</td>`).join("")}</tr>`;
  return `<section class="sec"><h3>Versanti a confronto</h3><table class="vt"><thead><tr><th></th>${cols.map((v) => `<th>${esc(v.side || "")}</th>`).join("")}</tr></thead><tbody>
    ${row("Distanza", (v) => num(v.distance_km) + " km")}
    ${row("Dislivello", (v) => esc(Math.round((v.endElevation ?? 0) - (v.startElevation ?? 0))) + " m")}
    ${row("Media", (v) => num(v.avgGradient) + "%")}
    ${row("Km più duro", (v) => (hardKm(v) != null ? num(hardKm(v)) + "%" : "–"))}
    ${row("Esposizione", (v) => esc(v.exposure || "–"))}
  </tbody></table></section>`;
}
function trafficFacts(v, c) {
  const t = traffic(v, c);
  if (!t) return "";
  return `<div><span>Traffico feriale / weekend</span><b>${esc(t.fer)} / ${esc(t.wkd)} su 10</b></div><div><span>Camion</span><b>${esc(TRUCKS[t.trucks] || TRUCKS.rari)}</b></div>`;
}
/* "Strade chiuse ed eventi": the climb's own upcoming events (road_events.json + the classic BIKE_EVENTS) */
function evDate(e) {
  const f = (d) => new Date(d + "T12:00:00").toLocaleDateString(LOC, { weekday: "short", day: "numeric", month: "long" });
  return e.end && e.end !== e.date ? f(e.date) + " – " + f(e.end) : f(e.date);
}
function evItem(e, link) {
  const t = EVENT_TYPES[e.type];
  return `<li><b>${esc(evDate(e))}</b> <span class="pill ${t.tone}">${esc(t.label)}</span> ${link && e.climbs[0] ? `<a href="${esc(climbHash(e.climbs[0]))}">${esc(e.name)}</a>` : esc(e.name)}${e.hours ? ` · ${esc(e.hours)}` : ""}${e.note ? `<br><small class="mu">${esc(e.note)}</small>` : ""}${e.url ? ` · <a href="${esc(e.url)}" target="_blank" rel="noopener">fonte</a>` : ""}</li>`;
}
/* the climb was the Cima Coppi, the highest point of the Giro d'Italia (lib/coppi.mjs) */
function coppiHtml(c) {
  const p = coppiFor(c.lat, c.lon); if (!p) return "";
  return `<p class="sub coppi"><b>Cima Coppi</b> <span data-noi18n>${p.next ? `${p.next} ${esc(tr("(in programma)"))}, ` : ""}${[...p.years].reverse().join(", ")}</span></p>`;
}
/* a side whose road is closed (shut in data/far_climbs.json): it stays on the page, with what we know and who to ask */
function shutHtml(v) {
  const x = v && v.shut; if (!x) return "";
  const day = (d, o) => new Date(d + "T12:00:00").toLocaleDateString(LANG, o);
  return `<div class="warnbox shutbox"><b>Strada chiusa su questo versante</b>
    <p><span>Per OpenStreetMap la strada è chiusa.</span>${x.why ? ` <span>Motivo: ${esc(x.why)}.</span>` : ""}${x.reopens ? ` <span>Prima riapertura prevista:</span> <span data-noi18n>${esc(day(x.reopens + "-01", { month: "long", year: "numeric" }))}.</span>` : ""}</p>
    <p class="small"><span>Verifica prima di partire, o chiedi a chi è del posto.</span>${x.source ? ` <a href="${esc(x.source)}" target="_blank" rel="noopener">fonte</a>` : ""} · <span class="mu">verificato il</span> <span class="mu" data-noi18n>${esc(x.checked.split("-").reverse().join("/"))}</span></p>
    <button type="button" class="btn" id="warnRep">Segnala com'è davvero</button></div>`;
}
/* a side whose last part is not paved ("rough" in data/far_climbs.json: Piani di Bobbio, Rick 01/01/2027) */
function roughHtml(v) {
  const x = v && v.rough; if (!x) return "";
  return `<div class="warnbox"><b>Tratto finale sterrato</b>
    <p><span>Ultimi km senza asfalto:</span> <span data-noi18n>${esc(num(v.distance_km - x.from))}</span>${x.source ? ` (<a href="${esc(x.source)}" target="_blank" rel="noopener">fonte</a>)` : ""}. ${x.plan ? `<span>${esc(x.plan)}</span>` : ""}</p>
    <p class="small"><span>Per ora meglio la gravel o gomme larghe.</span> · <span class="mu">verificato il</span> <span class="mu" data-noi18n>${esc(x.checked.split("-").reverse().join("/"))}</span></p></div>`;
}
/* winter closure of the pass (data/winter_closures.json): a red box when closed now or almost surely closed,
   a yellow one in the closing/reopening window, a quiet line in summer */
function closureHtml(c) {
  const p = closureFor(WC, c.lat, c.lon), x = p && closureInfo(p, isoDay(new Date()), LANG);
  if (!x) return "";
  const src = x.source ? ` · <a href="${esc(x.source)}" target="_blank" rel="noopener">fonte</a>` : "";
  if (!x.state) return `<p class="note small wcline"><b>Chiusura invernale</b> <span data-noi18n>${esc(x.when)}</span>${src}</p>`;
  return `<div class="warnbox wc ${x.tone}" id="wcBox"><b>${esc(x.label)}</b>${x.when ? `<p data-noi18n>${esc(x.when)}</p>` : ""}${x.note && LANG === "it" ? `<p class="small mu">${esc(x.note)}</p>` : ""}<p class="small"><span>Le date cambiano con la neve: verifica prima di partire</span>${src}${x.checked ? ` · <span class="mu">verificato il</span> <span class="mu" data-noi18n>${esc(x.checked.split("-").reverse().join("/"))}</span>` : ""}</p></div>`;
}
function eventsHtml(c) {
  const ev = forClimb(EV, [c.id, ...((c.twins || []).map((t) => t.id))], isoDay(new Date())).slice(0, 4);
  if (!ev.length) return "";
  return `<section class="sec evs"><h3>Strade chiuse ed eventi</h3><ul class="tips">${ev.map((e) => evItem(e, false)).join("")}</ul></section>`;
}
/* known Strava segments per curated pass (same table as the classic app, js/state.js). Strava
   closed its public segment explorer page, so the old "Cerca segmenti" link is gone: segment search
   comes back with the Strava connection. */
const STRAVA_SEGMENTS = { stelvio: { "Prato allo Stelvio": 614103, "Bormio": 614115 }, gavia: { "Ponte di Legno": 1084024 }, mortirolo: { "Mazzo di Valtellina": 617404 }, zoncolan: { "Ovaro": 1253584 } };
/* "Giri con questa salita" (Rick 13/12/2026): the recommended giri that ride over this climb's top. Hidden when
   there are none; this season's first, three at a time. */
let GIRI_SAL = null;
async function paintGiriSal(c, all = false) {
  const box = $("#giriSal"); if (!box) return;
  try {
    if (!GIRI_SAL) GIRI_SAL = await loadGiriSalite();
    if (!GIRI) GIRI = await loadGiri();
  } catch { return; }
  if (!$("#giriSal") || S.sel !== c) return;
  const sea = seasonOf(new Date()), list = giriForClimb(GIRI_SAL[String(c.id)], GIRI, sea);
  if (!list.length) { box.hidden = true; return; }
  const show = all ? list : list.slice(0, 3);
  box.hidden = false;
  box.innerHTML = `<h3>Giri con questa salita</h3>
    <ul class="glist">${show.map((g) => { const k = g.calcolo, now = !!k.stagioni[sea];
      return `<li><a href="${esc(giroHash(g))}"><span class="gn"><b data-noi18n>${esc(g.nome)}</b><small><span data-noi18n>${esc(num(k.km, 0))} km · +${esc(num(k.disl, 0))} m</span> · <span>${esc(k.livello || "")}</span>${now ? "" : ` · <span>fuori stagione</span>`}</small></span><span class="go" aria-hidden="true">›</span></a></li>`; }).join("")}</ul>
    ${!all && list.length > 3 ? `<button type="button" class="linkbtn" id="giriSalAll">Mostra tutti i ${list.length} giri</button>` : ""}
    <p class="note small">Si aprono nel Giro, con road book, acqua e meteo.</p>`;
  const more = $("#giriSalAll"); if (more) more.addEventListener("click", () => paintGiriSal(c, true));
}

function stravaHtml(c) {
  const seg = STRAVA_SEGMENTS[c.id];
  if (!seg) return "";
  return `<section class="sec"><h3>Segmenti Strava</h3><div class="links">${Object.entries(seg).map(([side, id]) => `<a class="chip" href="https://www.strava.com/segments/${esc(id)}" target="_blank" rel="noopener">${esc(side)} ↗</a>`).join("")}</div></section>`;
}
async function fillWater(c, v) {
  const el = $("#water"); if (!el) return;
  let r;
  try { r = await poisNear(v.track || []); } catch { r = null; }
  if (S.sel !== c || !$("#water")) return;
  if (!r || (!r.covered && !r.points.length)) { el.innerHTML = `<h3>Acqua e ristori sulla salita</h3><p class="note">Dati non ancora disponibili in questa zona.</p>`; return; }
  const water = alongTrack(v, r.points.filter((p) => p.kind === "water"), 100);
  const foodAll = alongTrack(v, r.points.filter((p) => p.kind === "food"), 150);
  const town = Math.min(2, 0.15 * (+v.distance_km || 0));   // the start town has bars anyway: counted apart
  const atStart = foodAll.filter((x) => x.km < town).length, food = foodAll.filter((x) => x.km >= town);
  const li = (x) => `<li><b>km ${num(x.km)}</b> · ${esc(x.p.name || x.p.label)}${x.p.name ? ` <span class="mu">${esc(x.p.label)}</span>` : ""} <span class="mu">· ${esc(x.m)} m dalla strada</span></li>`;
  el.innerHTML = `<h3>Acqua e ristori sulla salita</h3>
    <p class="note">${water.length ? `<b>${water.length}</b> ${water.length === 1 ? "punto" : "punti"} acqua entro 100 m` : "Nessun punto acqua mappato entro 100 m: parti con le borracce piene."}${food.length ? ` · <b>${food.length}</b> ${food.length === 1 ? "bar o ristoro" : "bar o ristori"} lungo la salita` : " · nessun bar lungo la salita"}${atStart ? ` (più ${atStart} in partenza)` : ""}</p>
    ${water.length ? `<ul class="tips water">${water.slice(0, 12).map(li).join("")}</ul>` : ""}
    ${food.length ? `<ul class="tips food">${food.slice(0, 8).map(li).join("")}</ul>` : ""}`;
}
/* Sole e ombra (lib/shade.mjs): shown only where the pipeline has computed it - no "n/d" box */
/* month names come in the page language (i18n.mjs monthsFor): the i18n layer only translates whole labels,
   so the month inside "di ombra a nov", the bar titles and the initials are written in the right language here */
const MONTHS = monthsFor(LANG);
async function fillShade(c, v) {
  const m = await loadShade(), el = $("#shade");
  if (!el || S.sel !== c) return;
  const rows = shadeFor(m, c, v.side);
  if (!rows) return;
  const mi = new Date().getMonth(), cur = rows[mi], cz = shadeCauses(cur);
  el.hidden = false;
  el.innerHTML = `<h3>Sole e ombra</h3>
    <div class="shx"><div class="shn" style="color:${shadeTone(cur.shade)}"><b>${esc(cur.shade)}%</b><span>di ombra a ${esc(LANG === "en" ? MONTHS[mi] : MONTHS[mi].toLowerCase())}</span></div>
      <div class="shw"><b>${esc(shadeWord(cur.shade))}</b><span class="mu">${cz.length ? cz.map((x) => `${x.k} ${x.pct}%`).join(" · ") : "sole diretto " + num(cur.sun, 1) + " h"}</span></div></div>
    <div class="shy" role="img" aria-label="Ombra mese per mese">${rows.map((r, i) => `<i class="${i === mi ? "on" : ""}" style="height:${Math.max(4, Math.round(4 + r.shade * 0.4))}px;background:${shadeTone(r.shade)}" title="${MONTHS[i]}: ${r.shade}%"></i>`).join("")}</div>
    <div class="shm" data-noi18n>${MONTHS.map((x, i) => `<span class="${i === mi ? "on" : ""}">${x[0]}</span>`).join("")}</div>
    <p class="note small mu">Ombra media sul tracciato nelle ore di luce: rilievi intorno, bosco (con le foglie della stagione) ed esposizione del versante.</p>`;
}
async function fillWeek(c) {
  const el = $("#week"); if (!el) return;
  let rows;
  try { rows = await fetchDaily({ lat: c.lat, lon: c.lon, ele: c.elevation }); } catch { rows = null; }
  if (S.sel !== c || !$("#week")) return;
  if (!rows || !rows.length) { el.innerHTML = `<h3>Meteo 7 giorni in cima</h3><p class="note">Meteo non disponibile ora.</p>`; return; }
  el.innerHTML = `<h3>Meteo 7 giorni in cima</h3><div class="week">${rows.map((d) => `<div class="day ${d.pp >= 50 ? "wet" : ""}"><span class="dn">${esc(new Date(d.date + "T12:00:00").toLocaleDateString(LOC, { weekday: "short", day: "numeric" }))}</span><span class="wl">${esc(d.label)}</span><b>${num(d.tmax, 0)}°</b><span class="mu">${num(d.tmin, 0)}°</span><span class="pp">${esc(d.pp ?? "–")}%</span><span class="mu">${num(d.wind, 0)} km/h</span></div>`).join("")}</div>${meteoCredit()}`;
}
const AXES = [["e", "Emozione"], ["p", "Paesaggio"], ["t", "Traffico"], ["a", "Asfalto"]];
async function fillRating(c) {
  const el = $("#rating"); if (!el) return;
  await new Promise((r) => (document.readyState === "complete" ? r() : addEventListener("load", r, { once: true })));
  let s = null, u = null, mine = null, comments = [];
  try { [s, u] = await Promise.all([loadRatings(c.id), currentUser()]); } catch { s = null; }
  if (u) { try { mine = await myVote(c.id, u); } catch { mine = null; } }
  try { comments = await recentComments(c.id, 5); } catch { comments = []; }
  if (S.sel !== c || !$("#rating")) return;
  if (!s) { el.innerHTML = `<h3>Valutazioni della community</h3><p class="note">Non disponibili ora.</p>`; return; }
  const canVote = u && (u.emailVerified || (u.providerData || []).some((x) => x.providerId === "google.com"));
  const sel = (k, l) => `<div class="vote"><span>${l}</span><div role="radiogroup" aria-label="${l}">${[1, 2, 3, 4, 5].map((n) => `<button type="button" role="radio" data-ax="${k}" data-n="${n}" aria-checked="${mine && mine[k] === n}">${n}</button>`).join("")}</div></div>`;
  el.innerHTML = `<h3>Valutazioni della community</h3>
    ${s.n ? `<p class="note"><b class="big">${num(s.overall)}</b> /5 · ${esc(s.n)} ${s.n === 1 ? "voto" : "voti"}</p><div class="axes">${s.axes.map(([l, x]) => `<div><span>${esc(l)}</span><i><u style="width:${(x / 5 * 100).toFixed(0)}%"></u></i><b>${num(x)}</b></div>`).join("")}</div>` : `<p class="note">Ancora nessun voto: il primo è tuo.</p>`}
    ${comments.length ? `<ul class="comments" data-noi18n>${comments.map((v) => `<li><b>${esc(v.by || "Ciclista")}</b> <span class="mu">· ${esc(new Date(v.ts).toLocaleDateString(LOC))}</span><br>${esc(String(v.txt).slice(0, REV_MAX))}</li>`).join("")}</ul>` : ""}
    ${canVote ? `<form class="voteform" id="voteForm"><div class="k">${mine ? "Il tuo voto (puoi cambiarlo)" : "Il tuo voto"}</div>${AXES.map(([k, l]) => sel(k, l)).join("")}
        <label class="sr" for="vtxt">Commento</label><textarea id="vtxt" maxlength="${REV_MAX}" rows="2" placeholder="Com'è andata, in due righe (facoltativo)">${esc(mine && mine.txt || "")}</textarea>
        <button type="submit" class="btn pri">Invia voto</button><p class="note small" id="vmsg"></p></form>`
      : `<button type="button" class="btn" id="voteLogin">${u ? "Conferma la tua email per votare" : "Accedi per votare"}</button>`}
    <button type="button" class="linkbtn" id="reportBtn">Segnala un errore su questa salita</button>`;
  const vals = mine ? { e: mine.e, p: mine.p, t: mine.t, a: mine.a } : {};
  el.querySelectorAll("[data-ax]").forEach((b) => b.addEventListener("click", () => {
    vals[b.dataset.ax] = +b.dataset.n;
    el.querySelectorAll(`[data-ax="${b.dataset.ax}"]`).forEach((x) => x.setAttribute("aria-checked", String(x === b)));
  }));
  const vf = $("#voteForm");
  if (vf) vf.addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = $("#vmsg");
    if (AXES.some(([k]) => !(vals[k] >= 1))) { msg.textContent = "Dai un voto da 1 a 5 a tutte e quattro le voci."; return; }
    try { await submitVote(c.id, c.name, { ...vals, txt: $("#vtxt").value }, u); msg.textContent = "Grazie, voto salvato."; fillRating(c); }
    catch (err) { msg.textContent = "Voto non salvato: " + (err && err.message ? err.message : err); }
  });
  const vl = $("#voteLogin"); if (vl) vl.addEventListener("click", () => openAccount(() => fillRating(c)));
  const rb = $("#reportBtn"); if (rb) rb.addEventListener("click", () => openReport(c));   // gone if the user already left this climb
}

/* ------------------------------------------------------------------ dialogs: account, report */
const dlg = $("#dlg");
function openDialog(html) { dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); return dlg; }
function closeDialog() { if (dlg.open) dlg.close(); }
dlg.addEventListener("click", (e) => { if (e.target === dlg || e.target.closest("[data-close]")) closeDialog(); });
/* a question in our own window instead of the browser's confirm() (Rick 29/12/2026): true only on the "yes" button;
   Esc, a tap outside and "no" all keep things as they are. The focus starts on the safe answer. */
function ask({ title, text, note = "", yes, no }) {
  openDialog(`<div class="dform ask"><h2 id="askT">${esc(title)}</h2><p>${esc(text)}</p>${note ? `<p class="mu">${esc(note)}</p>` : ""}
    <button type="button" class="btn pri" data-close autofocus>${esc(no)}</button><button type="button" class="btn danger" id="askYes">${esc(yes)}</button></div>`);
  dlg.setAttribute("aria-labelledby", "askT");
  dlg.querySelector("[autofocus]").focus();
  return new Promise((res) => {
    let ok = false;
    $("#askYes").addEventListener("click", () => { ok = true; closeDialog(); });
    dlg.addEventListener("close", () => { dlg.removeAttribute("aria-labelledby"); res(ok); }, { once: true });
  });
}

function openAccount(onDone, mode = "in") {
  const title = mode === "up" ? "Crea un account" : mode === "reset" ? "Password dimenticata" : "Accedi";
  openDialog(`<form class="dform" id="acct">
    <div class="dh"><h2>${title}</h2><button type="button" class="ib" data-close aria-label="Chiudi">${ICON.close}</button></div>
    ${mode === "in" ? `<button type="button" class="btn pri" id="gIn" style="width:100%">Accedi con Google</button><p class="or">oppure con la tua email</p>` : ""}
    ${mode === "up" ? `<label>Nome (si vede accanto ai tuoi voti)<input id="aName" autocomplete="nickname" maxlength="40"></label>` : ""}
    <label>Email<input id="aEmail" type="email" autocomplete="email" required></label>
    ${mode !== "reset" ? `<label>Password<input id="aPw" type="password" autocomplete="${mode === "up" ? "new-password" : "current-password"}" minlength="6" required></label>` : ""}
    <button type="submit" class="btn ${mode === "in" ? "" : "pri"}" style="width:100%">${mode === "up" ? "Crea account" : mode === "reset" ? "Mandami il link" : "Accedi con email"}</button>
    <p class="note small" id="aMsg" role="status"></p>
    <p class="note small">Con l'account salviamo solo ciò che serve alle funzioni che usi: <a href="privacy.html" target="_blank" rel="noopener">informativa privacy</a>.</p>
    <p class="note small">${mode === "in" ? `<button type="button" class="linkbtn" data-mode="up">Crea un account</button> · <button type="button" class="linkbtn" data-mode="reset">Password dimenticata?</button>` : `<button type="button" class="linkbtn" data-mode="in">Torna all'accesso</button>`}</p>
  </form>`);
  const msg = $("#aMsg");
  dlg.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => openAccount(onDone, b.dataset.mode)));
  const g = $("#gIn"); if (g) g.addEventListener("click", async () => { try { await signIn(); closeDialog(); onDone && onDone(); } catch (e) { msg.textContent = authError(e); } });
  $("#acct").addEventListener("submit", async (e) => {
    e.preventDefault();
    const em = $("#aEmail").value.trim(), pw = $("#aPw") ? $("#aPw").value : "";
    try {
      if (mode === "reset") { await resetPassword(em); msg.textContent = "Ti abbiamo mandato un link per scegliere una nuova password."; return; }
      if (mode === "up") { await signUpEmail(em, pw, $("#aName").value.trim()); msg.textContent = "Account creato: conferma la mail dal link che ti abbiamo mandato, poi potrai votare."; onDone && onDone(); return; }
      await signInEmail(em, pw); closeDialog(); onDone && onDone();
    } catch (err) { msg.textContent = authError(err); }
  });
}

const REPORT_KINDS = [["tracciato", "Il tracciato è sbagliato"], ["versante", "Manca un versante"], ["strada", "Strada chiusa o rovinata"], ["dati", "Numeri sbagliati (km, quota, pendenza)"], ["altro", "Altro"]];
async function openReport(c, pick = "tracciato") {
  const u = await currentUser();
  if (!u) { openAccount(() => openReport(c, pick)); return; }
  openDialog(`<form class="dform" id="rep">
    <div class="dh"><h2>Segnala un errore</h2><button type="button" class="ib" data-close aria-label="Chiudi">${ICON.close}</button></div>
    <p class="note">${esc(c.name)}${S.sel === c && (c.versanti || [])[S.side] ? " · " + esc(c.versanti[S.side].side || "") : ""}</p>
    <fieldset><legend class="k">Cosa non va</legend>${REPORT_KINDS.map(([k, l]) => `<label class="radio"><input type="radio" name="kind" value="${k}" ${k === pick ? "checked" : ""}> ${l}</label>`).join("")}</fieldset>
    <label>Dettagli<textarea id="rTxt" rows="4" maxlength="1000" required placeholder="Es.: da Mazzo la salita parte dal paese e sale diretta, qui passa da Grosio."></textarea></label>
    <button type="submit" class="btn pri" style="width:100%">Invia segnalazione</button><p class="note small" id="rMsg" role="status"></p>
  </form>`);
  $("#rep").addEventListener("submit", async (e) => {
    e.preventDefault();
    const kind = (dlg.querySelector('input[name="kind"]:checked') || {}).value;
    const side = (c.versanti || [])[S.side];
    try { await sendReport(c.id, c.name + (side ? " · " + (side.side || "") : ""), kind, $("#rTxt").value, u); $("#rMsg").textContent = "Grazie: segnalazione inviata, la controlliamo."; setTimeout(closeDialog, 1600); }
    catch (err) { $("#rMsg").textContent = /permission/i.test(String(err && err.code || err && err.message)) ? "Invio non ancora attivo (manca una regola sul server). Riprova tra poco." : "Non inviata: " + (err && err.message ? err.message : err); }
  });
}

let NEWS = null;
async function fillNews(c) {
  if (!NEWS) NEWS = fetch(new URL("../data/pass_news.json", import.meta.url), { cache: "no-cache" }).then((r) => r.json()).catch(() => ({}));
  const all = await NEWS, items = all[c.id] || all[c.name] || [];
  const el = $("#news"); if (!el || S.sel !== c || !Array.isArray(items) || !items.length) return;
  el.hidden = false;
  el.innerHTML = `<h3>News e stato della strada</h3><ul class="tips">${items.slice(0, 5).map((n) => `<li><b>${esc(n.date || "")}</b> · ${n.url ? `<a href="${esc(n.url)}" target="_blank" rel="noopener">${esc(n.title)}</a>` : esc(n.title)}${n.source ? ` <span class="mu">${esc(n.source)}</span>` : ""}</li>`).join("")}</ul>`;
}

/* every side of the climb on the map, coloured by gradient; the selected one bright, the others
   dimmed (the classic app showed all sides too: drawing only one looked like missing sides) */
function flyToClimb(c, v) {
  clearPad();
  const src = map.getSource("sel");
  if (!v || !src) { map.flyTo({ center: [c.lon, c.lat], zoom: 12 }); return; }
  const all = (c.versanti || []).filter((x) => x.track && x.track.length > 1);
  SEL = { type: "FeatureCollection", features: all.filter((x) => x !== v).map((x) => ({ type: "Feature", properties: { c: "#A9B4C0", sel: 0 }, geometry: { type: "LineString", coordinates: x.track.map((q) => [q[1], q[0]]) } })) };
  src.setData(SEL);
  setChosenLine(v);
  const t = v.track || [];
  if (t.length > 1) {
    const boxed = mapEl.classList.contains("boxed"), card = $("#mapCard");
    const pts = boxed || (card && card.classList.contains("small")) ? t : all.flatMap((x) => x.track), lons = pts.map((x) => x[1]), lats = pts.map((x) => x[0]);
    const pad = boxed ? { top: 26, bottom: 66, left: 20, right: 20 } : DESKTOP() ? { top: 90, bottom: 60, left: 520, right: 110 }
      : { top: 90, bottom: (card ? card.getBoundingClientRect().height : 0) + 20, left: 30, right: 76 };
    if (!S.three) set3d(true, undefined, boxed); else if (card) rotHint();   // how to turn it: only when the fingers can
    map.fitBounds([[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]], { padding: pad, pitch: boxed ? 40 : 58, bearing: bearingOf(t), duration: boxed ? 0 : 1400, maxZoom: 14 });
  } else map.flyTo({ center: [c.lon, c.lat], zoom: 12 });
}
/* look up the climb: camera from the start towards the summit */
function bearingOf(t) {
  const a = t[0], b = t[t.length - 1], y = Math.sin((b[1] - a[1]) * Math.PI / 180) * Math.cos(b[0] * Math.PI / 180);
  const x = Math.cos(a[0] * Math.PI / 180) * Math.sin(b[0] * Math.PI / 180) - Math.sin(a[0] * Math.PI / 180) * Math.cos(b[0] * Math.PI / 180) * Math.cos((b[1] - a[1]) * Math.PI / 180);
  return Math.atan2(y, x) * 180 / Math.PI;
}
function setChosenLine(v) {
  const t = (v && v.track) || [];
  SELM = t.length > 1 ? { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: t.map((q) => [q[1], q[0]]) } }] } : EMPTY;
  SELG = t.length > 1 ? lineGradient(v) : null;
  const s = map.getSource && map.getSource("selm"); if (s) s.setData(SELM);
  KMS = kmPoints(v); const ks = map.getSource && map.getSource("kms"); if (ks) { kmPictures(); ks.setData(kmGeo()); paintKm(); }
  if (SELG && map.getLayer && map.getLayer("selm-line")) map.setPaintProperty("selm-line", "line-gradient", SELG);
}
function clearSel() { SEL = EMPTY; setChosenLine(null); const s = map.getSource && map.getSource("sel"); if (s) s.setData(EMPTY); const c = map.getSource && map.getSource("cur"); if (c) c.setData(EMPTY); S.sel = null; }

async function loadVerdict(c) {
  const day = rideDay(new Date().getHours());
  try {
    const [h] = await fetchForecast([{ lat: c.lat, lon: c.lon, ele: c.elevation }], day + 1);
    S.verdict = { id: c.id, day, v: dayVerdict(h, day), t: dayTemps(h, day) };
  } catch { S.verdict = { id: c.id, day, v: null, t: null }; }
  if (S.sel === c) paintVerdict(S.verdict);
}
/* one look: do I go? The day's highest and lowest temperature at the top (Rick 24/12/2026), then the hour the rider
   expects to be up there: what decides the jacket is not the average of the day */
function paintVerdict(sv) {
  const el = $("#verdict"); if (!el) return;
  const v = sv.v, c = S.sel, day = isoDay(new Date(Date.now() + sv.day * 864e5));
  if (!v || !v.cells.length) { el.className = "verdict"; el.innerHTML = `<p>Meteo non disponibile in questo momento.</p>`; return; }
  const p = c && closureFor(WC, c.lat, c.lon), shut = !!(p && blocked(p, day)), info = p && !shut ? closureInfo(p, day, LANG) : null;
  const a = verdictText(v, { title: meteoTitle(c), day: sv.day, shut, maybe: !!(info && info.state) });
  const at = v.cells.some((x) => x.h === S.hour) ? S.hour : v.window ? Math.min(v.window.to - 1, Math.max(v.window.from, 12)) : 12;
  el.className = "verdict " + a.tone;
  el.innerHTML = `${shut ? "" : `<p class="vk">${esc(meteoTitle(c))}</p>`}<div class="vh"><h2 class="h">${esc(a.head)}</h2>${sv.t ? `<div class="mm" role="group" aria-label="Massima e minima in cima"><span><b data-noi18n>${esc(sv.t.max)}°</b><small>max</small></span><span><b data-noi18n>${esc(sv.t.min)}°</b><small>min</small></span></div>` : ""}</div>
    <p><span>${esc(a.sub)}</span>${a.more ? ` <span>${esc(a.more)}</span>` : ""}</p>${shut ? "" : `${hoursHtml(v)}
    <label class="hpick"><span>A che ora arrivi in cima?</span><input type="range" id="hAt" min="${v.cells[0].h}" max="${v.cells[v.cells.length - 1].h}" step="1" value="${at}"></label>
    <p class="hout" id="hOut" aria-live="polite"></p>
    <div class="hleg"><span style="--c:var(--ok)">Ideale</span><span style="--c:var(--g1)">Pioggia</span><span style="--c:var(--g4)">Temporali</span><span style="--c:var(--g3)">Vento</span><span style="--c:#7B8794">Freddo</span></div>${wearHtml(v)}`}${meteoCredit()}`;
  if (shut) return;                                  // nobody arrives up there: no hour to pick, nothing to wear
  const inp = $("#hAt"), show = () => {
    const x = v.cells.find((k) => k.h === +inp.value); if (!x) return;
    inp.setAttribute("aria-valuetext", x.h + ":00");
    $("#hOut").innerHTML = `<b data-noi18n>${x.h}:00 · ${num(x.temp, 0)}°</b> <span>vento ${num(x.wind, 0)} km/h</span> · <span>pioggia ${esc(x.pp ?? "–")}%</span>`;
    el.querySelectorAll(".hours i").forEach((i, k) => i.classList.toggle("at", v.cells[k] === x));
  };
  inp.addEventListener("input", () => { S.hour = +inp.value; show(); }); show();
}
/* what to wear: the descent decides (sweaty, ~40 km/h): lib/weather.mjs clothing() */
function wearHtml(v) {
  const w = clothing(v);
  return w ? `<div class="wear"><div class="k">VESTIARIO</div><p><b>${esc(w.line)}</b></p><p>${esc(w.text)}</p></div>` : "";
}
/* MET Norway's licence (CC BY 4.0): credit it when the weather came from the fallback */
function meteoCredit() { return meteoSource() === "met.no" ? `<p class="note">Fonte meteo: MET Norway (Yr)</p>` : ""; }
function hoursHtml(v) {
  return `<div class="hours" aria-label="Condizioni ora per ora dalle 7 alle 19">${v.cells.map((x) => `<i class="${x.state}" title="${x.h}:00 · ${num(x.temp, 0)}° · vento ${num(x.wind, 0)} km/h · pioggia ${esc(x.pp ?? "–")}%"></i>`).join("")}</div><div class="hlab"><span>7</span><span>10</span><span>13</span><span>16</span><span>19</span></div>`;
}

function climbGpx(c, v) {
  const name = c.name + (v.side ? " - " + v.side : "");
  return { name: name.replace(/[^\p{L}\p{N} _-]+/gu, "").trim().replace(/\s+/g, "_") + ".gpx", text: gpx(name, trackWithEle(v)) };
}
function saveFile(fname, text, type = "application/gpx+xml") {
  if (type === "application/gpx+xml") addAct(USE, "gpx");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = fname; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function downloadGpx(c, v) { const f = climbGpx(c, v); saveFile(f.name, f.text); }

/* ------------------------------------------------------------------ manda al dispositivo
   Replaces the parked "modalità salita" (startRide below, no longer reachable): on the bike people
   use their computer, so the useful thing is getting the climb or the ride ONTO it. Phones: the
   system share sheet with the GPX file (Garmin Connect, Wahoo, Karoo, Komoot... whatever is
   installed). Everywhere: download + a short how-to for the device the rider picked (remembered). */
/* [key, label, how-to, service to open after the download (or null), its label]. A web page cannot
   hand a file to Garmin Connect & co. directly (their apps accept files only from approved partners
   or through the share sheet), so each device gets two explicit steps: get the GPX, open the service. */
const DEVICES = [
  ["garmin", "Garmin", "Garmin non accetta file inviati da un sito: scarica il GPX, poi su Garmin Connect (meglio dal computer) apri Allenamento e pianificazione → Percorsi → Importa e scegli il file; infine «Invia al dispositivo». Più comodo: collega Garmin a Komoot o Strava, i percorsi arrivano da soli.", "https://connect.garmin.com/modern/courses", "Apri Garmin Connect"],
  ["wahoo", "Wahoo", "Dal telefono: «Condividi con un'app» e scegli Wahoo ELEMNT; il percorso arriva al ciclocomputer alla prossima sincronizzazione. In alternativa scarica il GPX e aprilo con l'app ELEMNT.", null, ""],
  ["karoo", "Hammerhead Karoo", "Scarica il GPX e caricalo nella dashboard Hammerhead (Percorsi → Importa): il Karoo lo scarica da solo.", "https://dashboard.hammerhead.io/", "Apri la dashboard"],
  ["komoot", "Komoot", "Scarica il GPX e importalo su Komoot: se il ciclocomputer è collegato a Komoot, il percorso arriva da solo.", "https://www.komoot.com/upload", "Apri Komoot"],
  ["strava", "Strava", "Scarica il GPX e importalo come percorso su Strava: se il ciclocomputer è collegato a Strava, il percorso arriva da solo.", "https://www.strava.com/athlete/routes", "Apri Strava"],
  ["altro", "Altro", "Bryton, Coros, Sigma, Apple Watch...: «Condividi con un'app» e scegli l'app del tuo dispositivo, oppure scarica il GPX e aprilo con lei.", null, ""]
];
const DEV_KEY = "lr_device";
function sendToDevice(title, fname, text) {
  let dev = "garmin"; try { dev = localStorage.getItem(DEV_KEY) || dev; } catch { /* private mode */ }
  if (!DEVICES.some((x) => x[0] === dev)) dev = "garmin";
  let file = null; try { file = new File([text], fname, { type: "application/gpx+xml" }); } catch { file = null; }
  const canShare = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
  const d = openDialog(`<form method="dialog" class="dform send"><h2>Manda al dispositivo</h2>
    <p class="note">${esc(title)}</p>
    <div class="k">Il tuo dispositivo</div>
    <div class="sides" role="group" aria-label="Dispositivo">${DEVICES.map(([k, l]) => `<button type="button" data-dev="${k}" aria-pressed="${k === dev}">${l}</button>`).join("")}</div>
    <div class="steps" id="devSteps"></div>
    <button class="btn" value="x">Chiudi</button></form>`);
  const paint = () => {
    const [, label, how, url, urlLabel] = DEVICES.find((e) => e[0] === dev);
    const share = canShare && (dev === "wahoo" || dev === "altro");
    $("#devSteps").innerHTML = `<p class="note">${esc(how)}</p>
      ${share ? `<button type="button" class="btn pri" id="devShare">Condividi con un'app</button>` : ""}
      <button type="button" class="btn ${share ? "" : "pri"}" id="devSave">${url ? "1 · " : ""}Scarica il GPX</button>
      ${url ? `<a class="btn" id="devOpen" href="${esc(url)}" target="_blank" rel="noopener">2 · ${esc(urlLabel)}</a>` : ""}
      ${!share && canShare ? `<button type="button" class="btn" id="devShare">Condividi con un'app</button>` : ""}
      <p class="note small mu">${esc(label)}: ${share ? "il file va direttamente all'app che scegli." : "nessun sito può inviare il file da solo a questo servizio: servono questi due passaggi."}</p>`;
    $("#devSave").addEventListener("click", () => { saveFile(fname, text); toast("GPX scaricato"); });
    const sh = $("#devShare");
    if (sh) sh.addEventListener("click", async () => { try { await navigator.share({ files: [file], title }); addAct(USE, "gpx"); } catch { /* cancelled */ } });
  };
  d.querySelectorAll("[data-dev]").forEach((b) => b.addEventListener("click", () => {
    dev = b.dataset.dev; try { localStorage.setItem(DEV_KEY, dev); } catch { /* private mode */ }
    d.querySelectorAll("[data-dev]").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); paint();
  }));
  paint();
}
/* the phone's share sheet, or the link in the clipboard; a refused clipboard is said, not hidden */
async function shareLink(title, url) {
  if (navigator.share) { try { await navigator.share({ title, url }); } catch { /* cancelled by the rider */ } return; }
  try { await navigator.clipboard.writeText(url); toast("Link copiato"); } catch { toast("Non riesco a copiare il link: prendilo dalla barra degli indirizzi", 3500); }
}
async function share(c) {
  const url = location.origin + location.pathname + climbHash(c.id);
  await shareLink(c.name + " · LocaRide", url);
}
function toast(t, ms = 1600) { const d = document.createElement("div"); d.textContent = t; d.style.cssText = "position:fixed;left:50%;top:" + (NAV.on ? 118 : 76) + "px;transform:translateX(-50%);z-index:30;background:#E8EDF2;color:#0B0F14;padding:8px 14px;border-radius:18px;font-weight:600"; document.body.appendChild(d); setTimeout(() => d.remove(), ms); }

/* ------------------------------------------------------------------ modalità salita */
/* PARKED (31/10/2026, Rick): live "modalità salita" on the phone. Not reachable from the UI any more -
   replaced by "Manda al dispositivo"; kept for a possible comeback. */
function startRide(c, v) {
  const box = $("#ride"); box.hidden = false;
  S.ride = { c, v, watch: null, sim: null };
  const paint = (pos, note) => {
    const p = pos ? positionOnClimb(v, pos.lat, pos.lon) : null;
    const on = p && p.offKm < 0.3;
    box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center">
        <div><div class="lbl">Modalità salita</div><div style="font-family:var(--cond);font-weight:800;font-size:26px;text-transform:uppercase">${esc(c.name)}</div></div>
        <button type="button" class="ib" id="rideX" aria-label="Chiudi">${ICON.close}</button></div>
      ${on ? `<div><div class="lbl">Alla cima</div><div class="big">${num(p.toGoKm)}<span style="font-size:40px"> km</span></div></div>
      <div class="grid">
        <div class="cell"><div class="lbl">Dislivello che manca</div><b>${esc(p.toGoM)} m</b></div>
        <div class="cell" style="box-shadow:inset 0 -6px 0 ${gradeColor(p.gAhead)}"><div class="lbl">Prossimo km</div><b>${num(p.gAhead)}%</b></div>
        <div class="cell"><div class="lbl">Fatti</div><b>${num(p.km)} km</b></div>
        <div class="cell"><div class="lbl">Cima</div><b>${esc(v.endElevation ?? c.elevation)} m</b></div>
      </div>` : `<p class="msg">${esc(note || (p ? "Non sei su questa salita: sei a " + num(p.offKm, 1) + " km dalla strada." : "Cerco la tua posizione…"))}</p>`}
      <div style="margin-top:auto"><label class="lbl" for="sim">Prova senza GPS: sposta il cursore lungo la salita</label>
      <input id="sim" type="range" min="0" max="1000" value="${S.ride.sim == null ? 0 : S.ride.sim}"></div>`;
    $("#rideX").addEventListener("click", stopRide);
    $("#sim").addEventListener("input", (e) => {
      S.ride.sim = +e.target.value;
      const t = v.track || [], i = Math.round(S.ride.sim / 1000 * (t.length - 1));
      if (t[i]) paint({ lat: t[i][0], lon: t[i][1] });
    });
  };
  paint(null);
  if (navigator.geolocation) {
    S.ride.watch = navigator.geolocation.watchPosition((p) => { if (S.ride && S.ride.sim == null) paint({ lat: p.coords.latitude, lon: p.coords.longitude }); },
      () => paint(null, "Posizione non disponibile: attiva il GPS o usa il cursore qui sotto."), { enableHighAccuracy: true, maximumAge: 5000 });
  }
  rideLock();
}
function rideLock() {
  try { if (navigator.wakeLock) navigator.wakeLock.request("screen").then((w) => { if (S.ride) S.ride.lock = w; else w.release().catch(() => {}); }).catch(() => {}); } catch { /* optional */ }
}
function stopRide() {
  if (S.ride) { if (S.ride.watch != null) navigator.geolocation.clearWatch(S.ride.watch); if (S.ride.lock) S.ride.lock.release().catch(() => {}); }
  S.ride = null; $("#ride").hidden = true;
}

/* ------------------------------------------------------------------ navigazione (lib/nav.mjs)
   Rick 11/11/2026: a bike navigator, "come Google Maps, ma per bici". BRouter's turn hints (timode=2) -> big
   arrow + distance to the turn + the turn after; the map follows the road ahead in 3D; off the route for 3 fixes
   -> new route from here to the stops still ahead. Voice prompts (speechSynthesis, toggle on screen), screen kept
   on (wake lock), vibration near each turn. Two ways in: "Naviga" in the Giro, "Naviga" on a climb (from where
   you are to the bottom of the chosen side, then up to the top). Test without GPS: add &navsim=1 (or ?navsim=1
   on a climb link) to the hash at load: the route is ridden at 30 km/h x 6. */
const NAVSIM = /[?&]navsim=1/.test(location.hash);   // read at load: the Giro rewrites the hash
const NAV_VOICE_KEY = "lr_navvoice";
const NAV = { on: false, t: null, c: null, ms: [], g: null, last: 0, el: null, mk: null, watch: null, sim: null, lock: null, cue: {}, off: {}, rr: {}, busy: false, stops: [], profile: "", own: false, voice: true, done: false, follow: true, all: false, p: null, along: 0, pk: null, radio: "corsa", lc: {} };
const NAV_TIMEOUT_MS = 8000;   // a route request that takes longer is dropped: the rider keeps the old line
const NAV_ICON = {
  arrow: (deg) => `<svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true"><g transform="rotate(${Math.max(-160, Math.min(160, deg))} 24 24)"><path d="M24 6l10 12h-7v20h-6V18h-7z" fill="currentColor"/></g></svg>`,
  round: (n) => `<svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true"><circle cx="24" cy="26" r="10" fill="none" stroke="currentColor" stroke-width="4"/><path d="M24 4l8 10h-5v6h-6v-6h-5z" fill="currentColor"/><text x="24" y="31" text-anchor="middle" font-size="12" font-weight="800" fill="currentColor">${n || ""}</text></svg>`,
  uturn: `<svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true"><path d="M30 40V18a8 8 0 0 0-16 0v6h-6l9 11 9-11h-6v-6a2 2 0 0 1 4 0v22z" fill="currentColor"/></svg>`,
  pocket: `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M8.2 2.6 4.2 4.6 1.6 9.2l3 1.6 1.6-2V21.4h11.6V8.8l1.6 2 3-1.6-2.6-4.6-4-2c-1.2 1.3-6.4 1.3-7.6 0z" fill="#2B3D52" stroke="#E8EDF2" stroke-width="1.9" stroke-linejoin="round"/><g transform="rotate(-10 12 12)"><rect x="9.2" y="6.6" width="5.4" height="9.6" rx="1.2" fill="#C8F560"/><rect x="10.1" y="7.9" width="3.6" height="5.4" rx=".5" fill="#0B0F14"/></g><path d="M6.2 15.2h11.6v6.2H6.2z" fill="#243344" stroke="#E8EDF2" stroke-width="1.9" stroke-linejoin="round"/><path d="M10 15.2v6.2M14 15.2v6.2" stroke="#E8EDF2" stroke-width="1.4"/><path d="M16.1 8.6a3 3 0 0 1 .3 4M18.3 7.2a5.2 5.2 0 0 1 .5 6.8" fill="none" stroke="#C8F560" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  flag: `<svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true"><path d="M12 6v36h4V28h20l-4-8 4-8H16V6z" fill="currentColor"/></svg>`,
  voice: (on) => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>${on ? '<path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' : '<path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'}</svg>`
};
const NAV_RADIO_KEY = "lr_navradio", NAV_OK_KEY = "lr_navok";
try { NAV.voice = localStorage.getItem(NAV_VOICE_KEY) !== "0"; NAV.radio = localStorage.getItem(NAV_RADIO_KEY) === "local" ? "local" : "corsa"; NAV.ok = OK_CHOICES.includes(localStorage.getItem(NAV_OK_KEY)) ? localStorage.getItem(NAV_OK_KEY) : "auto"; } catch { NAV.ok = "auto"; }
function navIcon(m) {
  if (!m) return NAV_ICON.flag;
  if (m.k === "roundabout") return NAV_ICON.round(m.exit);
  if (m.k === "uturn") return NAV_ICON.uturn;
  const a = { straight: 0, "slight-left": -40, left: -90, "sharp-left": -135, "slight-right": 40, right: 90, "sharp-right": 135, "keep-left": -25, "keep-right": 25, "exit-left": -45, "exit-right": 45 }[m.k];
  return NAV_ICON.arrow(a ?? m.angle);
}
const tr = (s) => (LANG === "it" ? s : translate(s, LANG));
function navSpeak(s, queue = false) {   // queue: wait for the line being spoken (Radio Local never cuts a turn)
  if (!NAV.voice || !s || typeof speechSynthesis === "undefined") return;
  NAV.spoke = Date.now();   // reassurance counts the silence from here
  try { const u = new SpeechSynthesisUtterance(s); u.lang = LOC; u.rate = 1.05; if (!queue) speechSynthesis.cancel(); speechSynthesis.speak(u); } catch { /* no voice */ }
}
function navLoad(res) {
  NAV.t = res.track; NAV.c = navCum(res.track); NAV.ms = maneuvers(res.hints, res.track.length); NAV.g = gainLeft(res.track); NAV.last = 0; NAV.cue = {}; NAV.lc = {}; NAV.off = {}; NAV.done = false; NAV.at = {}; NAV.pc = { real: (NAV.pc || {}).real, model: (NAV.pc || {}).model };
  { const sd = res.track.some((q) => q[2] != null) ? asSide(res.track, 300) : null; NAV.min = sd ? (FOOT_PROFILES.has(NAV.profile) ? footMinutes(sd, sportOf(G.sport).pace, 1, 4) : etaMinutes(sd, myWkg() || 3)) : null; }   // time model for the arrival
}
/* own = the route is not the Giro's (climb navigation, or a new route after leaving the line): drawn as one line */
function navDraw(track, way = 0) {      // way: how many points lead to the track, drawn in blue
  const src = map.getSource && map.getSource("route");
  if (!src) return;
  src.setData({ type: "FeatureCollection", features: (way > 1 ? [["#4FA3FF", track.slice(0, way + 1)], ["#C8F560", track.slice(way)]] : [["#C8F560", track]]).filter((x) => x[1].length > 1).map(([c, t]) => ({ type: "Feature", properties: { c }, geometry: { type: "LineString", coordinates: t.map((q) => [q[1], q[0]]) } })) });
  for (const id of ["route-surf", "route-tun", "route-risk", "route-train"]) { const s = map.getSource(id); if (s) s.setData(EMPTY); }
  rideVisible(true); NAV.own = true;
}
/* fixed: the track of a group or of a saved ride, never replaced by another one */
function navStart(res, stops, profile, fixed = false) {
  addAct(USE, "naviga");
  if (!res || !res.track || res.track.length < 2) return;
  if (NAV.on) navStop();
  mapOut();                                         // from the climb page the map may sit in its box
  NAV.profile = profile; NAV.pc = null; NAV.lost = {};
  navLoad(res); NAV.base = { track: res.track, cum: navCum(res.track), hints: res.hints || [] }; NAV.fixed = fixed; NAV.joined = false; NAV.bAlong = 0; NAV.j = { i: 0, km: 0 };
  if (fixed && !NAV.base.hints.length) { const B = NAV.base; turnsFor(B.track, profile).then((h) => { if (!h.length || !NAV.on || NAV.base !== B) return; B.hints = h; if (!NAV.j.km) { NAV.ms = maneuvers(h, B.track.length); NAV.cue = {}; radioEnrich(); } }); }
  NAV.on = true; NAV.stops = stops; NAV.own = false; NAV.follow = true; NAV.all = false; NAV.strip = ""; NAV.p = null; NAV.rr = {}; NAV.noStreets = false; NAV.spoke = Date.now(); NAV.okStreak = 0; NAV.sayAlong = 0;
  document.body.classList.add("navon");
  NAV.el = document.createElement("div"); NAV.el.className = "nav"; NAV.el.setAttribute("role", "status");
  NAV.el.innerHTML = `<div class="navtop"><span class="nvi"></span><div class="nvx"><b class="nvd"></b><span class="nvt"></span></div></div>
    <div class="nvm" role="group" aria-label="Il gruppetto" hidden></div>
    <div class="navthen" hidden></div>
    <div class="nvw" role="group" aria-label="Cosa mostra la mappa" hidden><button type="button" data-nvw="all" aria-pressed="false">Tutto il gruppo</button><button type="button" data-nvw="me" aria-pressed="true">Segui me</button></div>
    <div class="navrow"><button type="button" class="btn navre" id="navR" hidden>${ICON.nav}Ricentra</button>
      <button type="button" class="navpk navlv" id="navL" aria-label="Posizione in tempo reale" title="Posizione in tempo reale">${LIVE_ICON}</button>
      <button type="button" class="navpk" id="navP" aria-label="Telefono in tasca">${NAV_ICON.pocket}<span data-noi18n>${radioName()}</span></button></div>
    <div class="navbot"><div><b class="nvk"></b><span>km</span></div><div><b class="nvg"></b><span>metri</span></div><div><b class="nva"></b><span>arrivo</span></div>
      <button type="button" class="ib nvv" id="navM" aria-label="Mappe" title="Mappe"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/></svg></button>
      <button type="button" class="ib nvv" id="navV" aria-label="Voce" aria-pressed="${NAV.voice}">${NAV_ICON.voice(NAV.voice)}</button>
      <button type="button" class="btn" id="navX">Fine</button></div>`;
  document.body.appendChild(NAV.el);
  $("#navX").addEventListener("click", navStop);
  $("#navR").addEventListener("click", () => navFollow(true));
  $("#navP").addEventListener("click", radioPick);
  NAV.el.querySelectorAll("[data-nvw]").forEach((b) => b.addEventListener("click", () => navView(b.dataset.nvw === "all")));
  NAV.el.querySelector(".nvm").addEventListener("click", (e) => { const b = e.target.closest("[data-nm]"), f = b && GRP.list.find((x) => x.m === b.dataset.nm); if (f) { navFollow(false); map.easeTo({ center: [f.lo, f.la], zoom: Math.max(14, map.getZoom()), pitch: 0, bearing: 0, duration: 700 }); } });
  $("#navL").addEventListener("click", liveDialog);
  $("#navM").addEventListener("click", () => $("#bmaps").click());   // the same "Mappe" picker, also while navigating (Rick 14/11)
  $("#navV").addEventListener("click", (e) => {
    NAV.voice = !NAV.voice; try { localStorage.setItem(NAV_VOICE_KEY, NAV.voice ? "1" : "0"); } catch { /* private mode */ }
    e.currentTarget.setAttribute("aria-pressed", String(NAV.voice)); e.currentTarget.innerHTML = NAV_ICON.voice(NAV.voice);
    if (!NAV.voice && typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
  });
  const me = document.createElement("div"); me.className = "navme"; me.innerHTML = "<i></i>";
  NAV.mk = new maplibregl.Marker({ element: me, rotationAlignment: "map", pitchAlignment: "map" }).setLngLat([NAV.t[0][1], NAV.t[0][0]]).addTo(map);
  navMates(); navLock();
  navSpeak(tr("Navigazione avviata"));   // from the tap: iOS lets the page speak only after a user gesture
  radioEnrich();
  if (NAVSIM || window.LR_NAVSIM) navSim();
  else if (navigator.geolocation) NAV.watch = navigator.geolocation.watchPosition((g) => navFix({ lat: g.coords.latitude, lon: g.coords.longitude, speed: g.coords.speed, acc: g.coords.accuracy }),
    (e) => toast(e && e.code === 1 ? "Posizione non disponibile: attiva il GPS" : "Segnale GPS debole: riprendo appena torna"), { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
  navPaint(null);
}
/* keep the screen on while navigating; asked again each time the page comes back (lib/nav.mjs needsWakeLock) */
function navLock() {
  try { if (navigator.wakeLock) navigator.wakeLock.request("screen").then((w) => { if (NAV.on) NAV.lock = w; else w.release().catch(() => {}); }).catch(() => {}); } catch { /* optional */ }
}
document.addEventListener("visibilitychange", () => {
  if (needsWakeLock(NAV.on, document.hidden, NAV.lock)) navLock();
  if (needsWakeLock(!!S.ride, document.hidden, S.ride && S.ride.lock)) rideLock();
});
function navStop() {
  NAV.on = false;
  pocketOff();
  if (!GRP.see) { for (const m of GRP.mk.values()) m.remove(); GRP.mk.clear(); }
  if (NAV.watch != null) navigator.geolocation.clearWatch(NAV.watch);
  if (NAV.sim) clearInterval(NAV.sim);
  if (NAV.lock) NAV.lock.release().catch(() => {});
  if (NAV.el) NAV.el.remove(); if (NAV.mk) NAV.mk.remove();
  try { if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel(); } catch { /* no voice */ }
  NAV.watch = NAV.sim = NAV.lock = NAV.el = NAV.mk = null;
  document.body.classList.remove("navon"); NAV.base = null;
  if (GRP.see) { groupLine(true); setTimeout(() => { groupPaint(); groupFit(700); }, 50); }          // back to the card of the group
  map.easeTo({ pitch: 0, bearing: 0, duration: 600 });
  if (NAV.own) { paintRoute(); rideVisible(panel.dataset.mode === "giro"); NAV.own = false; }   // the Giro's own colours back
  if (panel.dataset.mode === "giro" && G.res) fitRoute();
  if (panel.dataset.mode === "climb" && S.sel) setClimbView(S.view);   // back to the page (map in its box) or to the map view
  if (panel.dataset.mode === "home") mapToBox();
}
/* Radio Local (lib/radiolocal.mjs): the street (or numbered trail) after each turn from one Overpass request per route, the landmark at
   each turn from our POI tiles (no network needed). Names land on the maneuvers (m.road, m.mark): the banner shows
   the street, the voice says both in Radio Local. Overpass down or no signal: the rider is told once, the voice
   goes on with landmarks only. A newer route (reroute) wins over an older answer. */
async function radioEnrich() {
  const ms = NAV.ms, t = NAV.t, c = NAV.c;
  if (!ms.length) return;
  const at = ms.map((m) => ({ lat: t[m.i][0], lon: t[m.i][1] })), after = ms.map((m) => pointAfter(t, c, m.i));
  poisNear(t).then(({ points }) => { if (NAV.ms === ms) ms.forEach((m, k) => { m.mark = landmarkAt(at[k], points); }); }).catch(() => { /* no tiles: no landmarks */ });
  // public Overpass is often busy: up to 5 rounds (now, then every 90 s) while riding; the rider is told once,
  // after the second failed round, and the names simply start when a round succeeds
  for (let round = 0; round < 5; round++) {
    if (round) await new Promise((r) => setTimeout(r, window.LR_ROADS_RETRY_MS || 90000));   // test hook, like LR_NAVSIM
    if (!NAV.on || NAV.ms !== ms) return;
    const ways = await fetchRoads(after);
    if (!NAV.on || NAV.ms !== ms) return;
    if (ways) { const roads = roadNames(after, ways); ms.forEach((m, k) => { m.road = roads[k]; }); return; }
    if (round === 1 && !NAV.noStreets) {
      NAV.noStreets = true;
      const msg = "Nomi delle vie non disponibili: ti guido con fontane e bar";
      toast(msg, 5000);
      if (NAV.radio === "local") navSpeak(tr(msg), true);
    }
  }
}
/* simulated ride: 30 km/h, 6x faster, a fix every 0.5 s (window.LR_NAVSIM_X changes the speed-up) */
function navSim() {
  let km = 0; const v = 30 / 3600 * (window.LR_NAVSIM_X || 6) * 0.5;
  NAV.sim = setInterval(() => {
    km += v; const c = NAV.c, t = NAV.t; if (km >= c[c.length - 1]) { clearInterval(NAV.sim); NAV.sim = null; navFix({ lat: t[t.length - 1][0], lon: t[t.length - 1][1], speed: 0 }); return; }
    let i = 0; while (i < c.length - 2 && c[i + 1] < km) i++;
    const f = (km - c[i]) / ((c[i + 1] - c[i]) || 1);
    navFix({ lat: t[i][0] + (t[i + 1][0] - t[i][0]) * f, lon: t[i][1] + (t[i + 1][1] - t[i][1]) * f, speed: 30 / 3.6 });
  }, 500);
}
function navFix(p) {
  if (!NAV.on) return;
  if (p.acc > 150) return;                          // a position from the phone cells, not from the GPS: it would only mislead
  const now = Date.now(), L = navFollowRoad(NAV.at, NAV.t, NAV.c, p, now);
  if (!L) return;
  if (p.speed == null || p.speed < 0) p.speed = NAV.at.v ?? null;   // many phones give no speed: from the fixes
  NAV.mk.setLngLat([p.lon, p.lat]);
  if (!NAV.busy && rerouteDue(NAV.rr, sureOff(L.off, p.acc), now)) {
    if (!groupRadio() || navGrpTurns || (NAV.base && !NAV.joined)) { navReroute(p); return; }
    rerouteDone(NAV.rr, now, true); if (sayReroute(NAV.rr, now)) navSpeak(tr("Sei fuori traccia"), true);   // no turns wanted: the group's line stays, he is told
  }
  if (L.off < 60) NAV.last = L.seg;
  if (NAV.base && sureOff(L.off, p.acc) < 60 && L.along >= NAV.j.km - 0.03) { NAV.joined = true; NAV.bAlong = NAV.base.cum[NAV.j.i] + Math.max(0, L.along - NAV.j.km); }
  navPaint(L, p);
}
/* navigation routes: no new upload. The tunnel-aware custom profile (the Giro's) costs a GitHub fetch and an upload
   before the first route of a session, ~3 s measured on 14/11/2026: the navigator uses it only if the Giro already
   uploaded it, else the server profile - for "Più ciclabili" the asphalt one, never the server "safety" (trails, 18/11).
   At most NAV_TIMEOUT_MS: a slow answer is dropped and the rider keeps the old line. */
function knownProfile(base) {
  return customReady(base) || serverProfile(base);
}
async function navRoute(stops, profile) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), NAV_TIMEOUT_MS);
  try {
    const r = parseBrouter(await (await fetch(brouterUrl(stops, knownProfile(profile)), { signal: ctl.signal })).json());
    return r && r.track && r.track.length > 1 ? r : null;
  } catch { return null; } finally { clearTimeout(t); }
}
/* off a track that stays as it is (a group, a saved ride), or not yet at the start of any ride: a short way to it, then the
   track as it was (lib/nav.mjs joinAt). With the road bike profile the way is the short paved one (measured 30/12/2026 at Bormio,
   Selvino, San Pellegrino, Ponte: the "shortest" profile saves little and goes on paths) */
const JOIN_MAX_KM = 55;
async function navRejoin(p) {
  const B = NAV.base, first = !NAV.joined, i = joinAt(B.track, B.cum, p, { on: !first, along: NAV.bAlong || 0 }), to = B.track[i], start = first && i === 0, crow = distKm(p.lat, p.lon, to[0], to[1]);
  const far = (km) => `${tr(start ? "La partenza è a" : "Il percorso è a")} ${spokenDist(km >= 5 ? Math.round(km) * 1000 : km * 1000, LANG)}`;
  if (crow > JOIN_MAX_KM) { rerouteDone(NAV.rr, Date.now(), false); navBanner(far(crow)); if (sayReroute(NAV.rr, Date.now())) navSpeak(far(crow), true); return; }
  NAV.busy = true; navBanner(start ? "Cerco la strada per la partenza…" : "Ti riporto sul percorso…");
  const way = await navRoute([{ lat: p.lat, lon: p.lon }, { lat: to[0], lon: to[1] }], NAV.profile);
  NAV.busy = false; if (!NAV.on || NAV.base !== B) return;
  rerouteDone(NAV.rr, Date.now(), !!way);
  if (!way) { navBanner(far(crow)); if (sayReroute(NAV.lost, Date.now())) navSpeak(far(crow), true); return; }
  const all = joinLine(way, B, i); NAV.j = { i, km: navCum(way.track).pop() };
  if (sayReroute(NAV.rr, Date.now())) navSpeak(far(way.km), true);
  navLoad(all); navDraw(all.track, way.track.length); navBanner(""); radioEnrich();
}
/* a track without turns gets those of BRouter through points of it (lib/nav.mjs hintsOnTrack): a few requests, one after the
   other. [] when it cannot */
async function turnsFor(track, profile, ms = 25000) {
  const cum = navCum(track), via = viaStops(track, cum, 2, 72), t0 = Date.now(), out = [];
  for (let k = 0; k < via.length - 1; k += 12) {
    if (Date.now() - t0 > ms) return [];
    const part = via.slice(k, k + 13), r = await navRoute(part, profile); if (!r) return [];
    for (const x of hintsOnTrack(track, cum, r.track, r.hints, cum[cum.length - 1] * k / (via.length - 1))) if (!out.length || x[0] > out[out.length - 1][0]) out.push(x);
  }
  return out;
}
/* new route from here to the stops still ahead */
async function navReroute(p) {
  if (NAV.base && (NAV.fixed || !NAV.joined)) return navRejoin(p);
  NAV.busy = true; navBanner("Ricalcolo il percorso…"); if (sayReroute(NAV.rr, Date.now())) navSpeak(tr("Ricalcolo il percorso…"));
  const ahead = stopsAhead(NAV.t, NAV.c, NAV.stops, NAV.c[NAV.last] || 0), to = ahead.length ? ahead : [NAV.stops[NAV.stops.length - 1]];
  const res = await navRoute([{ lat: p.lat, lon: p.lon }, ...to], NAV.profile);
  NAV.busy = false;
  if (!NAV.on) return;
  rerouteDone(NAV.rr, Date.now(), !!res);   // some seconds to join the new line before the next reroute
  if (!res) { navBanner("Fuori percorso: torna sulla linea"); if (sayReroute(NAV.lost, Date.now())) navSpeak(tr("Fuori percorso: torna sulla linea"), true); return; }
  NAV.stops = [{ lat: p.lat, lon: p.lon }, ...to]; NAV.base = null;   // the stops already passed are not looked for on the new line
  navLoad(res); navDraw(res.track);
  navBanner(""); radioEnrich();
}
/* the rider moves the map with the fingers: stop following until "Ricentra" */
function navFollow(on) {
  NAV.follow = on;
  const r = NAV.el && NAV.el.querySelector("#navR"); if (r) r.hidden = on;
  if (on && NAV.all) navFit(700, true); else if (on && NAV.p) navCamera(NAV.p, NAV.along, 700);
}
/* the ride of a group (Rick 31/12/2026: "vedo solo il mio punto"): the whole track with everybody on it, north up and still,
   or the navigator behind my back. Radio Gruppetto opens on the first, the other two radios on the second */
function navView(all) {
  if (!NAV.el) return;
  NAV.all = all && groupRide(); navMates(); navFollow(true);
}
/* everybody and the track in view. It moves only when somebody would be out of the picture: the map stays still */
function navFit(ms = 700, now = false) {
  if (!NAV.on || !NAV.all || !NAV.follow || NAV.pk || TOUCH.n) return;
  const top = Math.max(...[...NAV.el.children].filter((e) => !e.hidden && !e.matches(".navrow, .navbot")).map((e) => e.getBoundingClientRect().bottom), 0), low = innerHeight - NAV.el.querySelector(".navrow").getBoundingClientRect().top;
  const who = GRP.list.filter((f) => f.m !== GRP.on?.m).map((f) => [f.lo, f.la]), me = NAV.p || GRP.pos; if (me) who.push([me.lon, me.lat]);
  if (!now && who.every((q) => { const p = map.project(q); return p.x > 14 && p.x < innerWidth - 80 && p.y > top + 16 && p.y < innerHeight - low - 16; })) return;
  const b = new maplibregl.LngLatBounds(); for (const q of NAV.t) b.extend([q[1], q[0]]); for (const q of who) b.extend(q);
  clearPad(); map.fitBounds(b, { padding: { top: top + 34, bottom: low + 24, left: 34, right: 90 }, maxZoom: 15, pitch: 0, bearing: 0, duration: mapLoaded ? ms : 0 });      // without its style a map does not animate
}
/* the strip of the friends over the map, who is ahead first; a tap goes to him */
function navMates() {
  if (!NAV.el) return;
  const strip = NAV.el.querySelector(".nvm"), sw = NAV.el.querySelector(".nvw"), ride = groupRide(); if (!ride) NAV.all = false;
  sw.hidden = !ride; sw.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.nvw === "all") === NAV.all)));
  strip.hidden = !NAV.all; NAV.el.classList.toggle("quiet", NAV.all && groupRadio() && !navGrpTurns); if (!NAV.all) return;      // no turns wanted: the friends take the place of the green sign
  const now = Date.now(), my = GRP.pos ? { la: GRP.pos.lat, lo: GRP.pos.lon, k: GRP.pr ? GRP.pr.k : null } : null, l = GRP.list.filter((f) => f.m !== GRP.on.m).map((f) => ({ f, s: mateSpot(f, my, now) }));
  const word = { off: "fuori traccia", start: "verso la partenza", with: "con te", ahead: "davanti", behind: "dietro", far: "da te" }, rank = (x) => (x.s.k === "ahead" ? -x.s.km : x.s.k === "with" ? 0 : x.s.k === "behind" ? x.s.km : 1e6);
  const at = strip.scrollLeft, html = l.length ? l.sort((a, b) => rank(a) - rank(b)).map(({ f, s }) => `<button type="button" data-nm="${esc(f.m)}" class="${s.k === "off" ? "bad" : s.k === "old" ? "old" : ""}"><i style="background:${GCOL[f.no]}"></i><span><b data-noi18n>${esc(f.n)}</b><small>${s.k === "old" ? `<span data-noi18n>${esc(groupAge(f.t))}</span>` : (s.km != null ? `<span data-noi18n>${esc(fmtDist(s.km, LANG))}</span> ` : "") + (word[s.k] ? `<span>${word[s.k]}</span>` : "")}</small></span></button>`).join("") : `<p>Per ora ci sei solo tu: manda il link agli altri.</p>`;
  if (html !== NAV.strip) { NAV.strip = html; strip.innerHTML = html; strip.scrollLeft = at; }      // not at every fix: a tap would be lost
}
function navCamera(p, along, ms = 450) {
  const brg = routeBearing(NAV.t, NAV.c, along);
  NAV.mk.setRotation(brg);
  if (NAV.all) { navMates(); if (NAV.follow) navFit(); return groupSpread(); }
  if (NAV.follow && !TOUCH.n && !NAV.pk) map.easeTo({ center: [p.lon, p.lat], bearing: brg, pitch: 55, zoom: 16.3, duration: ms, offset: [0, 140] });
}
for (const ev of ["dragstart", "zoomstart", "rotatestart", "pitchstart"]) map.on(ev, (e) => { if (NAV.on && NAV.follow && e.originalEvent) navFollow(false); });
/* Rick 12/11/2026: moving the map during navigation still snapped back to the rider. A GPS fix every second
   starts a 450 ms camera ease; a finger that lands during it was pulled back (and a fix before MapLibre's
   "dragstart" re-centred the map under the finger). So the finger itself decides, at pointer level: it moves
   (or a second finger, or the wheel) -> stop the running ease, stop following; while a finger is down no fix
   moves the camera. The blue dot's "follow" stops the same way. */
const TOUCH = { n: 0, x: 0, y: 0 };
function userMovesMap() {
  if (NAV.on && NAV.follow) { map.stop(); navFollow(false); }
  if (ME.mode === "follow") { ME.mode = "free"; meButton(); }
}
(function fingerWatch() {
  const mc = map.getCanvasContainer();
  mc.addEventListener("pointerdown", (e) => { TOUCH.n++; TOUCH.x = e.clientX; TOUCH.y = e.clientY; if (TOUCH.n > 1) userMovesMap(); }, true);
  mc.addEventListener("pointermove", (e) => { if (TOUCH.n && fingerMoved(TOUCH, e)) userMovesMap(); }, true);
  const up = () => { TOUCH.n = Math.max(0, TOUCH.n - 1); };
  for (const ev of ["pointerup", "pointercancel"]) mc.addEventListener(ev, up, true);
  mc.addEventListener("wheel", userMovesMap, { capture: true, passive: true });
})();
function navBanner(t) { const th = NAV.el && NAV.el.querySelector(".navthen"); if (!th) return; th.hidden = !t; if (t) th.textContent = t; }
function navPaint(L, p) {
  if (!NAV.el) return;
  const along = L ? L.along : 0, u = navNext(NAV.ms, NAV.c, along), total = NAV.c[NAV.c.length - 1];
  const left = Math.max(0, total - along), done = left < 0.03;
  NAV.el.querySelector(".nvi").innerHTML = done ? NAV_ICON.flag : navIcon(u.next);
  NAV.el.querySelector(".nvd").textContent = done ? "Sei arrivato" : fmtDistNav(u.distM, globalThis.LR_DEC);
  const st = !done && u.next && roadLabel(u.next.road, LANG, true);
  NAV.el.querySelector(".nvt").innerHTML = done ? "" : `<span>${esc(u.next ? u.next.text : "Arrivo")}</span>` + (st ? `<span class="nvst" data-noi18n> · ${esc(st)}</span>` : "");
  if (!NAV.busy) {
    const th = NAV.el.querySelector(".navthen"); th.hidden = !(u.then && u.distM < 600);
    if (!th.hidden) th.innerHTML = `<span>poi</span> <span class="nvs">${navIcon(u.then)}</span> <span class="nvtt">${esc(u.then.text)}</span>`;
  }
  NAV.el.querySelector(".nvk").textContent = num(left, left < 10 ? 1 : 0);
  NAV.el.querySelector(".nvg").textContent = "+" + Math.round(L ? NAV.g[L.seg] : NAV.g[0]);
  // the arrival: the time model of the ride (climbs slow, descents fast), corrected by how this rider really goes
  const now = Date.now(), v = p ? p.speed : null, model = minutesLeft(NAV.min, total, along);
  const ratio = p ? navPace(NAV.pc, model, !(v < 0.8), now) : 1, at = new Date(now + model * ratio * 60e3);
  NAV.el.querySelector(".nva").textContent = at.toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" });
  if (L && done && !NAV.done) { NAV.done = true; navSpeak(tr("Sei arrivato")); try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch { /* not supported */ } }
  const onLine = L && sureOff(L.off, p && p.acc) < 60, cd = cueDist(v);   // off the line the next turn is not the rider's: no voice
  const mates = groupRadio(), mute = mates && !navGrpTurns; NAV.near = !mute && onLine && !done && u.distM < 400;   // Radio Gruppetto: the friends; the turns are a tick
  const cue = onLine && !done && !mute ? voiceCue(NAV.cue, u.next, u.distM, cd.far, cd.near) : null;
  if (cue) {
    const line = NAV.radio === "local" ? turnLine(tr(u.next.text), u.next, cue === "near", LANG) : tr(u.next.text);   // Radio Local: street + landmark
    const told = NAV.cue.chain === u.next.i, gap = u.then ? (NAV.c[u.then.i] - NAV.c[u.next.i]) * 1000 : Infinity;
    let say = voiceText(line, cue === "far" ? u.distM : null, LANG);
    if (cue === "near") { const two = thenLine(say, u.then && tr(u.then.text), gap, v, LANG); if (two !== say) { NAV.cue.chain = u.then.i; say = two; } }
    navSpeak(say, told); NAV.okStreak = 0; NAV.sayAlong = along;
    if (cue === "near") { try { if (navigator.vibrate) navigator.vibrate([120, 80, 120]); } catch { /* not supported */ } }
  } else if (mates && groupSpeak(NAV.near)) { NAV.sayAlong = along; } else if (onLine && !done && !mute) {
    const lc = NAV.radio === "local" ? localCue(NAV.lc, along, u.next, u.distM, left, NAV.g[L.seg]) : null;
    if (lc) { navSpeak(localText(lc, LANG), true); NAV.sayAlong = along; }
    else if (L.off < 40 && reassureDue({ now: Date.now(), last: NAV.spoke || 0, every: reassureEvery(NAV.ok, NAV.radio, turnsPerKm(NAV.ms, NAV.c[NAV.c.length - 1])),
      distM: u.distM, movedKm: along - (NAV.sayAlong || 0), foot: FOOT_PROFILES.has(NAV.profile), streak: NAV.okStreak || 0 })) {   // both radios
      navSpeak(localText({ k: "ok" }, LANG), true); NAV.okStreak = (NAV.okStreak || 0) + 1; NAV.sayAlong = along;
    }
  }
  if (p) { NAV.p = p; NAV.along = along; navCamera(p, along); }   // camera and arrow follow the road ahead, not the GPS jitter
  pocketPaint();
}
/* "In tasca" (Rick 12/12/2026). A web page gets no GPS with the screen off, so the phone rides in the pocket with
   the screen ON but black: voice and GPS keep going, an OLED screen showing black costs little, pocket touches
   hit nothing. The next turn stays on screen in dark grey for a glance (also a battery saver). Only the rider
   turns it on; out with a long press on the lock (POCKET_HOLD_MS); the map stops animating underneath. */
const POCKET_HOLD_MS = 1500;
/* "Radio Corsa" (turns only) or "Radio Local" (turns + company between them, lib/nav.mjs localCue): the choice
   is remembered and also holds with the screen on; then the black pocket screen */
function radioPick() {
  const opt = (k, name, txt) => `<button type="button" class="spbtn${NAV.radio === k ? " cur" : ""}" data-radio="${k}"><b data-noi18n>${name}</b><small>${txt}</small></button>`;
  const d = openDialog(`<div class="dform"><div class="dh"><h2>${groupRide() ? "Quale radio vuoi?" : "Telefono in tasca: quanta voce vuoi?"}</h2><button type="button" class="ib" data-close aria-label="Chiudi">${ICON.close}</button></div>
    <div class="splist">${groupRide() ? opt("gruppetto", "Radio Gruppetto", "Dove sono gli amici: chi si è fermato, chi è fuori traccia, chi è in cima e chi manca") + `<div class="grset"><div class="setrow"><label for="navGr">Anche le svolte, per non perdersi</label><input type="checkbox" id="navGr"${navGrpTurns ? " checked" : ""}></div>
      <div class="setrow"><label for="navWh">Dove sono tutti</label><select id="navWh">${[["5", "Ogni 5 minuti"], ["10", "Ogni 10 minuti"], ["20", "Ogni 20 minuti"], ["off", "Solo le novità"]].map(([k, t]) => `<option value="${k}"${navGrpEvery === k ? " selected" : ""}>${t}</option>`).join("")}</select></div>
      <div class="setrow"><label for="navBk">Schermo nero, telefono in tasca</label><input type="checkbox" id="navBk"${navGrpBlack ? " checked" : ""}></div></div>` : ""}${opt("corsa", "Radio Corsa", "Solo le svolte, come la radiolina dei pro, e ogni tanto la conferma che sei sul percorso giusto")}${opt("local", "Radio Local", "Le svolte con il nome della via o del sentiero e un punto di riferimento (fontana, bar), i km che mancano e la conferma che sei sul percorso giusto")}</div>
    <div class="setrow"><label for="navOk">Conferma «sei sul percorso giusto»</label><select id="navOk">${[["auto", "Auto: si adatta"], ["3", "Ogni 3 minuti"], ["5", "Ogni 5 minuti"], ["10", "Ogni 10 minuti"], ["off", "Mai"]].map(([k, t]) => `<option value="${k}"${NAV.ok === k ? " selected" : ""}>${t}</option>`).join("")}</select></div>
    <p class="note small mu">${groupRide() ? "Radio Gruppetto lascia la mappa accesa, se non spunti lo schermo nero. Con le altre due lo schermo diventa nero: tieni premuto il lucchetto per uscire." : "Poi lo schermo diventa nero: tieni premuto il lucchetto per uscire."}</p></div>`);
  d.querySelector("#navOk").addEventListener("change", (e) => {
    NAV.ok = OK_CHOICES.includes(e.target.value) ? e.target.value : "auto"; NAV.okStreak = 0;
    try { localStorage.setItem(NAV_OK_KEY, NAV.ok); } catch { /* private mode */ }
  });
  const gr = d.querySelector("#navGr"), wh = d.querySelector("#navWh"), bk = d.querySelector("#navBk"), keep = () => { navGrpTurns = gr.checked; navGrpEvery = wh.value; navGrpBlack = bk.checked; navMates(); try { localStorage.setItem(NAV_GRP_KEY, JSON.stringify({ turns: navGrpTurns, every: navGrpEvery, black: navGrpBlack })); } catch { /* private mode */ } };
  if (gr) for (const x of [gr, wh, bk]) x.addEventListener("change", keep);
  d.querySelectorAll("[data-radio]").forEach((b) => b.addEventListener("click", () => {
    NAV.radio = b.dataset.radio; NAV.lc = {};
    if (NAV.radio !== "gruppetto") try { localStorage.setItem(NAV_RADIO_KEY, NAV.radio); } catch { /* private mode */ }   // of this ride only
    const l = $("#navP span"); if (l) l.textContent = radioName();
    if (groupRide()) navView(NAV.radio === "gruppetto");
    closeDialog();
    if (!groupRadio() || navGrpBlack) pocketOn(); else if (!NAV.voice) $("#navV").click();   // the friends are looked at on the map (Rick 31/12/2026)
  }));
}
function pocketOn() {
  if (!NAV.on || NAV.pk) return;
  if (!NAV.voice) $("#navV").click();   // in the pocket the voice is the navigator
  const d = document.createElement("div"); d.className = "navpocket"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "Telefono in tasca");
  d.innerHTML = `<div class="pkx"><span class="pki"></span><b class="pkd"></b><span class="pkt"></span><small><span data-noi18n>${radioName()}</span> · <span>Voce e GPS attivi</span></small></div>
    <p class="pkw">Non premere il tasto di accensione: il navigatore si fermerebbe</p>
    <button type="button" class="pkl" aria-label="Tieni premuto per sbloccare"><svg viewBox="0 0 64 64" width="72" height="72" aria-hidden="true"><circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" stroke-width="2" opacity=".35"/><circle class="pkr" cx="32" cy="32" r="28" fill="none" stroke-width="3" transform="rotate(-90 32 32)"/><rect x="24" y="30" width="16" height="12" rx="2" fill="currentColor"/><path d="M27 30v-4a5 5 0 0 1 10 0v4" fill="none" stroke="currentColor" stroke-width="2.4"/></svg></button>
    <small class="pkh">Tieni premuto per sbloccare</small>`;
  const lock = d.querySelector(".pkl"); let t = null;
  const stop = () => { clearTimeout(t); t = null; lock.classList.remove("hold"); };
  lock.addEventListener("pointerdown", (e) => { e.preventDefault(); stop(); lock.classList.add("hold"); t = setTimeout(pocketOff, POCKET_HOLD_MS); });
  for (const ev of ["pointerup", "pointercancel", "pointerleave"]) lock.addEventListener(ev, stop);
  d.addEventListener("contextmenu", (e) => e.preventDefault());
  document.body.appendChild(d); NAV.pk = d;
  pocketPaint();
}
function pocketOff() {
  if (!NAV.pk) return;
  NAV.pk.remove(); NAV.pk = null;
  if (NAV.on) navFollow(true);   // back on the map: catch up with the rider
}
/* the pocket shows what the green banner shows */
function pocketPaint() {
  if (!NAV.pk || !NAV.el) return;
  for (const [from, to] of [[".nvi", ".pki"], [".nvd", ".pkd"], [".nvt", ".pkt"]]) NAV.pk.querySelector(to).innerHTML = NAV.el.querySelector(from).innerHTML;
  if (groupRadio() && !navGrpTurns) { NAV.pk.querySelector(".pki").innerHTML = NAV.pk.querySelector(".pkd").innerHTML = ""; const t = NAV.pk.querySelector(".pkt"); t.setAttribute("data-noi18n", ""); t.textContent = NAV.gsaid || ""; }   // the last news, for a glance
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && NAV.pk) pocketOff(); });   // keyboard way out
/* the Giro's "Naviga" */
/* Radio Gruppetto (Rick 30/12/2026, lib/group.mjs groupCue): where the friends are, with the turns or without */
const NAV_GRP_KEY = "lr_navgrp"; let navGrpTurns = false, navGrpEvery = "10", navGrpBlack = false;
try { const o = JSON.parse(localStorage.getItem(NAV_GRP_KEY) || "{}"); navGrpTurns = !!o.turns; navGrpBlack = !!o.black; if (WHERE_CHOICES.includes(o.every)) navGrpEvery = o.every; } catch { /* private mode */ }
function groupRide() { return !!(GRP.on && GRP.meta && GRP.meta.track && (!GRP.see || GRP.see.id === GRP.on.id)); }
function groupRadio() { return NAV.radio === "gruppetto" && groupRide(); }
function radioName() { return NAV.radio === "gruppetto" ? "Radio Gruppetto" : NAV.radio === "local" ? "Radio Local" : "Radio Corsa"; }
function radioBack() { if (NAV.radio === "gruppetto") try { NAV.radio = localStorage.getItem(NAV_RADIO_KEY) === "local" ? "local" : "corsa"; } catch { NAV.radio = "corsa"; } }
/* -> true when it spoke */
function groupSpeak(quiet) {
  const o = GRP.on, m = GRP.meta; if (!NAV.voice || !GRP.list.some((f) => f.m === o.m)) return false;      // not on the server yet: nothing to compare
  if (NAV.gc?.id !== o.id) NAV.gc = { id: o.id, st: {} };
  const c = groupCue(NAV.gc.st, { list: GRP.list, meta: m, mine: o.m, me: GRP.pr && GRP.pos ? { ...GRP.pr, la: GRP.pos.lat, lo: GRP.pos.lon, t: Date.now() } : null, now: Date.now(), heard: GRP.heard, every: navGrpEvery === "off" ? Infinity : +navGrpEvery * 60000, quiet });
  if (c) { NAV.gsaid = groupWords(c, LANG); navSpeak(NAV.gsaid, true); if (!NAV.pk) toast(NAV.gsaid, 7000); }
  return !!c;
}
/* the friends on the map of the navigator too, also when it was started elsewhere */
function groupMates() { if (GRP.on && GRP.meta && !GRP.see) groupMarks(groupRows(GRP.list, GRP.meta, 0, Date.now(), GRP.on.m)); }
/* from the card of the group: its track, its radio */
function groupNav() {
  const m = GRP.meta, foot = m.foot ? "hiking-mountain" : "fastbike"; NAV.radio = "gruppetto"; NAV.gc = null; NAV.gsaid = "";
  navStart({ track: m.track, hints: m.hints }, viaStops(m.track, m.cum), foot, true); navDraw(m.track); groupLine(false); groupMarks([]);
  if (GRP.pos) NAV.mk.setLngLat([GRP.pos.lon, GRP.pos.lat]);      // the arrow where I am, before the first fix of the navigator
  navView(true); groupPaint(); radioPick(); setTimeout(groupPaint, 900);
}
function navGiro() { radioBack(); navStart(G.res, routeStops().map((s) => ({ lat: s.lat, lon: s.lon })), G.profile, !!G.res.saved); }
/* where the rider is now: the blue dot if fresh, else one GPS fix (null = no position) */
async function hereNow() {
  if (ME.pos && Date.now() - ME.pos.t < 30000) return { lat: ME.pos.lat, lon: ME.pos.lon };
  if (!navigator.geolocation) return null;
  return new Promise((res) => navigator.geolocation.getCurrentPosition((g) => res({ lat: g.coords.latitude, lon: g.coords.longitude }), () => res(null), { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }));
}
/* route the stops with BRouter and start navigating; the first stop is "here" */
async function navGo(stops) {
  const prof = G.profile || "fastbike";
  const res = await navRoute(stops, prof);
  if (!res) { toast("Percorso non trovato: riprova tra poco"); return; }
  navDraw(res.track);
  navStart(res, stops, prof);
  NAV.own = true;
}
/* "Naviga" to a point (water, bar, a pin): from the blue dot */
async function navTo(dest) {
  toast("Calcolo il percorso…");
  const here = await hereNow();
  if (!here) { toast("Posizione non disponibile: attiva il GPS"); return; }
  if (distKm(here.lat, here.lon, dest.lat, dest.lon) < 0.03) { toast("Sei arrivato"); return; }
  navGo([here, { lat: dest.lat, lon: dest.lon }]);
}
/* "Naviga" on a climb with more sides: which one? (Rick 14/11/2026: to Alino the app took the first side, San
   Giovanni Bianco; he wanted San Pellegrino Terme). The side on the sheet is the first choice, the nearest base
   is marked; one side only -> straight on. */
function navPickSide(c, vs, cur) {
  const here = ME.pos && Date.now() - ME.pos.t < 120000 ? { lat: ME.pos.lat, lon: ME.pos.lon } : null;
  const list = sidesByDistance(vs, here);
  if (list.length < 2) return navClimb(c, cur);
  const ci = vs.indexOf(cur);
  list.sort((a, b) => (b.i === ci) - (a.i === ci));
  const d = openDialog(`<div class="dform sidepick"><div class="dh"><h2>Da quale versante?</h2><button type="button" class="ib" data-close aria-label="Chiudi">${ICON.close}</button></div>
    <p class="note small mu">Ti porto all'inizio del versante scelto e poi su per la sua strada fino in cima.</p>
    <div class="splist">${list.map((x) => { const v = vs[x.i]; return `<button type="button" class="spbtn${x.i === ci ? " cur" : ""}" data-si="${x.i}">
      <b data-noi18n>${esc(x.side)}</b><span>${num(v.distance_km)} km · ${num(v.avgGradient)}% · +${Math.round((v.endElevation || 0) - (v.startElevation || 0))} m</span>
      <small>${[x.km != null ? `<span>inizio a</span> ${num(x.km, x.km < 10 ? 1 : 0)} km <span>da te</span>` : "", x.near ? "<em>il più vicino</em>" : "", x.i === ci ? "<em>quello che stai guardando</em>" : ""].filter(Boolean).join(" · ")}</small></button>`; }).join("")}</div></div>`);
  d.querySelectorAll("[data-si]").forEach((b) => b.addEventListener("click", () => {
    const i = +b.dataset.si; closeDialog();
    if (vs[i] !== cur) { S.side = i; renderClimb(); }   // the sheet shows the side the rider is going up
    navClimb(c, vs[i]);
  }));
}
/* a climb's "Naviga": from the blue dot to the bottom of the chosen side, then up its road to the top
   (a point halfway up keeps BRouter on this side). Already at the bottom: straight up. */
async function navClimb(c, v) {
  const t = (v && v.track) || [];
  if (t.length < 2) { toast("Questo versante non ha il tracciato"); return; }
  toast("Calcolo il percorso…");
  const here = NAVSIM ? null : await hereNow();
  if (!here && !NAVSIM) { toast("Posizione non disponibile: attiva il GPS"); return; }
  const pt = (q) => ({ lat: q[0], lon: q[1] }), base = pt(t[0]), mid = pt(t[Math.floor(t.length / 2)]), top = pt(t[t.length - 1]);
  const far = here && distKm(here.lat, here.lon, base.lat, base.lon) > 0.3;
  navGo([...(far ? [here, base] : [here || base]), mid, top]);
}

/* ------------------------------------------------------------------ oggi */
/* Oggi: where to look (Rick, 18/11): "Vicino a me" (GPS / the live dot) or "Zona della mappa" (what you are exploring) */
const OGW_KEY = "lr_ogwhere";
function ogWhereSaved() { try { return localStorage.getItem(OGW_KEY) === "map" ? "map" : "me"; } catch { return "me"; } }
function ogSetWhere(w) { S.ogW = w; try { localStorage.setItem(OGW_KEY, w); } catch { /* private mode */ } }
function ogHere() {
  const c = map.getCenter(), mapC = { lat: c.lat, lon: c.lng, src: "mappa" };
  if (S.ogW === "map") return Promise.resolve(mapC);
  if (ME.pos && Date.now() - ME.pos.t < 600000) return Promise.resolve({ lat: ME.pos.lat, lon: ME.pos.lon, src: "gps" });
  return new Promise((res) => {
    if (!navigator.geolocation) return res({ ...mapC, nogps: true });
    navigator.geolocation.getCurrentPosition((p) => { saveHere({ lat: p.coords.latitude, lon: p.coords.longitude }); res({ lat: p.coords.latitude, lon: p.coords.longitude, src: "gps" }); }, () => res({ ...mapC, nogps: true }), { timeout: 6000, maximumAge: 600000 });
  });
}
/* the map moved away from the area of the list: a "Cerca in questa zona" pill, like the maps people know */
let ogPill = null;
function ogAreaPill() {
  const show = panel.dataset.mode === "oggi" && S.oggi && S.oggi.here && (() => { const c = map.getCenter(); return distKm(c.lat, c.lng, S.oggi.here.lat, S.oggi.here.lon) > 15; })();
  if (!show) { if (ogPill) { ogPill.remove(); ogPill = null; } return; }
  if (ogPill) return;
  // inside the sheet, under the "where" line: visible with the sheet open or lowered (a floating pill covered the title)
  const w = $("#ogWhere"); if (!w) return;
  ogPill = document.createElement("button"); ogPill.type = "button"; ogPill.className = "ogpill"; ogPill.textContent = "Cerca in questa zona";
  ogPill.addEventListener("click", () => { ogSetWhere("map"); if (ogPill) { ogPill.remove(); ogPill = null; } renderOggi(); });
  w.after(ogPill);
}
map.on("moveend", ogAreaPill);
/* the weekly challenge of the Strava club (data/sfide.json), or a plain invitation when no week is running */
let SFIDE = null;
async function paintClub(sel) {
  if (!SFIDE) SFIDE = await loadSfide().catch(() => ({}));
  const box = $(sel); if (!box) return;
  const s = currentSfida(SFIDE), join = `<a class="btn pri clubgo" href="${esc(CLUB_URL)}" target="_blank" rel="noopener">Entra nel club su Strava</a>`;
  box.innerHTML = s
    ? `<section class="sec club"><h3>Sfida della settimana</h3>
      <p class="note">${esc(s.zona ? s.zona + ": " : "")}tre salite, tre livelli. Scegli la tua e arriva in cima ${esc(entro(s.a))}: conta salire, non il tempo. Posta l'uscita nel club con una foto dalla cima.</p>
      <ol class="lvls">${s.livelli.map((l) => `<li><a href="${esc(climbHash(l.id))}"><span class="lv">${esc(l.livello)}</span><span class="ln"><b>${esc(l.salita)}</b><small>${esc(l.nome)}${l.km ? ` · <span data-noi18n>${esc(num(l.km, 1))} km · ${esc(num(l.pend, 1))}% · ${esc(l.cima)} m</span>` : ""}</small></span></a></li>`).join("")}</ol>
      <p class="note small">Non sei in zona? Scegli una salita dello stesso livello vicino a te, qui in Oggi.</p>${join}</section>`
    : `<section class="sec club"><h3>Il club LocaRide su Strava</h3><p class="note">Ogni lunedì una sfida su tre livelli: conta arrivare in cima, non il tempo.</p>${join}</section>`;
}

async function renderOggi() {
  if (ogPill) { ogPill.remove(); ogPill = null; }
  setMode("oggi");
  const days = ["Oggi", "Domani", "Dopodomani"];
  panel.innerHTML = `<div class="og"><div class="handle"></div><h1>${esc(ogTitle(S.day))}</h1>
    <p class="note" id="ogWhere">Le salite più belle vicino a te, ordinate in base al meteo sul GPM: temporali, pioggia, vento e freddo.</p>
    <div class="seg ogw" role="group" aria-label="Dove cercare"><button type="button" data-w="me" aria-pressed="${S.ogW === "me"}">Vicino a me</button><button type="button" data-w="map" aria-pressed="${S.ogW === "map"}">Zona della mappa</button></div>
    <div class="days" role="group" aria-label="Giorno">${days.map((d, i) => `<button type="button" data-day="${i}" aria-pressed="${i === S.day}">${d}</button>`).join("")}</div>
    <div class="ogd"><span class="ogl">Difficoltà</span><b id="ogRV" data-noi18n>${esc(rangeText(S.ogR))}</b>
      <div class="dual" id="ogDual" style="--a:${S.ogR.min};--b:${S.ogR.max}">
        <input id="ogMin" type="range" min="1" max="10" step="1" value="${esc(S.ogR.min)}" aria-label="Difficoltà minima">
        <input id="ogMax" type="range" min="1" max="10" step="1" value="${esc(S.ogR.max)}" aria-label="Difficoltà massima"></div></div>
    <div id="ogList" class="loading">Cerco le salite intorno a te…</div><div id="ogShut"></div><div id="ogClub"></div>
    <p class="note small"><a href="#/eventi">Granfondo, bike day e strade chiuse: apri Eventi</a></p>
    <p class="note small"><a href="#/giri">Non sai dove andare? Giri consigliati per la stagione</a></p></div>`;
  panel.querySelectorAll("[data-day]").forEach((b) => b.addEventListener("click", () => { S.day = +b.dataset.day; if (S.oggi) paintOggi(); else renderOggi(); }));
  panel.querySelectorAll(".ogw [data-w]").forEach((b) => b.addEventListener("click", () => { if (b.dataset.w !== S.ogW) { ogSetWhere(b.dataset.w); S.oggi = null; renderOggi(); } }));
  ogRangeUi();
  paintClub("#ogClub");
  const here = await ogHere();
  await indexAt(here.lat, here.lon);
  { const ow = $("#ogWhere"); if (ow) ow.textContent = here.src === "gps" ? "Entro 60 km da te, ordinate in base al meteo sul GPM." : (here.nogps ? "Posizione non disponibile: intorno al centro della mappa" : "Intorno al centro della mappa") + ", ordinate in base al meteo sul GPM."; }
  if (panel.dataset.mode !== "oggi") return;   // the rider moved on while we waited for the GPS
  await wcReady;
  const today = isoDay(new Date()), shut = [];
  const open = (cs) => cs.filter((c) => { const p = closureFor(WC, c.lat, c.lon); if (p && blocked(p, today)) { if (!shut.some((x) => x.p === p)) shut.push({ p, id: c.id }); return false; } return true; }).slice(0, 12);
  let list = open(nearby(here.lat, here.lon, 60, 40, S.ogR.min, S.ogR.max));
  if (list.length < 4) list = open(nearby(here.lat, here.lon, 120, 40, S.ogR.min, S.ogR.max));
  const os = $("#ogShut"); if (os) os.innerHTML = ogShutHtml(shut);
  if (!list.length) { $("#ogList").textContent = "Nessuna salita con questa difficoltà entro 120 km: allarga l'intervallo di difficoltà o sposta la mappa e tocca «Cerca in questa zona»."; return; }
  try {
    const hs = await fetchForecast(list.map((c) => ({ lat: c.lat, lon: c.lon, ele: c.elevation })), 3);
    S.oggi = { here, list, hs };
  } catch { const ol = $("#ogList"); if (ol) ol.textContent = "Meteo non disponibile ora. Riprova tra poco."; return; }
  if (panel.dataset.mode === "oggi") paintOggi();
}
/* the two thumbs of the difficulty slider: two range inputs on one track (the fill between them is CSS,
   from --a/--b). Moving one past the other pushes it along. When both sit on 10 the minimum goes on top,
   otherwise the maximum: the thumb on top can always move. The list reloads when a thumb is let go. */
function ogRangeUi() {
  const lo = $("#ogMin"), hi = $("#ogMax"), dual = $("#ogDual");
  let r = S.ogR;
  const show = () => {
    lo.value = String(r.min); hi.value = String(r.max);
    dual.style.setProperty("--a", r.min); dual.style.setProperty("--b", r.max);
    dual.classList.toggle("lotop", r.min === r.max && r.max === DIFF_HI);
    $("#ogRV").textContent = rangeText(r);
  };
  const commit = () => {
    if (r.min === S.ogR.min && r.max === S.ogR.max) return;
    S.ogR = r;
    try { localStorage.setItem("lr_ogmin", String(r.min)); localStorage.setItem("lr_ogmax", String(r.max)); } catch { /* private mode */ }
    S.oggi = null; renderOggi();
  };
  lo.addEventListener("input", () => { r = moveRange(r, "min", lo.value); show(); });
  hi.addEventListener("input", () => { r = moveRange(r, "max", hi.value); show(); });
  lo.addEventListener("change", commit); hi.addEventListener("change", commit);
  show();
}
/* ------------------------------------------------------------------ giri consigliati (Rick 28/11/2026)
   Ready-made rides from tourist boards, classics and Rick's own, traced by our router (scripts/build_giri.mjs):
   filtered by the season (from the 2016-2025 climate at the highest point) and by level, nearest first.
   "Apri nel Giro" loads the stops in the route builder: road book, gears, water, bars and weather are there. #/giri */
let GIRI = null;
async function renderGiri() {
  setMode("giri");
  panel.innerHTML = `<div class="og evp"><div class="handle"></div><h1>${esc(tr("Giri consigliati"))}</h1>
    <p class="note">Giri già tracciati e adatti alla stagione. Aprine uno nel Giro: trovi road book, rapporti, acqua e meteo.</p>
    <div class="seg ogw" role="group" aria-label="Dove cercare"><button type="button" data-w="me" aria-pressed="${S.ogW === "me"}">Vicino a me</button><button type="button" data-w="map" aria-pressed="${S.ogW === "map"}">Zona della mappa</button></div>
    <p class="note small" id="giriWhere"></p>
    <div class="days gscroll" role="group" aria-label="Stagione">${STAGIONI.map(([k, l]) => `<button type="button" data-gs="${k}" aria-pressed="${k === S.giriS}">${l}</button>`).join("")}</div>
    <div class="days gscroll" role="group" aria-label="Livello">${GIRI_LIVELLI.map(([k, l]) => `<button type="button" data-gl="${k}" aria-pressed="${k === S.giriL}">${l}</button>`).join("")}</div>
    <div id="giriList" class="loading">Carico i giri…</div>
    <p class="note small">Fatto un giro? Postalo nel <a href="${CLUB_URL}" target="_blank" rel="noopener">club LocaRide su Strava</a>: ogni lunedì c'è una sfida nuova.</p></div>`;
  const pick = (attr, key) => panel.querySelectorAll(`[${attr}]`).forEach((b) => b.addEventListener("click", () => {
    S[key] = b.getAttribute(attr); S.giriN = GIRI_PAGE;
    panel.querySelectorAll(`[${attr}]`).forEach((x) => x.setAttribute("aria-pressed", String(x === b))); paintGiri();
  }));
  pick("data-gs", "giriS"); pick("data-gl", "giriL");
  // where: the same choice as Oggi (Rick 29/11/2026) - near me (GPS) or the area of the map
  panel.querySelectorAll(".ogw [data-w]").forEach((b) => b.addEventListener("click", () => { if (b.dataset.w !== S.ogW) { ogSetWhere(b.dataset.w); renderGiri(); } }));
  const [list, here] = await Promise.all([GIRI ? GIRI : loadGiri().catch(() => []), ogHere()]);
  GIRI = list; S.giriHere = here;
  if (panel.dataset.mode === "giri") paintGiri();
}
/* with "Zona della mappa" the list follows the map */
map.on("moveend", () => { if (panel.dataset.mode !== "giri" || S.ogW !== "map") return; const c = map.getCenter(); S.giriHere = { lat: c.lat, lon: c.lng, src: "mappa" }; paintGiri(); });
function paintGiri() {
  const box = $("#giriList"); if (!box || panel.dataset.mode !== "giri") return;
  box.className = "";
  if (!GIRI || !GIRI.length) { box.innerHTML = `<p class="note">I giri consigliati sono in preparazione: torna tra poco.</p>`; return; }
  const c = map.getCenter(), here = S.giriHere || { lat: c.lat, lon: c.lng, src: "mappa" };
  const w = $("#giriWhere"); if (w) w.textContent = here.src === "gps" ? "Dal più vicino a te." : here.nogps ? "Posizione non disponibile: dal più vicino al centro della mappa." : "Dal più vicino al centro della mappa.";
  const rows = pickGiri(GIRI, { stagione: S.giriS, livello: S.giriL, here, dist: (a, b) => distKm(a.lat, a.lon, b.lat, b.lon) });
  if (!rows.length) { box.innerHTML = `<p class="note">Nessun giro per questa stagione e questo livello. Prova un altro filtro.</p>`; return; }
  box.innerHTML = rows.slice(0, S.giriN).map(giroCard).join("")
    + (rows.length > S.giriN ? `<button type="button" class="btn" id="giriMore">Mostra altri giri</button>` : "");
  const more = $("#giriMore"); if (more) more.addEventListener("click", () => { S.giriN += GIRI_PAGE; paintGiri(); });
}
function giroCard({ g, km }) {
  const k = g.calcolo, sea = k.stagioni[S.giriS], runs = monthRuns(k.mesi);
  const months = runs.length === 1 && runs[0][0] === 0 && runs[0][1] === 11 ? `<span>tutto l'anno</span>` : `<span data-noi18n>${esc(goodMonthsText(k.mesi, MONTHS.map((m) => m.toLowerCase())))}</span>`;
  const src = g.fonte.url ? `<a href="${esc(g.fonte.url)}" target="_blank" rel="noopener">${esc(g.fonte.nome)}</a>` : esc(g.fonte.nome);
  return `<article class="evk gk">
    <div class="evd"><b>${num(k.km, 0)}</b><span>km</span></div>
    <div class="evb"><div class="evh">${k.livello ? `<span class="pill lv lv-${esc(k.livello)}">${esc(k.livello)}</span>` : ""}${g.tipo === "gravel" ? `<span class="pill na">Gravel</span>` : ""}<small>${g.regione ? `<span data-noi18n>${esc(g.regione)}</span> · ` : ""}<span data-noi18n>${esc(fmtDist(km, LANG))}</span> <span>da qui</span></small></div>
      <h3 data-noi18n>${esc(g.nome)}</h3>
      <p class="gks"><b data-noi18n>+${esc(num(k.disl, 0))} m</b><span>dislivello</span>${k.quota_max ? `<b data-noi18n>${esc(num(k.quota_max, 0))} m</b><span>quota max</span>` : ""}</p>
      ${runs.length ? `<p class="small"><span>Periodo migliore</span>: ${months}${sea === "buona" ? ` <span class="pill warn">in ${esc(S.giriS)} solo in parte</span>` : ""}</p>` : ""}
      <div class="gkf"><a class="btn evu" href="${esc(giroHash(g))}">Apri nel Giro</a><small class="mu"><span>Fonte</span>: <span data-noi18n>${src}</span></small></div></div></article>`;
}
/* ------------------------------------------------------------------ eventi (Rick 12/11/2026)
   Granfondo, bike days, closed roads and races on the climbs (data/road_events.json, each with its official
   site): a calendar by month, a filter, the climbs of each event. Oggi keeps only the weather. */
const EV_TABS = [["tutti", "Tutti"], ["granfondo", "Granfondo"], ["randonnee", "Randonnée"], ["chiuse", "Strade chiuse ai veicoli"], ["corse", "Gare professionistiche"], ["altri", "Altri eventi"]];
const NEAR_EV_KM = 150;
/* one: the event a search result (or a link) asks for: its card is brought into view and marked */
/* the map of the events: on the computer the one beside the list, on the phone the same one moved into a box on top of it.
   EVM.evs = the events now in the list, EVM.one = the one chosen (its climbs are drawn with their names) */
const EV_COLOR = { pro: "#FF7A59", ride: "#C8F560", free: "#5CC8FF" }, EVM = { evs: [], one: null, cl: () => null };
function evMap() {
  if (!map.getSource("evs")) return;
  const on = panel.dataset.mode === "eventi", d = EVM.one;
  for (const id of ["c-dot", "c-glow", "c-lab"]) if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", on ? "none" : "visible");
  map.getSource("evs").setData(on && !d ? { type: "FeatureCollection", features: eventFeatures(EVM.evs, EVM.cl) } : EMPTY);
  map.getSource("ev-cl").setData(on && d ? { type: "FeatureCollection", features: d.climbs.map(EVM.cl).filter(Boolean).map((c) => ({ type: "Feature", properties: { name: c.name }, geometry: { type: "Point", coordinates: [c.lon, c.lat] } })) } : EMPTY);
}
/* q: how much of the far ends to leave out (one event in Mallorca must not shrink the Alps) */
function evFit(pts, q, ms) {
  if (!pts.length) return;
  const at = (k, a) => { const v = pts.map((p) => p[k]).sort((x, y) => x - y); return v[Math.round(a * (v.length - 1))]; };
  const boxed = mapEl.classList.contains("boxed");
  map.fitBounds([[at("lon", q), at("lat", q)], [at("lon", 1 - q), at("lat", 1 - q)]], { padding: boxed ? (EVM.one ? 72 : 44) : { top: 110, bottom: 90, left: 520, right: 150 }, maxZoom: 11, pitch: 0, bearing: 0, duration: ms });
}
function evAll(ms = 700) { EVM.one = null; evMap(); evFit(EVM.evs.map((e) => eventPoint(e, EVM.cl)).filter(Boolean), 0.08, ms); evSel([]); }
function evPick(e) { EVM.one = e; evMap(); evFit(e.climbs.map(EVM.cl).filter(Boolean), 0, 900); evSel([e]); }
async function evTap(f) {
  const of = (x) => EVM.evs.find((e) => e.id === x.properties.id);
  if (!f.properties.cluster) { const e = of(f); return e && evPick(e); }
  const src = map.getSource("evs"), z = await src.getClusterExpansionZoom(f.properties.cluster_id), some = await src.getClusterLeaves(f.properties.cluster_id, 40, 0);
  map.easeTo({ center: f.geometry.coordinates, zoom: Math.min(z, 12), duration: 600 });
  if (z > 11 || some.length <= 4) evSel(some.map(of).filter(Boolean).sort((a, b) => a.date.localeCompare(b.date)));
}
/* under the map: the events touched, short; one alone also says where to read more */
function evSel(list) {
  const box = $("#evSel"); if (!box) return;
  box.hidden = !list.length;
  box.innerHTML = list.map((e) => { const one = list.length === 1; return `<div class="evs1"><i style="background:${EV_COLOR[eventGroup(e)]}"></i><div><b data-noi18n>${esc(e.name)}</b><small data-noi18n>${esc(evWhen(e))}</small>
    ${one ? `<div class="evgo">${e.page ? `<a class="btn pri" href="/eventi/${esc(e.page)}/">Le salite da pedalare</a><button type="button" class="btn" data-evshare="${esc(e.id)}">Condividi</button>` : ""}<button type="button" class="btn" data-evgo="${esc(e.id)}">Vedi nell'elenco</button><button type="button" class="btn" data-evall>Tutti gli eventi</button></div>` : ""}</div>${one ? "" : `<button type="button" class="ib sm" data-evone="${esc(e.id)}" aria-label="Scegli"><span aria-hidden="true">›</span></button>`}</div>`; }).join("");
  box.querySelectorAll("[data-evgo]").forEach((b) => b.addEventListener("click", () => evCardHit(b.dataset.evgo)));
  box.querySelectorAll("[data-evone]").forEach((b) => b.addEventListener("click", () => evPick(EVM.evs.find((e) => e.id === b.dataset.evone))));
  box.querySelectorAll("[data-evall]").forEach((b) => b.addEventListener("click", () => evAll()));
  wireEvShare(box);
}
/* the address of the event's own page: whoever gets it reads it without the app (Rick 02/01/2027) */
function wireEvShare(box) { box.querySelectorAll("[data-evshare]").forEach((b) => b.addEventListener("click", () => { const e = EVM.evs.find((x) => x.id === b.dataset.evshare); if (e) shareLink(e.name + " · LocaRide", `${location.origin}/eventi/${e.page}/`); })); }
function evCardHit(id) {
  const card = [...panel.querySelectorAll("[data-ev]")].find((x) => x.dataset.ev === id); if (!card) return;
  panel.querySelectorAll(".evk.hit").forEach((x) => x.classList.remove("hit"));
  card.classList.add("hit"); card.scrollIntoView({ block: "center" });
}
async function renderEventi(one = "") {
  setMode("eventi");
  if (one) { S.evf = "tutti"; S.evNear = false; }
  panel.innerHTML = `<div class="og evp"><div class="handle"></div><h1>${esc(tr("Eventi"))}</h1>
    <div class="evmap"><div class="mapbox" id="mapBox"></div>
      <p class="evleg"><span><i style="background:${EV_COLOR.pro}"></i>Gare professionistiche</span><span><i style="background:${EV_COLOR.ride}"></i>Da pedalare</span><span><i style="background:${EV_COLOR.free}"></i>Strade senza auto</span></p>
      <div id="evSel" aria-live="polite" hidden></div></div>
    <p class="note">In ordine di data, dal prossimo in calendario. Tocca una salita per aprirla.</p>
    <div class="days evf" role="group" aria-label="Filtro">${EV_TABS.map(([k, l]) => `<button type="button" data-evf="${k}" aria-pressed="${k === S.evf}">${l}</button>`).join("")}</div>
    <button type="button" class="evn" id="evNear" aria-pressed="${!!S.evNear}">Solo entro 150 km da me</button>
    <div id="evList" class="loading">Carico gli eventi…</div></div>`;
  panel.querySelectorAll("[data-evf]").forEach((b) => b.addEventListener("click", () => {
    S.evf = b.dataset.evf; panel.querySelectorAll("[data-evf]").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); paintEventi();
  }));
  $("#evNear").addEventListener("click", (e) => { S.evNear = !S.evNear; e.currentTarget.setAttribute("aria-pressed", String(S.evNear)); paintEventi(); });
  if (!DESKTOP()) mapToBox();
  await Promise.all([loadIndex(), evReady, wcReady]);
  if (panel.dataset.mode !== "eventi") return;
  await paintEventi(!!one);
  const ev = one && EVM.evs.find((e) => e.id === one);
  if (ev) { evPick(ev); panel.scrollTop = 0; }
}
async function paintEventi(still = false) {
  const st = await loadIndex(), cl = (id) => st.byId.get(String(id)) || null;
  let evs = upcoming(EV, isoDay(new Date()), 730).filter(EVENT_FILTERS[S.evf] || EVENT_FILTERS.tutti), km = new Map();
  if (S.evNear) {
    const box = $("#evList"); if (box) { box.className = "loading"; box.textContent = "Cerco la tua posizione…"; }
    const c = map.getCenter(), here = (await hereNow()) || { lat: c.lat, lon: c.lng };
    for (const e of evs) { const d = eventKm(e, here, cl, distKm); if (d != null) km.set(e.id, d); }
    evs = evs.filter((e) => km.has(e.id) && km.get(e.id) <= NEAR_EV_KM);      // the order stays by date
  }
  const box = $("#evList"); if (!box || panel.dataset.mode !== "eventi") return;
  EVM.evs = evs; EVM.cl = cl; EVM.one = null; if (still) evMap(); else evAll(mapLoaded ? 700 : 0);
  box.className = "";
  if (!evs.length) { box.innerHTML = `<p class="note">${S.evNear ? "Nessun evento entro 150 km da te." : "Nessun evento in programma."}</p>`; return; }
  box.innerHTML = byMonth(evs).map((g) => `<h3 class="evm" data-noi18n>${esc(monthName(g.month))}</h3>` + g.events.map((e) => evCard(e, cl, km.get(e.id))).join("")).join("");
  wireEvShare(box);
}
function monthName(ym) {
  const [y, m] = ym.split("-").map(Number), s = new Date(y, m - 1, 1).toLocaleDateString(LOC, { month: "long", year: "numeric" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function evCard(e, cl, km) {
  const t = EVENT_TYPES[e.type], [y, m, d] = e.date.split("-").map(Number), dt = new Date(y, m - 1, d);
  const wd = dt.toLocaleDateString(LOC, { weekday: "short" }), mo = dt.toLocaleDateString(LOC, { month: "short" });
  const end = e.end && e.end !== e.date ? e.end.split("-").map(Number) : null;
  const chips = (e.climbs || []).map(cl).filter(Boolean)
    .map((c) => `<a class="evc" href="${esc(climbHash(c.id))}"><span data-noi18n>${esc(c.name)}</span>${shutTag(c, e.date)}</a>`).join("");
  return `<article class="evk" data-ev="${esc(e.id)}">
    <div class="evd"><b>${d}</b><span data-noi18n>${esc(wd)}</span><small data-noi18n>${esc(mo)}</small></div>
    <div class="evb"><div class="evh"><span class="pill ${t.tone}">${esc(t.label)}</span>${end ? `<small><span>fino al</span> ${end[2]}/${end[1]}</small>` : ""}${km != null ? `<small>${esc(fmtDist(km, LANG))}</small>` : ""}</div>
      <h3 data-noi18n>${esc(e.name)}</h3>
      ${e.where || e.hours ? `<p class="mu small" data-noi18n>${esc([e.where, e.hours].filter(Boolean).join(" · "))}</p>` : ""}
      ${chips ? `<div class="evcs">${chips}</div>` : ""}
      ${e.note ? `<p class="small">${esc(e.note)}</p>` : ""}
      <div class="evgo">${e.page ? `<a class="btn pri" href="/eventi/${esc(e.page)}/">Le salite da pedalare</a><button type="button" class="btn" data-evshare="${esc(e.id)}">Condividi</button>` : ""}${e.url ? `<a class="btn" href="${esc(e.url)}" target="_blank" rel="noopener">${e.type === "gara" ? "Fonte" : "Sito ufficiale"}</a>` : ""}</div></div></article>`;
}
function paintOggi() {
  const { here, list, hs } = S.oggi;
  // a pass in its usual closing/reopening window stays in the list, tagged and after the open ones
  const day = isoDay(new Date(Date.now() + S.day * 864e5));
  const rows = list.map((c, i) => {
    const v = dayVerdict(hs[i] || {}, S.day), p = closureFor(WC, c.lat, c.lon), wc = p ? closureInfo(p, day, LANG) : null;
    const maybe = !!(wc && wc.state);
    return { c, v, maybe, score: v.score - (maybe ? 150 : 0) };
  }).sort((a, b) => b.score - a.score || (b.c.difficulty || 0) - (a.c.difficulty || 0));
  const w = $("#ogWhere"); if (w) w.textContent = (here.src === "gps" ? "Entro 60 km da te" : here.nogps ? "Posizione non disponibile: intorno al centro della mappa" : "Intorno al centro della mappa") + ", ordinate in base al meteo sul GPM.";
  panel.querySelectorAll("[data-day]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.day === S.day)));
  const h1 = panel.querySelector("h1"); if (h1) h1.textContent = ogTitle(S.day);
  $("#ogList").className = "";
  $("#ogList").innerHTML = rows.map((r, i) => `<a class="row" href="${esc(climbHash(r.c.id))}" style="text-decoration:none;color:inherit">
      <span class="n">${String(i + 1).padStart(2, "0")}</span>
      <span class="t">${esc(r.c.name)}<small>${r.c.elevation ? esc(r.c.elevation) + " m · " : ""}difficoltà ${esc(r.c.difficulty || "–")}/10</small></span>
      <span class="pill ${r.v.tone}">${esc(r.v.label)}</span>${shutTag(r.c, day)}${r.v.cells.length ? `<div class="hw">${hoursHtml(r.v)}</div>` : ""}</a>`).join("");
}
/* Oggi: the passes left out because they are closed for the winter (data/winter_closures.json) */
function ogShutHtml(shut) {
  return shut && shut.length ? `<p class="note small wcshut"><b>Chiusi per l'inverno, non in lista:</b> <span data-noi18n>${shut.slice(0, 8).map((x) => `<a href="${esc(climbHash(x.id))}">${esc(x.p.name)}</a>`).join(", ")}${shut.length > 8 ? "…" : ""}</span></p>` : "";
}

/* ------------------------------------------------------------------ profilo (+ diario)
   One place for the account: who you are (or "Accedi"), your climbs, your rides, your proposals,
   then the settings that used to be scattered (language, W/kg, the app on the phone). #/diario
   (old links, the manifest shortcut of the first release) opens the same page. */
function avatarHtml(u, cls = "av") {
  const n = (u && (u.displayName || u.email)) || "";
  return u && u.photoURL ? `<img class="${cls}" src="${esc(u.photoURL)}" alt="" referrerpolicy="no-referrer">` : `<span class="${cls} ini">${esc((n.trim()[0] || "?").toUpperCase())}</span>`;
}
function paintTabAvatar(u) {
  const t = $("#tabav"); if (!t) return;
  if (!t.dataset.icon) t.dataset.icon = t.innerHTML;
  t.innerHTML = u ? avatarHtml(u, "tav") : t.dataset.icon;
  t.classList.toggle("in", !!u);
}
function settingsHtml(u) {
  return `<section class="hsec" id="setSec"><h2>Impostazioni</h2>
    <div class="setrow"><span>Lingua</span><div class="seg" role="group" aria-label="Lingua"><button type="button" data-lang="it" aria-pressed="${LANG === "it"}">Italiano</button><button type="button" data-lang="en" aria-pressed="${LANG === "en"}">English</button><button type="button" data-lang="es" aria-pressed="${LANG === "es"}">Español</button></div></div>
    ${u ? `<div class="setrow"><span data-noi18n>${esc(u.email || "")}</span><button type="button" class="linkbtn" id="logout">Esci</button></div>` : ""}
    <p class="note small"><a href="privacy.html">Privacy</a> · niente pubblicità, visite contate senza cookie · <a href="mailto:privacy@locaride.app">privacy@locaride.app</a></p>
    <p class="note small"><a href="https://github.com/EbbeneTriglav/LocaClimb" target="_blank" rel="noopener">Codice sorgente</a> · licenza AGPL-3.0</p>
    <p class="note small">Protetto da reCAPTCHA: valgono la <a href="https://policies.google.com/privacy" rel="noopener">Privacy</a> e i <a href="https://policies.google.com/terms" rel="noopener">Termini</a> di Google.</p>
  </section>`;
}
function wireSettings() {
  document.querySelectorAll("#setSec [data-lang]").forEach((b) => b.addEventListener("click", () => { if (b.dataset.lang !== LANG) { setLang(b.dataset.lang); location.reload(); } }));
  const out = $("#logout");
  if (out) out.addEventListener("click", async () => { try { await signOut(); } catch { /* ignore */ } S.user = null; paintTabAvatar(null); renderDiario(); });
}
/* a whole page like the start page (Rick 29/12/2026): who you are, your bike, where it takes you, your climbs, rides, level.
   The bike and "Dove ti porta" work without an account too: they live on this device. */
async function renderDiario() {
  setMode("diario");
  panel.innerHTML = `<div class="hm pro"><header class="hero" id="who"><p class="wait">Controllo l'accesso…</p></header><section class="probike" id="proBike"></section><div class="hbody" id="diBody"></div></div>`;
  const body = $("#diBody"), who = $("#who");
  paintProBike();
  await new Promise((r) => (document.readyState === "complete" ? r() : addEventListener("load", r, { once: true })));
  const u = await currentUser();
  paintTabAvatar(u);
  if (!who.isConnected) return;                               // the user left the tab, or a newer render replaced this one
  const reach = `<section class="hsec" id="reach"></section>`;
  if (!u) {
    who.innerHTML = `<div class="hsay"><h1>${{ en: "Join LocaRide", es: "Únete a LocaRide" }[LANG] || "Entra in LocaRide"}</h1>
      <p>Con un account ritrovi le salite che hai fatto davvero con i tuoi tempi, salvi i giri, voti le salite e ne proponi di nuove. Gratis.</p></div>
      <div class="proin"><button type="button" class="btn pri" id="login">Accedi o crea un account</button></div>`;
    body.innerHTML = `${reach}<div class="pcol"><div id="diClub"></div>${settingsHtml(null)}${installSec()}</div>`;
    $("#login").addEventListener("click", () => openAccount(() => renderDiario()));
    wireSettings(); wireInstallSec(); paintClub("#diClub"); paintReach();
    return;
  }
  await syncBike(u);
  if (!who.isConnected) return;
  paintProBike();
  who.innerHTML = `<div class="prome">${avatarHtml(u, "pav")}<div><h1>${esc(u.displayName || (u.email || "").split("@")[0])}</h1><p id="proLv"></p></div></div><div class="pronum" id="proNum"></div>`;
  body.innerHTML = `<div class="pcol"><section class="hsec" id="mine"><h2>Le tue salite</h2><p class="hsub">Carico…</p></section>
      <section class="hsec" id="rides"><h2>I tuoi giri</h2><p class="hsub">Carico…</p></section>
      <section class="hsec" id="trips"><h2>I tuoi CicloViaggi</h2><p class="hsub">Carico…</p></section></div>
    <div class="pcol"><section class="hsec" id="pubp"></section>${reach}<section class="hsec prolev" id="props"><p class="hsub">Carico…</p></section>
      <section class="hsec" id="queue" hidden></section><div id="diClub"></div>${settingsHtml(u)}${installSec()}</div>`;
  fillRides(u); fillTrips(u); fillProposals(u); const pub = fillPerson(u); wireSettings(); wireInstallSec(); paintClub("#diClub"); paintReach();
  let list;
  try { list = await loadClimbs(u.uid); } catch { const m = $("#mine"); if (m) m.innerHTML = `<h2>Le tue salite</h2><p class="hsub">Non riesco a leggere le tue salite ora.</p>`; return; }
  pub.then((p) => { if (p) syncPerson(u, p, list); });
  if (!$("#mine")) return;
  const cards = new Map((await loadCards().catch(() => [])).map((c) => [c.id, c])), s = diaryStats(list);
  if (!$("#mine")) return;
  list.sort((a, b) => String(b.lastAt || "").localeCompare(String(a.lastAt || "")));
  if (list.length) $("#proNum").innerHTML = `<div><b data-noi18n>${s.climbs}</b><span>${s.climbs === 1 ? "salita fatta" : "salite fatte"}</span></div><div><b data-noi18n>${s.efforts}</b><span>volte in cima</span></div>${s.top && s.top.elevation ? `<div><b data-noi18n>${esc(s.top.elevation)} m</b><span>la più alta</span></div>` : ""}`;
  paintMine(list, cards, 6);
}
function paintMine(list, cards, n) {
  const el = $("#mine"); if (!el) return;
  el.innerHTML = `<h2>Le tue salite</h2>
    ${list.length ? `<div class="hlist">${list.slice(0, n).map((d) => mineRow(d, cards.get(String(d.passId)))).join("")}${list.length > n ? `<button type="button" class="hmore linkbtn" id="mineAll">Tutte e ${list.length}</button>` : ""}</div>` : `<p class="hsub">Ancora nessuna. Carica i tuoi giri: un GPX o FIT, oppure lo zip dell'export completo di Strava o Garmin Connect.</p>`}
    <button type="button" class="btn pri" id="importBtn">Carica i tuoi giri</button>
    <details class="gtab"><summary>Quali file vanno bene</summary><p class="note small">GPX, FIT o TCX, anche più file insieme, oppure lo <b>zip dell'export completo</b> di Strava (Impostazioni → Il mio account → Scarica i tuoi dati) o di Garmin Connect (Esporta dati): così entra tutto lo storico con i tempi. I file restano sul tuo dispositivo.</p></details>`;
  const all = $("#mineAll"); if (all) all.addEventListener("click", () => paintMine(list, cards, Infinity));
  $("#importBtn").addEventListener("click", () => { window.LRC_V2.onSaved = () => { if (/^#\/(profilo|diario)/.test(location.hash || "")) renderDiario(); }; window.gcPick(); });
}
function mineRow(d, card) {
  const b = bestOf(d), n = (d.efforts && d.efforts.length) || (d.dates || []).length || 1;
  return `<a class="hrow" href="${esc(climbHash(d.passId))}"><span class="ht"><b data-noi18n>${esc(d.name)}</b><small>${d.elevation ? `<span data-noi18n>${esc(d.elevation)} m</span> · ` : ""}<span>${n === 1 ? "1 volta" : n + " volte"}</span></small></span>
    ${card ? `<svg class="mini" width="80" height="40" viewBox="0 0 80 40" aria-hidden="true">${miniProfile(card)}</svg>` : "<span></span>"}<span class="mt" data-noi18n>${b ? esc(dur(b.sec)) : ""}</span></a>`;
}
/* the bike on the profile: metres for each turn of the pedals, ring by ring, from the easiest gear to the longest */
function paintProBike() {
  const el = $("#proBike"); if (!el) return;
  const saved = !!myBike(), b = bikeOr(), g = gearRange(b), max = g.high.dev, x = (d) => (d / max * 100).toFixed(1);
  el.innerHTML = `<div class="pbt"><h2>La tua bici</h2><p>${saved ? bikeLine(b) : "Dicci corone e cassetta: ti diciamo come vai su ogni salita."}</p>
      <div class="bbig"><b data-noi18n>${num(g.low.dev, 2)} m</b><span>a ogni pedalata col rapporto più agile, <span data-noi18n>${g.low.f}×${g.low.r}</span></span></div>
      <button type="button" class="btn" id="proBikeBtn">${saved ? "Cambia bici" : "Metti la tua bici"}</button>${saved ? "" : `<p class="small">Questo è un esempio: 50/34 con cassetta 11-30.</p>`}</div>
    <div class="pbars" role="img" aria-label="Metri a ogni pedalata, corona per corona">${[...g.rings].reverse().map((r, i) => `<div><i class="r${i}" style="margin-left:${x(r.from)}%;width:${(x(r.to) - x(r.from)).toFixed(1)}%"><span>corona</span> <span data-noi18n>&nbsp;${r.f}</span></i></div>`).join("")}
      <div class="pax" data-noi18n><span>0</span><b style="left:${x(g.low.dev)}%">${num(g.low.dev, 2)}</b><span>${num(g.high.dev, 2)} m</span></div></div>`;
  $("#proBikeBtn").addEventListener("click", () => bikeDialog(() => { paintProBike(); paintReach(); }));
}
/* "Dove ti porta": cadence in the easiest gear on the hardest km of four climbs everybody knows */
const REACH = [["osm-853678264", "Da Bellagio"], ["stelvio", "Da Prato allo Stelvio"], ["mortirolo", "Da Mazzo di Valtellina"], ["zoncolan", "Da Ovaro"]];
async function paintReach() {
  const el = $("#reach"); if (!el) return;
  const b = bikeOr(), low = gearRange(b).low;
  if (!el.firstElementChild) {
    el.innerHTML = `<h2>Dove ti porta</h2><p class="hsub" id="reachSub"></p><div class="hlist"><p class="hsub">Carico…</p></div><label class="gw"><span>I tuoi watt per chilo</span> <b id="prW" data-noi18n>${num(myWkg() || 3)}</b><input type="range" id="prR" min="1.5" max="6" step="0.1" value="${myWkg() || 3}"></label>`;
    $("#prR").addEventListener("input", (e) => { try { localStorage.setItem(WKG_KEY, String(+e.target.value)); } catch { /* private mode */ } $("#prW").textContent = num(+e.target.value); paintReach(); });
  }
  const w = myWkg() || 3, rows = [];
  $("#reachSub").innerHTML = `<span>Pedalate al minuto nel chilometro più duro, col</span> <span data-noi18n>${low.f}×${low.r}</span>`;
  try { await loadIndex(); } catch { return; }
  for (const [id, side] of REACH) {
    const c = await getClimb(id).catch(() => null), v = c && (c.versanti || []).find((k) => k.side === side), y = v && climbInGear(v, w, low.dev, { kind: b.kind });
    if (y) rows.push({ c, side, y });
  }
  const box = $("#reach .hlist"); if (!box || w !== (myWkg() || 3)) return;      // a newer position of the slider is on its way
  box.innerHTML = rows.map(({ c, side, y }) => `<a class="hrow rr" href="${esc(climbHash(c.id))}?da=${esc(encodeURIComponent(side))}"><span class="ht"><b data-noi18n>${esc(c.name)}</b><small>${esc(side)}</small></span><span class="rw ${y.band}">${{ ok: "giri bene", mid: "dura, ci stai", low: "molto dura" }[y.band]}</span><b class="rn" data-noi18n>${y.hard.rpm}</b></a>`).join("");
}
let _idx = null;
function loadIndexSync(id) { if (!_idx) loadIndex().then((s) => { _idx = s; }); return _idx ? _idx.byId.get(String(id)) : null; }
loadIndex().then((s) => { _idx = s; });

/* ------------------------------------------------------------------ il tuo giro (route builder) */
const GIRO_KEY = "lr_v2_giro";
const G = { stops: [], sport: "bici", profile: "fastbike", res: null, side: null, rp: null, risk: [], eta: null, on: [], markers: [], seq: 0, err: "", day: 0, start: "08:00", wx: null, water: null };
try { const o = JSON.parse(localStorage.getItem(GIRO_KEY) || "null"); if (o && Array.isArray(o.stops)) { G.stops = o.stops.slice(0, MAX_STOPS); G.profile = o.profile || G.profile; G.sport = sportOf(o.sport).k; G.t = +o.t || 0; G.old = G.stops.length > 0 && rideIsOld(G.t); if (o.gpx && o.gpx.track) { G.gpx = o.gpx; G.title = o.gpx.name || ""; } } } catch { /* private mode */ }
function giroOn() { return panel.dataset.mode === "giro"; }
function saveGiro() {
  if (!G.keep) try { localStorage.setItem(GIRO_KEY, JSON.stringify({ stops: G.stops, profile: G.profile, sport: G.sport, t: G.t || 0, ...(G.gpx ? { gpx: G.gpx } : {}) })); } catch { /* private mode */ }
  if (giroOn()) history.replaceState(null, "", G.stops.length && !G.gpx ? "#/giro?p=" + encodeStops(G.stops) + sportQ() : "#/giro");
}
/* the sport in shared links (#/giro?p=...&s=escursione); the road bike is the default and stays out */
function sportQ() { return G.sport && G.sport !== "bici" ? "&s=" + G.sport : ""; }
function stopName(s, i) { return s.name || (i === 0 ? STOP_L[0] : i === G.stops.length - 1 ? STOP_L[1] : s.via ? STOP_L[3] : STOP_L[2] + " " + (i + 1)); }
function addStop(s) {
  if (G.gpx) { toast("È aperto un GPX: per aggiungere tappe tocca «Modifica il percorso»", 4000); return false; }
  if (G.stops.length >= MAX_STOPS) { toast(`Massimo ${MAX_STOPS} tappe`); return false; }
  G.stops.push({ lat: +(+s.lat).toFixed(5), lon: +(+s.lon).toFixed(5), id: s.id || null, name: s.name || null });
  giroChanged(); return true;
}
async function clearGiro() {
  const n = G.stops.length, r = G.res;
  if (n > 2 && !await ask({ title: "Svuotare il giro?", text: G.gpx ? "Chiudo la traccia aperta dal GPX. Il file resta sul tuo dispositivo." : r && r.gain != null ? `Togli tutte le ${n} tappe: ${num(r.km, r.km < 100 ? 1 : 0)} km, +${r.gain} m.` : `Togli tutte le ${n} tappe.`,
    note: r ? "Se vuoi rifarlo un altro giorno, salvalo prima." : "", yes: "Svuota il giro", no: "Tieni il giro" })) return;
  dropGiro(); giroChanged();
}
function dropGiro() { G.gpx = null; G.title = ""; G.stops = []; G.res = null; G.pre = null; G.side = null; G.rp = null; G.risk = []; G.on = []; G.old = false; paintRoute(); syncMarkers(); }
/* the ride of another day (Rick 29/12/2026): resume it or start again; the old one goes only with the first new stop */
function renderResume() {
  const n = G.stops.length, d = G.t ? new Date(G.t).toLocaleDateString(LOC, { weekday: "long", day: "numeric", month: "long" }) : "";
  const a = stopName(G.stops[0], 0), z = stopName(G.stops[n - 1], n - 1), named = n > 1 && G.stops[0].name && G.stops[n - 1].name;
  rideVisible(false);
  panel.innerHTML = `<div class="handle"></div><div class="cl giro"><div class="ph" style="padding:4px 0 10px"><h2>Crea il tuo giro</h2><a class="gidea" href="#/giri">Giri consigliati</a></div>
    <div class="resume" data-peek><b>Ne avevi uno a metà</b><p><span data-noi18n>${esc(d ? d.charAt(0).toUpperCase() + d.slice(1) + ", " : "")}</span>${G.gpx ? `<span data-noi18n>${esc(G.gpx.name)}</span>` : `<span>${n} ${n === 1 ? "tappa" : "tappe"}</span>`}${named ? `<span data-noi18n>: ${esc(a)} – ${esc(z)}</span>` : ""}</p>
      <button type="button" class="btn" id="gResume">Riprendi il giro</button></div>
    <button type="button" class="btn" id="gNew" data-peek>Comincia un giro nuovo</button></div>`;
  $("#gResume").addEventListener("click", () => { G.t = Date.now(); G.old = false; saveGiro(); rideVisible(true); syncMarkers(); renderGiro(); if (G.res) fitRoute(); else calcSoon(); });
  $("#gNew").addEventListener("click", () => { dropGiro(); G.keep = true; rideVisible(true); saveGiro(); S.sheet = "peek"; renderGiro(); });   // keep: the old one stays on the device until the first new stop
  setSheet("half", true); S.giroOpen = true;
}
function giroChanged() { G.t = Date.now(); G.old = false; G.keep = false; if (G.tr && G.tr.key !== trainKey()) G.tr = null; saveGiro(); syncMarkers(); if (giroOn()) renderGiro(); calcSoon(); }
function giroClick(e) {
  if (!giroOn() || G.old || NAV.on || G.gpx) return;                            // the card "Riprendi" is waiting for an answer
  if (G.noClick && Date.now() - G.noClick < 400) return;     // the click that ends a line drag
  const f = map.queryRenderedFeatures(e.point, { layers: ["c-dot", "c-glow"].filter((l) => map.getLayer(l)) })[0];
  if (!f && map.queryRenderedFeatures(e.point, { layers: ["route-line"].filter((l) => map.getLayer(l)) }).length) return;   // a tap ON the line: it is dragged, not a new stop
  if (f) { const c = loadIndexSync(f.properties.id); addStop({ lat: c ? c.lat : e.lngLat.lat, lon: c ? c.lon : e.lngLat.lng, id: f.properties.id, name: f.properties.name }); }
  else addStop({ lat: e.lngLat.lat, lon: e.lngLat.lng });
}
/* a shared ride opened first thing: its climbs get their names as soon as the list is in */
async function nameStops() {
  const miss = G.stops.filter((s) => s.id && !s.name); if (!miss.length) return;
  let st = await loadIndex();
  if (miss.some((s) => !st.byId.has(String(s.id)))) { await loadWorld(); st = await loadIndex(); }
  let n = 0;
  for (const s of miss) { const c = st.byId.get(String(s.id)); if (c) { s.name = c.name; n++; } }
  if (n && giroOn()) renderGiro();
}
function openGiro(h) {
  const m = /[?&]p=([^&]+)/.exec(h), sq = /[?&]s=([a-z]+)/.exec(h);
  if (sq && sportOf(sq[1]).k === sq[1] && sq[1] !== G.sport) { G.sport = sq[1]; G.profile = sportOf(sq[1]).profiles[0][0]; G.res = null; }
  if (m) {
    const st = decodeStops(decodeURIComponent(m[1]));
    if (st.length && encodeStops(st) !== encodeStops(G.stops)) {
      G.stops = st.map((s) => { const c = s.id && loadIndexSync(s.id); return { ...s, name: c ? c.name : null }; });
      if (G.gpx) { G.gpx = null; G.title = ""; }
      G.res = null; syncMarkers(); calcSoon();
      G.t = Date.now(); G.old = false;
      nameStops();
    }
  }
  setMode("giro");
  if (!FOOT_PROFILES.has(G.profile)) customProfile(G.profile);   // ready by the time the stops are down
  if (G.old) { syncMarkers(); return renderResume(); }
  saveGiro(); renderGiro();
  if (G.res) fitRoute(); else if (G.stops.length >= 2 && !G.busy) calcSoon();
}

/* Drag the route itself, Google Maps style (24/11/2026, Rick): press on the line, drag, release = a via point
   there, between the two stops around the pressed spot (lib/route.mjs stopIndexes + insertPos). Mouse: a handle
   follows the pointer on the line. Touch: hold the finger on the line ~0.4 s (a quick swipe still pans the map). */
let LD = null, LH = null, LDT = null, LDA = null;
function lineDrag() {
  const hEl = document.createElement("div"); hEl.className = "wp via hd"; hEl.title = "Trascina per cambiare il percorso";
  const ok = () => giroOn() && !NAV.on && !G.gpx && G.res && G.res.track && G.res.track.length > 1 && G.stops.length < MAX_STOPS;
  const start = (ll) => {
    const tr = G.res.track, k = nearestIdx(tr, ll.lat, ll.lng);
    const pos = insertPos(stopIndexes(tr, routeStops()), k);
    const el = document.createElement("div"); el.className = "wp via";
    LD = { pos, mk: new maplibregl.Marker({ element: el }).setLngLat(ll).addTo(map), moved: false };
    if (LH) { LH.remove(); LH = null; }
    map.dragPan.disable(); map.getCanvas().style.cursor = "grabbing";
  };
  const move = (e) => { if (!LD) return; LD.mk.setLngLat(e.lngLat); LD.moved = true; };
  const end = () => {
    if (!LD) return;
    const d = LD; LD = null; map.dragPan.enable(); map.getCanvas().style.cursor = "";
    const p = d.mk.getLngLat(); d.mk.remove();
    if (!d.moved) return;
    G.stops.splice(d.pos, 0, { lat: +p.lat.toFixed(5), lon: +p.lng.toFixed(5), id: null, name: null, via: true });
    G.noClick = Date.now(); giroChanged();
  };
  map.on("mousedown", "route-hit", (e) => { if (!ok() || e.originalEvent.button) return; e.preventDefault(); start(e.lngLat); });
  map.on("mousemove", (e) => {
    if (LD) return move(e);
    if (!ok()) return;
    const f = map.queryRenderedFeatures(e.point, { layers: ["route-hit"].filter((l) => map.getLayer(l)) })[0];
    if (!f) { if (LH) { LH.remove(); LH = null; } return; }
    const t = G.res.track[nearestIdx(G.res.track, e.lngLat.lat, e.lngLat.lng)];
    if (!LH) LH = new maplibregl.Marker({ element: hEl }).setLngLat([t[1], t[0]]).addTo(map); else LH.setLngLat([t[1], t[0]]);
  });
  map.on("mouseup", end);
  map.on("touchstart", "route-hit", (e) => {
    if (!ok() || (e.originalEvent.touches || []).length > 1) return;
    const at = e.point;
    clearTimeout(LDT); LDT = setTimeout(() => { start(map.unproject(at)); try { navigator.vibrate && navigator.vibrate(12); } catch { /* no vibration */ } }, 420);
    LDA = at;     // (a timer id is a number in the browser: no property on it - strict mode threw here, 28/11/2026)
  });
  map.on("touchmove", (e) => {
    if (LD) { e.preventDefault(); return move(e); }
    if (LDT && LDA && Math.hypot(e.point.x - LDA.x, e.point.y - LDA.y) > 8) { clearTimeout(LDT); LDT = null; }
  });
  map.on("touchend", () => { clearTimeout(LDT); LDT = null; end(); });
  map.on("touchcancel", () => { clearTimeout(LDT); LDT = null; if (LD) { LD.mk.remove(); LD = null; map.dragPan.enable(); } });
}

/* numbered, draggable stop markers */
function syncMarkers() {
  G.markers.forEach((m) => m.remove()); G.markers = [];
  G.stops.forEach((s, i) => {
    if (G.gpx && i && i < G.stops.length - 1) return;                     // a GPX: only where it starts and ends, and they do not move
    const el = document.createElement("div");
    el.className = "wp" + (i === 0 ? " a" : i === G.stops.length - 1 && i ? " z" : s.via ? " via" : "");
    el.textContent = G.gpx ? (i ? "B" : "A") : String(i + 1); el.title = stopName(s, i);
    const mk = new maplibregl.Marker({ element: el, draggable: !G.gpx }).setLngLat([s.lon, s.lat]).addTo(map);
    mk.on("dragend", () => { const p = mk.getLngLat(); Object.assign(G.stops[i], { lat: +p.lat.toFixed(5), lon: +p.lng.toFixed(5), id: null, name: null }); giroChanged(); });
    G.markers.push(mk);
  });
}

/* time along the route: the bike model at the rider's W/kg, or the walking / running model (lib/sports.mjs) */
function giroEta(side) {
  const sp = sportOf(G.sport);
  return sp.foot ? footMinutes(side, sp.pace, 1, 4) : etaMinutes(side, myWkg() || 3);
}
let calcT = null;
function calcSoon() { clearTimeout(calcT); calcT = setTimeout(calcRoute, 150); }
/* our copy of the profile (v2/brf/): the tunnel rule (route.mjs patchProfile) and, for "Più ciclabili", the quiet roads
   (roadSafetyProfile). Uploaded in the background while the ride is drawn, kept 6 hours; brouter.de forgets old ones.
   -> its id, or null = use the server's own */
const BRP = {}, BRP_KEY = "lr_brp3_", BRP_MS = 6 * 36e5;
function customReady(base) {
  try { const o = JSON.parse(localStorage.getItem(BRP_KEY + base) || "null"); return o && o.id && Date.now() - o.t < BRP_MS ? o.id : null; } catch { return (BRP[base] && BRP[base].id) || null; }
}
function customDrop(base) { try { localStorage.removeItem(BRP_KEY + base); } catch { /* private mode */ } delete BRP[base]; }
function customProfile(base) {
  const k = customReady(base); if (k) return Promise.resolve(k);
  if (BRP[base]) return BRP[base].p;
  const o = BRP[base] = { id: null };
  o.p = (async () => {
    try {
      const road = base === "safety", src = await fetch(profileSrcUrl(road ? ROAD_SAFETY_BASE : base));
      let brf = src.ok ? await src.text() : "";
      if (road) brf = roadSafetyProfile(brf) || "";
      brf = brf ? patchProfile(brf) : "";
      const j = /lr_tunnel/.test(brf) ? await (await fetch(BROUTER + "/profile", { method: "POST", headers: { "Content-Type": "text/plain" }, body: brf, signal: AbortSignal.timeout(20000) })).json() : null;
      if (j && !j.error && /^custom_\d+$/.test(j.profileid || "")) { o.id = j.profileid; try { localStorage.setItem(BRP_KEY + base, JSON.stringify({ id: o.id, t: Date.now() })); } catch { /* private mode */ } }
    } catch { /* the server's own profile */ }
    return o.id;
  })();
  return o.p;
}
/* one BRouter call: the parsed route, or the server's error text (it names the stop BRouter cannot reach) */
async function brouter(stops, profile) {
  try {
    const r = await fetch(brouterUrl(stops, profile), { signal: AbortSignal.timeout(30000 + 3000 * stops.length) });
    if (!r.ok) return { res: null, err: await r.text(), status: r.status };
    return { res: parseBrouter(await r.json()), err: "" };
  } catch { return { res: null, err: "" }; }
}
const later = (ms) => new Promise((r) => setTimeout(r, ms));
/* every question of the page goes through one line (lib/brq.mjs): the server refuses who asks too much at once */
const BRQ = makeLine({ onWait: (ms) => { TRIP.queue = ms > 0; if (ms) tripRefused(); } });
/* an overloaded server drops a request at random: up to four tries, a breath in between. opt: prio, patience of the line, stop() */
async function brouterTry(stops, profile, opt = {}) {
  let x = { res: null, err: "" }; const stop = opt.stop || (() => false);
  for (let k = 0; k < (opt.tries || 4) && !stop(); k++) { if (k) await later(300 * k); x = await BRQ(() => brouter(stops, profile), opt); if (x.res || !/watchdog|killed/.test(x.err)) break; }
  return x;
}
/* a long stretch (route.mjs LONG_KM): brouter.de gives up on it after 5-9 s and the ride had no heights (Milano -> Stelvio,
   30/12/2026). Cut in pieces along the OSRM line, several pieces to a question: all or nothing, but the pieces already there
   are kept for the next try. opt.tell({ km, track, done, of }): the first line and how far it is */
const PIECES = new Map(), PIECES_EACH = 5;
async function brouterLong(a, b, profile, opt = {}) {
  let j = null; try { j = await (await fetch(osrmUrl([a, b]), { signal: AbortSignal.timeout(8000) })).json(); } catch { /* straight to BRouter */ }
  const r = j && j.code === "Ok" && j.routes && j.routes[0], line = r ? r.geometry.coordinates.map((c) => [c[1], c[0]]) : null, st = r ? [a, ...cutPoints(line), b] : [a, b];
  const gs = groupStops(st, PIECES_EACH); let bad = null, done = 0;
  const tell = () => { if (opt.tell && r) opt.tell({ km: r.distance / 1000, track: line, done, of: gs.length }); }; tell();
  if (st.length < 3) return brouterTry([a, b], profile, opt);
  // a question the server drops for being too long is asked in two halves
  const ask = async (g) => {
    const k = legKey(g[0], g[g.length - 1], profile); if (PIECES.has(k)) return { res: PIECES.get(k) };
    let x = await brouterTry(g, profile, { ...opt, stop: () => !!bad, tries: g.length > 2 ? 2 : 4 });
    if (!x.res && g.length > 2 && /watchdog|killed/.test(x.err)) { const m = g.length >> 1, u = await ask(g.slice(0, m + 1)), v = u.res && await ask(g.slice(m)); x = v && v.res ? { res: joinLegs([u.res, v.res]) } : v || u; }
    if (x.res) { PIECES.set(k, x.res); if (PIECES.size > 120) PIECES.delete(PIECES.keys().next().value); }
    return x;
  };
  const out = await Promise.all(gs.map(async (g, i) => { const x = await ask(g); if (x.res) { done++; tell(); } else bad = bad || { i, err: x.err || "", busy: x.busy }; return x.res; }));
  if (!bad) { gs.forEach((g) => PIECES.delete(legKey(g[0], g[g.length - 1], profile))); return { res: joinLegs(out), err: "" }; }   // whole: kept as a stretch (LEGS)
  // only the two ends are stops of the ride: an island named there is worth a move, a cut point is not
  const g = gs[bad.i], n = islandStop(bad.err), end = bad.i === gs.length - 1 && n === g.length - 1;
  return { res: null, busy: bad.busy, err: end ? bad.err.replace(/section \d+/, "section 0") : bad.i === 0 && n < 0 ? bad.err : "" };
}
/* the ride stretch by stretch (route.mjs joinLegs), three at a time; the ones already asked are kept, also while they load */
const LEGS = new Map();
function legOf(a, b, profile, opt) {
  const k = legKey(a, b, profile); let p = LEGS.get(k);
  if (!p) {
    p = isLong(a, b) && !FOOT_PROFILES.has(G.profile) ? brouterLong(a, b, profile, opt) : brouterTry([a, b], profile, opt);
    LEGS.set(k, p); if (LEGS.size > 150) LEGS.delete(LEGS.keys().next().value);
    p.then((x) => { if (!x.res) LEGS.delete(k); });
  }
  return p;
}
/* alt: the server's own profile, same roads: a stretch already asked with it is good for now, only its tunnels are missing */
async function routeLegs(st, profile, seq, alt = null) {
  const out = []; let next = 1, bad = null, mixed = false;
  const has = (i, k) => LEGS.has(legKey(st[i - 1], st[i], k));
  const work = async () => { while (next < st.length && !bad && seq === G.seq) { const i = next++, old = alt && !has(i, profile) && has(i, alt); if (old) mixed = true; const x = await legOf(st[i - 1], st[i], old ? alt : profile); if (x.res) out[i - 1] = x.res; else bad = bad || { i, err: x.err }; } };
  await Promise.all([work(), work(), work()]);
  if (bad || seq !== G.seq) return { res: null, err: bad ? String(bad.err || "").replace(/section \d+/, "section " + (bad.i - 1)) : "" };   // the number counts from the start of the ride
  return { res: { ...joinLegs(out), noTun: mixed }, err: "" };
}
/* the first line, while BRouter works: OSRM's, no heights */
async function quickLine(st, seq) {
  let j = null; try { j = await (await fetch(osrmUrl(st, FOOT_PROFILES.has(G.profile)), { signal: AbortSignal.timeout(8000) })).json(); } catch { /* no first line */ }
  const r = j && j.code === "Ok" && j.routes && j.routes[0];
  if (r && seq === G.seq && G.busy) { G.pre = { track: r.geometry.coordinates.map((c) => [c[1], c[0], null]), km: r.distance / 1000 }; paintRoute(); if (giroOn()) { renderGiro(); fitRoute(); } }
  return j;
}
async function calcRoute() {
  const seq = ++G.seq; G.pre = null;
  if (G.gpx && showGpx(seq)) return;
  if (G.stops.length < 2) { G.res = null; G.side = null; G.rp = null; G.risk = []; G.moved = null; G.busy = false; paintRoute(); if (giroOn()) renderGiro(); return; }
  G.busy = true; G.err = ""; G.moved = null; if (giroOn()) renderGiro();
  let res = null, err = "";
  const prof = G.profile, foot = FOOT_PROFILES.has(prof), rst = routeStops();   // the tunnel rule is for bikes
  const known = (k) => rst.every((s, i) => !i || LEGS.has(legKey(rst[i - 1], s, k)) || (prof !== "safety" && LEGS.has(legKey(rst[i - 1], s, prof))));
  let cp = foot ? null : customReady(prof);
  const quick = known(cp || serverProfile(prof)) ? null : quickLine(rst, seq);
  // "Più ciclabili" exists only as our copy: worth waiting for. The others start with the server's own
  if (!foot && !cp) { const up = customProfile(prof); if (prof === "safety") cp = await up; }
  if (seq !== G.seq) return;
  if (cp) { ({ res, err } = await routeLegs(rst, cp, seq, prof === "safety" ? null : prof)); if (seq !== G.seq) return; if (!res && !/island|no track|watchdog|killed/.test(err)) customDrop(prof); }
  // no copy: the server one. Never the server "safety" (a trekking profile: trails at 20-40%), asphalt instead
  if (!res) { ({ res, err } = await routeLegs(rst, serverProfile(prof), seq)); if (res) res.noTun = true; }
  if (seq !== G.seq) return;
  if (!res) {
    // OSRM snaps every stop to its road: a stop BRouter cannot reach (pedestrian square, private yard) moves there
    const osrm = await (quick || quickLine(rst, seq));
    const snaps = osrmSnaps(osrm), st = rst.map((s) => ({ ...s })), moved = [];
    for (let k = 0; k < 3 && !res && seq === G.seq; k++) {
      const i = nextSnap(err, snaps, moved);
      if (i < 0) break;
      st[i] = { ...st[i], lat: snaps[i].lat, lon: snaps[i].lon }; moved.push(i);
      ({ res, err } = await routeLegs(st, serverProfile(prof), seq));
    }
    if (seq !== G.seq) return;
    if (res) {
      res.noTun = true;
      const keep = moved.filter((i) => !(i === 0 && rst !== G.stops));   // the train station (routeStops) is not a stop of ours
      keep.forEach((i) => { G.stops[i] = { ...G.stops[i], lat: st[i].lat, lon: st[i].lon }; });
      G.moved = keep.length ? { stops: keep.map((i) => i + 1).sort((a, b) => a - b), m: Math.max(...keep.map((i) => snaps[i].d)) } : null;
      saveGiro(); syncMarkers();
    } else {
      // still no bike route: OSRM gives the geometry only (no heights, no surface)
      const r = osrm && osrm.code === "Ok" && osrm.routes && osrm.routes[0];
      if (r) res = { track: r.geometry.coordinates.map((c) => [c[1], c[0], null]), km: r.distance / 1000, gain: null, surf: null, segs: [], noEle: true };
    }
  }
  if (seq !== G.seq) return;
  const drawn = !!G.pre; G.busy = false; G.pre = null;
  if (!res) { G.res = null; G.side = null; G.rp = null; G.risk = []; G.err = "Percorso non trovato: sposta una tappa su una strada."; paintRoute(); if (giroOn()) renderGiro(); return; }
  applyRoute(res, seq, drawn);
  if (res.noTun && !foot) customProfile(prof).then((id) => { if (id && seq === G.seq && G.res === res) addTunnels(res, rst, id, seq); });
}
/* the first ride of a day starts before our profile is there: its tunnels come a little later, if the line is the same */
async function addTunnels(res, st, id, seq) {
  const { res: r } = await routeLegs(st, id, seq);
  if (!r || seq !== G.seq || G.res !== res || Math.abs(r.km - res.km) > 0.05) return;
  res.tunnels = r.tunnels; res.cycM = r.cycM; res.noTun = false; paintRoute();
  const el = $("#gtunbox"); if (el) el.innerHTML = tunnelHtml();
}
function applyRoute(res, seq, drawn = false) {
  addAct(USE, "giro");
  G.res = res; G.side = asSide(res.track, 300); G.rp = res.noEle ? null : rideProfile(res.track); G.risk = riskyDescents(G.rp, G.stops); G.eta = G.side && !res.noEle ? giroEta(G.side) : null;
  const onRoad = () => climbsOnRoute(res.track, (_idx && _idx.climbs) || [], 0.25).filter((x) => !G.stops.some((s, i) => i === 0 && Math.abs(s.lat - x.c.lat) < 1e-4)).slice(0, 40);
  G.on = onRoad();
  const away = G.stops.find((s) => !inHome(s.lat, s.lon)), had = _idx && (_idx.world || !away);
  if (!had) (away ? indexAt(away.lat, away.lon) : loadIndex()).then((st) => { _idx = st; if (seq !== G.seq || G.res !== res) return; G.on = onRoad(); if (giroOn()) renderGiro(); }).catch(() => {});
  G.wx = null; G.water = null;
  paintRoute(); if (giroOn()) { renderGiro(); if (!drawn) fitRoute(); }   // the first line already moved the map
  fillGiroWater(seq); fillGiroWeather(seq);
}

/* ------------------------------------------------------------------ i miei giri (saved rides)
   Same Firestore documents as the classic app: users/{uid}/routes. Saved from the Giro, listed in the
   Diario, reopened with their stored track (no new routing: the ride stays exactly as saved). */
async function saveGiroDialog() {
  if (!G.res) return;
  const u = await currentUser();
  if (!u) { openAccount(() => saveGiroDialog()); return; }
  const named = G.stops.filter((s) => s.name).map((s) => s.name);
  const suggested = (G.title ? G.title : named.length ? named.join(" - ") : "Giro di " + num(G.res.km, 0) + " km").slice(0, 60);
  const d = openDialog(`<form method="dialog" class="dform" id="saveForm"><h2>Salva il giro</h2>
    <label class="k" for="rideName">Nome</label><input id="rideName" maxlength="80" value="${esc(suggested)}">
    <p class="note small mu">${num(G.res.km, 1)} km · +${esc(G.res.gain ?? 0)} m · lo ritrovi nel Diario.</p>
    <button type="submit" class="btn pri" value="save">Salva</button><button class="btn" value="x">Annulla</button></form>`);
  $("#saveForm").addEventListener("submit", async (e) => {
    if (e.submitter && e.submitter.value !== "save") return;
    e.preventDefault();
    try { await saveRoute(u, rideDoc($("#rideName").value, G.stops, G.res.track, G.res.km, G.res.gain, Date.now(), G.res.hints, G.gpx ? G.sport : "")); closeDialog(); toast("Giro salvato nel Diario"); }
    catch (err) { toast("Non salvato: " + ((err && err.message) || "errore")); }
  });
  d.querySelector("#rideName").select();
}
function openSaved(r) {
  const track = decodeTrack(r.track);
  if (track.length < 2) { toast("Traccia non valida"); return; }
  if (r.gpx) return putGpx({ name: r.name || "Giro", km: +r.distKm || 0, gain: r.ascent ?? null, track, sport: r.sport });
  G.gpx = null; G.seq++; G.err = ""; G.busy = false;
  G.stops = (r.stops || []).map((s) => ({ lat: +s.lat, lon: +s.lon, id: null, name: s.type === "pass" ? s.name : null })).slice(0, MAX_STOPS);
  G.title = r.name || ""; G.t = Date.now(); G.old = false;
  saveGiro(); syncMarkers();
  location.hash = "#/giro";
  applyRoute({ track, km: +r.distKm || 0, gain: r.ascent ?? null, surf: null, segs: [], hints: readHints(r.hints, track.length), noEle: !track.some((q) => q[2] != null), saved: true }, G.seq);
}
/* ------------------------------------------------------------------ open a GPX as a ride (lib/gpxin.mjs, Rick 02/01/2027)
   The line stays the file's own: no stops to move and nothing asked to the router, until the rider says "Modifica il percorso". It is
   kept on the device with the ride; the stops underneath (one every 5 km or so) serve the link and the day it is edited. */
function pickGpx() {
  const inp = document.createElement("input"); inp.type = "file";
  if (matchMedia("(pointer: fine)").matches) inp.accept = ".gpx,application/gpx+xml";   // a phone does not know the type and greys the files out
  inp.addEventListener("change", () => openGpx(inp.files[0])); inp.click();
}
async function openGpx(file) {
  if (!file) return;
  const text = file.size < GPX_MAX ? await file.text().catch(() => "") : "", rides = gpxRides(text, file.name);
  if (!rides.length) { toast("Qui non trovo una traccia: prova con un altro GPX.", 4000); return; }
  if (G.stops.length > 1 && !G.gpx && !await ask({ title: "Aprire il GPX?", text: "Prende il posto del giro che stavi disegnando.", yes: "Apri il GPX", no: "Tieni il giro" })) return;
  const r = rides.length > 1 ? await chooseGpx(rides) : rides[0]; if (!r) return;
  const sport = await chooseSport(r, sportIn(text) || G.sport); if (!sport) return;
  let track = r.track, gain = null, rough = false;
  if (hasHeights(track)) gain = ascent(track);
  else { toast("Il file non ha le quote: le leggo dal terreno…", 4000); const d = await alongDem(track.map((q) => [q[0], q[1]]), r.km, demTile).catch(() => null); track = d ? withHeights(track, d.track) : track.map((q) => [q[0], q[1], null]); if (d) { gain = d.gain; rough = true; } }
  putGpx({ name: r.name, km: +r.km.toFixed(2), gain, rough, track, sport });
}
/* a file with more than one ride inside: which one? */
function chooseGpx(rides) {
  const d = openDialog(`<div class="dform shr"><div class="dh"><h2>Quale apro?</h2><button type="button" class="ib" data-close aria-label="Chiudi">${ICON.close}</button></div><p class="note">In questo file c'è più di una traccia.</p>
    ${rides.slice(0, 40).map((r, i) => `<button type="button" class="opt" data-gp="${i}"><span data-noi18n><b>${esc(r.name)}</b><small>${num(r.km, r.km < 100 ? 1 : 0)} km</small></span></button>`).join("")}</div>`);
  return new Promise((res) => {
    let r = null; d.querySelectorAll("[data-gp]").forEach((b) => b.addEventListener("click", () => { r = rides[+b.dataset.gp]; closeDialog(); }));
    d.addEventListener("close", () => res(r), { once: true });
  });
}
/* on the bike, on foot...: times, map and the router of the day it is edited depend on it (Rick 02/01/2027). The file's own activity,
   when it says one, is the one already marked; closing the window opens nothing */
function chooseSport(r, now) {
  const d = openDialog(`<div class="dform shr"><div class="dh"><h2>Che attività è?</h2><button type="button" class="ib" data-close aria-label="Chiudi">${ICON.close}</button></div><p class="note"><span data-noi18n>${esc(r.name)} · ${num(r.km, r.km < 100 ? 1 : 0)} km</span></p><p class="note">Serve per i tempi e per la mappa. La cambi quando vuoi.</p>
    ${SPORTS.map((x) => `<button type="button" class="opt" data-gs="${x.k}" aria-pressed="${x.k === now}"><span><b>${esc(x.label)}</b></span></button>`).join("")}</div>`);
  d.querySelector('[aria-pressed="true"]').focus();
  return new Promise((res) => {
    let k = ""; d.querySelectorAll("[data-gs]").forEach((b) => b.addEventListener("click", () => { k = b.dataset.gs; closeDialog(); }));
    d.addEventListener("close", () => res(k), { once: true });
  });
}
function putGpx({ name, km, gain, rough = false, track, sport }) {
  if (sport && sportOf(sport).k !== G.sport) { G.sport = sportOf(sport).k; G.profile = sportOf(G.sport).profiles[0][0]; if (giroOn()) setBase(sportOf(G.sport).map === "topo" ? "topo" : GIRO_MAP, true); }
  const t = fitTrack(track, 6000), via = viaStops(t, navCum(t), 5, 24), pt = (x) => +(+x).toFixed(5);
  G.gpx = { name: String(name).slice(0, 80), km, gain, rough, track: encodeTrack(t) }; G.title = G.gpx.name;
  G.stops = via.map((s, i) => ({ lat: pt(s.lat), lon: pt(s.lon), id: null, name: null, ...(i && i < via.length - 1 ? { via: true } : {}) }));
  G.tr = null; G.res = null; G.moved = null; G.t = Date.now(); G.old = false; G.keep = false; S.giroOpen = false; S.sheet = "half";
  saveGiro(); syncMarkers();
  if (giroOn()) calcRoute(); else location.hash = "#/giro";
}
/* false: what was kept is not a track any more, the ride goes on from its stops */
function showGpx(seq) {
  const g = G.gpx, track = decodeTrack(g.track); if (track.length < 2) { G.gpx = null; return false; }
  G.busy = false; G.err = ""; G.moved = null;
  applyRoute({ track, km: +g.km || 0, gain: g.gain ?? null, surf: null, segs: [], hints: [], noEle: !track.some((q) => q[2] != null), saved: true }, seq);
  return true;
}
async function editGpx() {
  if (!await ask({ title: "Modificare il percorso?", text: "Lo ricalcolo sulle strade con tappe che puoi spostare: in qualche punto può cambiare rispetto al tuo file.", yes: "Modifica il percorso", no: "Tieni la traccia del file" })) return;
  G.gpx = null; G.res = null; giroChanged();
}
/* Android, installed app: "Condividi" on a GPX in another app -> LocaRide. sw.js keeps the file and sends here (manifest.json, share_target) */
async function takeShared() {
  let f = null;
  try {
    const key = new URL("../gpx-condiviso", import.meta.url).href, hit = await caches.match(key);
    if (hit) { f = new File([await hit.blob()], decodeURIComponent(hit.headers.get("x-name") || "giro.gpx")); for (const k of await caches.keys()) await (await caches.open(k)).delete(key); }
  } catch { /* no cache: as if nothing came */ }
  if (f) openGpx(f); else toast("Il file non è arrivato: aprilo da qui con «Apri un GPX»", 5000);
}
/* an installed app on a computer: a GPX opened with LocaRide (manifest.json, file_handlers) */
if ("launchQueue" in window) window.launchQueue.setConsumer(async (p) => { const h = p.files && p.files[0]; if (h) openGpx(await h.getFile().catch(() => null)); });
/* ------------------------------------------------------------------ proponi una salita, livelli, revisione
   Same documents as the classic app (js/contribute.js); only on user action, nothing at startup. */
async function proposeDialog() {
  if (!G.res) return;
  const u = await currentUser();
  if (!u) { openAccount(() => proposeDialog()); return; }
  const me = await whoAmI(u);
  if (!me || !me.canPropose) {
    openDialog(`<form method="dialog" class="dform"><h2>Proposte su invito</h2><p class="note">In beta le proposte sono aperte ai tester autorizzati. Scrivici se vuoi partecipare: l'account ce l'hai già, serve solo l'abilitazione.</p><button class="btn" value="x">Ho capito</button></form>`);
    return;
  }
  const tr = G.res.track, f = facts(tr, G.res.km, G.res.gain ?? 0), bad = proposalProblem(f);
  if (bad || G.res.noEle) { toast(bad || "Servono le quote: ricalcola il percorso"); return; }
  const last = G.stops[G.stops.length - 1];
  openDialog(`<form method="dialog" class="dform" id="propForm"><h2>Proponi una salita</h2>
    <p class="note small mu">Il tracciato è il Giro che hai disegnato, dalla base alla cima. Pendenze e quote le ricalcoliamo noi.</p>
    <div class="strip"><div><b>${num(f.km)}</b><span>km</span></div><div><b>+${esc(f.gain)}</b><span>dislivello</span></div><div><b>${num(f.avgGradient)}%</b><span>media</span></div><div><b>${num(f.maxGradient)}%</b><span>max</span></div></div>
    <label class="k" for="pName">Nome della salita</label><input id="pName" maxlength="70" placeholder="es. Monte Nerone" value="${esc(last && last.name ? last.name : "")}">
    <label class="k" for="pSide">Da dove si sale</label><input id="pSide" maxlength="50" placeholder="es. Da Piobbico">
    <label class="k" for="pNote">Note per chi controlla (facoltative)</label><textarea id="pNote" maxlength="400" rows="3" placeholder="fondo, traffico, tratti al 15%, chiusure..."></textarea>
    <p class="note" id="pMsg"></p>
    <button type="submit" class="btn pri" value="send">Invia proposta</button><button class="btn" value="x">Annulla</button></form>`);
  $("#propForm").addEventListener("submit", async (e) => {
    if (e.submitter && e.submitter.value !== "send") return;
    e.preventDefault();
    const name = $("#pName").value.trim(), msg = $("#pMsg");
    if (name.length < 3) { msg.textContent = "Manca il nome della salita."; return; }
    try { await sendProposal(proposalDoc(u, { name, side: $("#pSide").value, note: $("#pNote").value }, f, tr)); closeDialog(); toast("Proposta inviata · la trovi nel Diario"); }
    catch (err) { msg.textContent = "Non inviata: " + ((err && err.message) || "errore"); }
  });
}
async function fillProposals(u) {
  const el = $("#props"); if (!el) return;
  let rows = [], me = null;
  try { [rows, me] = await Promise.all([myProposals(u.uid), whoAmI(u)]); } catch { el.innerHTML = `<h2>Le mie proposte</h2><p class="hsub">Non riesco a leggere le tue proposte ora.</p>`; return; }
  if (!$("#props")) return;
  // two badges (03/11/2026): the level of the region where you contributed most, and the global one
  const reg = await loadRegions().catch(() => null);
  if (!$("#props")) return;
  const areaOf = (r) => (r.lat == null ? null : regionAt(reg, +r.lat, +r.lon) || COUNTRIES[countryNear(+r.lat, +r.lon)] || null);
  const areas = pointsByArea(rows, areaOf), top = areas[0] || { area: null, pts: 0, lv: levelOf(0) };
  const pts = points(rows), en = document.documentElement.lang === "en";
  const pctOf = (p, lv, nx) => (nx ? Math.max(0, Math.min(100, Math.round((p - lv.min) / ((nx.min - lv.min) || 1) * 100))) : 100);
  // the level is a climb: four steps, no icons to decipher (Rick 29/12/2026)
  const steps = (list, lv, p) => { const k = list.indexOf(lv), nx = list[k + 1]; return `<div class="lvbar" aria-hidden="true">${list.map((_, i) => `<i style="--h:${25 + i * 25}%;--p:${i < k || !nx ? 100 : i === k ? pctOf(p, lv, nx) : 0}%"></i>`).join("")}</div>`; };
  const nameOf = (l) => esc(en ? l.en : l.it);
  const next = (nx, p, where) => (nx ? `Ancora ${esc(nx.min - p)} ${nx.min - p === 1 ? "salita accettata" : "salite accettate"}${where ? ` in ${esc(where)}` : ""} per diventare ${nameOf(nx)}` : "Livello massimo. Grazie.");
  const glv = levelOf(pts, GLOBAL_LEVELS), gnx = nextLevel(pts, GLOBAL_LEVELS);
  const st = (r) => (r.status === "approved" ? "Pubblicata" : r.status === "rejected" ? "Non accolta" : "In revisione");
  const lvLine = $("#proLv"); if (lvLine) lvLine.innerHTML = `<span data-noi18n>${nameOf(top.lv)}${top.area ? ", " + esc(top.area) : ""}</span>`;
  el.innerHTML = `<h2 data-noi18n>${nameOf(top.lv)}</h2><p class="hsub">${top.area ? `<span>Il tuo livello in</span> <span data-noi18n>${esc(top.area)}</span>` : "Il livello sale con le salite che aggiungi, regione per regione."}</p>
    ${steps(LEVELS, top.lv, top.pts)}<p>${next(nextLevel(top.pts), top.pts, top.area)}</p>
    <div class="lvg">${steps(GLOBAL_LEVELS, glv, pts)}<p><b><span>Nel mondo:</span> <span data-noi18n>${nameOf(glv)}</span></b><br><span>${next(gnx, pts, "")}</span></p></div>
    <h3>Le mie proposte</h3>
    ${areas.length > 1 ? `<p class="mu lvareas">${areas.map((a) => `${esc(a.area)}: ${esc(en ? a.lv.en : a.lv.it)} (${esc(a.pts)})`).join(" · ")}</p>` : ""}
    ${rows.length ? `<ul class="rides">${rows.map((r, i) => `<li${i >= 3 && r.status !== "pending" ? " hidden" : ""}><div><b>${esc(r.name)}</b><span class="mu"><span class="pst ${esc(r.status)}">${st(r)}</span> · ${esc(r.side || "")} · ${num(+r.km || 0, 1)} km · +${esc(r.gain || 0)} m${r.reviewNote ? " · Nota: " + esc(r.reviewNote) : ""}</span></div>
      ${r.status === "pending" ? `<div class="ra"><button type="button" class="btn" data-wd="${i}">Ritira</button></div>` : ""}</li>`).join("")}</ul>${rows.some((r, i) => i >= 3 && r.status !== "pending") ? `<button type="button" class="hmore linkbtn" id="propAll">Tutte e ${rows.length}</button>` : ""}`
    : `<p class="note">${me && me.canPropose ? "Nessuna proposta ancora. Disegna nel Giro una salita che manca (dalla base alla cima) e premi «Proponi salita»." : "Le proposte sono su invito durante la beta."}</p>`}`;
  el.querySelectorAll("[data-wd]").forEach((b) => b.addEventListener("click", async () => {
    if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "Conferma"; b.classList.add("pri"); return; }
    try { await withdrawProposal(rows[+b.dataset.wd].id); fillProposals(u); } catch { toast("Non ritirata"); }
  }));
  const all = $("#propAll"); if (all) all.addEventListener("click", () => { el.querySelectorAll("li[hidden]").forEach((li) => { li.hidden = false; }); all.remove(); });
  if (me && me.admin) fillQueue(u);
}
async function fillQueue(u) {
  const el = $("#queue"); if (!el) return;
  let rows = [];
  try { rows = await pendingProposals(); } catch { return; }
  if (!$("#queue")) return;
  el.hidden = false;
  el.innerHTML = `<h3>Da rivedere (${rows.length})</h3>${rows.length ? `<ul class="rides">${rows.map((r, i) => `<li><div><b>${esc(r.name)}</b><span class="mu">${esc(r.side || "")} · ${num(+r.km || 0, 1)} km · +${esc(r.gain || 0)} m · ${num(+r.avgGradient || 0)}% · da ${esc(r.author || "")}${r.note ? " · " + esc(r.note) : ""}</span></div>
    <div class="ra"><button type="button" class="btn" data-see="${i}">Vedi</button><button type="button" class="btn pri" data-ok="${i}">Approva</button><button type="button" class="btn" data-no="${i}">Rifiuta</button></div>
    <input class="why" id="why${i}" maxlength="300" placeholder="Motivo del rifiuto (lo vede chi ha proposto)" hidden></li>`).join("")}</ul>` : `<p class="note">Coda vuota.</p>`}`;
  el.querySelectorAll("[data-see]").forEach((b) => b.addEventListener("click", () => {
    const t = unflat(rows[+b.dataset.see].flat);
    if (t.length < 2) return;
    location.hash = "#/mappa";
    setTimeout(() => {
      SEL = { type: "FeatureCollection", features: [{ type: "Feature", properties: { c: "#C04BD6", sel: 1 }, geometry: { type: "LineString", coordinates: t.map((q) => [q[1], q[0]]) } }] };
      const src = map.getSource("sel"); if (src) src.setData(SEL);
      const lo = t.map((q) => q[1]), la = t.map((q) => q[0]);
      map.fitBounds([[Math.min(...lo), Math.min(...la)], [Math.max(...lo), Math.max(...la)]], { padding: 60, duration: 800, maxZoom: 14 });
    }, 60);
  }));
  el.querySelectorAll("[data-ok]").forEach((b) => b.addEventListener("click", async () => {
    try { await reviewProposal(rows[+b.dataset.ok].id, true, "", u); toast("Approvata"); fillQueue(u); } catch { toast("Non salvata"); }
  }));
  el.querySelectorAll("[data-no]").forEach((b) => b.addEventListener("click", async () => {
    const i = +b.dataset.no, why = $("#why" + i);
    if (why.hidden) { why.hidden = false; why.focus(); b.textContent = "Conferma rifiuto"; return; }
    try { await reviewProposal(rows[i].id, false, why.value, u); toast("Rifiutata"); fillQueue(u); } catch { toast("Non salvata"); }
  }));
}
async function fillRides(u) {
  const el = $("#rides"); if (!el) return;
  let list = [];
  try { list = await listRoutes(u.uid); } catch { el.innerHTML = `<h2>I tuoi giri</h2><p class="hsub">Non riesco a leggere i tuoi giri ora.</p>`; return; }
  if (!$("#rides")) return;
  const gpx = `<button type="button" class="btn" id="rideGpx">Apri un GPX</button>`;
  el.innerHTML = `<h2>I tuoi giri</h2>${list.length ? `<p class="note">${list.length} ${list.length === 1 ? "giro salvato" : "giri salvati"} · ${num(list.reduce((a, r) => a + (+r.distKm || 0), 0), 0)} km · +${esc(list.reduce((a, r) => a + (+r.ascent || 0), 0))} m</p>
    <ul class="rides">${list.map((r, i) => `<li><div><b>${esc(r.name || "Giro")}</b><span class="mu">${num(+r.distKm || 0, 1)} km · +${esc(r.ascent || 0)} m · ${esc(new Date(r.savedAt || 0).toLocaleDateString(LOC))}</span></div>
      <div class="ra"><button type="button" class="btn" data-open="${i}">Apri</button><button type="button" class="btn" data-grp="${i}">Inizia il gruppo</button><button type="button" class="btn" data-gpx="${i}">GPX</button><button type="button" class="btn" data-del="${i}">Elimina</button></div></li>`).join("")}</ul>`
    : `<p class="note">Nessun giro salvato. Costruiscilo nella scheda Giro e premi «Salva».</p>`}${gpx}`;
  $("#rideGpx").addEventListener("click", pickGpx);
  el.querySelectorAll("[data-open]").forEach((b) => b.addEventListener("click", () => openSaved(list[+b.dataset.open])));
  el.querySelectorAll("[data-grp]").forEach((b) => b.addEventListener("click", () => { openSaved(list[+b.dataset.grp]); groupDialog(true); }));
  el.querySelectorAll("[data-gpx]").forEach((b) => b.addEventListener("click", () => {
    const r = list[+b.dataset.gpx], t = decodeTrack(r.track);
    sendToDevice(r.name || "Giro", String(r.name || "giro").replace(/[^\p{L}\p{N} _-]+/gu, "").trim().replace(/\s+/g, "_") + ".gpx",
      routeGpx(r.name || "Giro", t, (r.stops || []).filter((s) => s.name).map((s) => ({ lat: s.lat, lon: s.lon, name: s.name, sym: s.type === "pass" ? "Summit" : "Flag, Blue" }))));
  }));
  el.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", async () => {
    if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "Conferma"; b.classList.add("pri"); return; }   // two taps: no confirm() dialogs
    try { await deleteRoute(u.uid, list[+b.dataset.del].id); fillRides(u); } catch { toast("Non eliminato"); }
  }));
}
/* the saved trips: opened, they are edited on their own page and saved again from there */
async function fillTrips(u) {
  const el = $("#trips"); if (!el) return;
  let list = [];
  try { list = await listTrips(u.uid); } catch { el.innerHTML = `<h2>I tuoi CicloViaggi</h2><p class="hsub">Non riesco a leggere i tuoi CicloViaggi ora.</p>`; return; }
  if (!$("#trips")) return;
  const w = (n, one, many) => `${esc(n)} ${esc(tr(n === 1 ? one : many))}`;
  const line = (r) => [/^\d{4}-\d{2}-\d{2}$/.test(r.date || "") ? esc(new Date(at(r.date, "12:00")).toLocaleDateString(LOC, { day: "numeric", month: "short", year: "numeric" })) : "", w(+r.days || 1, "giorno", "giorni"), +r.km ? esc(upKm(+r.km, +r.up || 0)) : "", +r.moves ? w(+r.moves, "treno o bus", "treni e bus") : ""].filter(Boolean).join(" · ");
  el.innerHTML = `<h2>I tuoi CicloViaggi</h2>${list.length ? `<ul class="rides">${list.map((r, i) => `<li><div><b data-noi18n>${esc(r.name || "CicloViaggio")}</b><span class="mu" data-noi18n>${line(r)}</span></div>
      <div class="ra"><button type="button" class="btn" data-topen="${i}">Apri e modifica</button><button type="button" class="btn" data-tshare="${i}">Condividi</button><button type="button" class="btn" data-tdel="${i}">Elimina</button></div></li>`).join("")}</ul>`
    : `<p class="note">Nessun CicloViaggio salvato. Crealo e premi «Salva».</p><a class="btn" href="#/cicloviaggio">Crea il tuo CicloViaggio</a>`}`;
  el.querySelectorAll("[data-topen]").forEach((b) => b.addEventListener("click", () => openTrip(u.uid, list[+b.dataset.topen])));
  el.querySelectorAll("[data-tshare]").forEach((b) => b.addEventListener("click", () => { const r = reopenTrip(list[+b.dataset.tshare]); if (r) shareLink("CicloViaggio · LocaRide", location.origin + location.pathname + encodeTrip(r.t)); else toast("Viaggio non leggibile"); }));
  el.querySelectorAll("[data-tdel]").forEach((b) => b.addEventListener("click", async () => {
    if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "Conferma"; b.classList.add("pri"); return; }
    const id = list[+b.dataset.tdel].id;
    try { await deleteTrip(u.uid, id); if (tripIs(id)) { TRIP.saved = null; try { localStorage.removeItem(TRIP_KEY + "_salvato"); } catch { /* private mode */ } } fillTrips(u); } catch { toast("Non eliminato"); }
  }));
}
/* ------------------------------------------------------------------ profilo pubblico (Rick 30/12/2026, lib/people.mjs)
   Private until the rider opens it; then one switch per item. #/u/<name> is what everybody sees: only what is switched on
   ever reaches the database, so there is nothing to hide here. */
const personUrl = (n) => "https://locaride.app/" + personHash(n);
const bikeText = () => { const b = myBike(); return b ? `${b.front} · ${b.cas}`.slice(0, PERSON_MAX.bike) : ""; };
async function fillPerson(u) {
  const el = $("#pubp"); if (!el) return null;
  let p = null; try { const n = await myPersonName(u); p = n ? readPerson(n, await getPerson(n)) : null; } catch { return null; }      // no signal, or the rules are not there yet: no section
  if (!el.isConnected) return null;
  el.innerHTML = `<h2>Profilo pubblico</h2>${p ? `<p class="hsub"><span>Aperto: lo vede chi ha il link o conosce il nome</span> <b data-noi18n>@${esc(p.name)}</b></p><div class="ptb"><a class="btn pri" href="${esc(personHash(p.name))}">Guardalo</a><button type="button" class="btn" id="pbShare">Condividi</button><button type="button" class="btn" id="pbEdit">Cosa mostro</button></div>`
    : `<p class="hsub">Adesso è privato: questa pagina la vedi solo tu. Se lo apri, scegli voce per voce cosa mostrare.</p><button type="button" class="btn" id="pbEdit">Apri il profilo pubblico</button>`}`;
  $("#pbEdit").addEventListener("click", () => personDialog(u, p));
  const sh = $("#pbShare"); if (sh) sh.addEventListener("click", () => sharePerson(p.name));
  return p;
}
const sharePerson = (n) => shareLink("@" + n + " · LocaRide", personUrl(n));
/* a climb done since, a new bike: the open profile follows */
async function syncPerson(u, p, climbs) {
  const bike = p.bike ? bikeText() || p.bike : "", done = p.hasDone ? packClimbs(climbs) : null;
  if (bike === p.bike && (done === null || done === JSON.stringify(p.done.map((c) => [c.id, c.name])))) return;
  try { await savePerson(u, p.name, personDoc({ uid: u.uid, area: p.area, on: { props: p.props, done: p.hasDone, bike: !!bike }, climbs, bike, rides: p.rides, now: Date.now() }), p.name); } catch { /* next time */ }
}
async function personDialog(u, p) {
  openDialog(`<div class="dform"><div class="dh"><h2>Profilo pubblico</h2><button type="button" class="ib" data-close aria-label="Chiudi">${ICON.close}</button></div><p class="wait">Carico…</p></div>`);
  let climbs = [], rides = []; try { [climbs, rides] = await Promise.all([loadClimbs(u.uid), listRoutes(u.uid)]); } catch { /* the switches work anyway */ }
  if (!dlg.open || !dlg.querySelector(".wait")) return;
  const bike = bikeText(), first = !p, on = p ? { props: p.props, done: p.hasDone, bike: !!p.bike } : { props: true }, pubd = p ? p.rides : [], gone = pubd.filter((r) => !rides.some((x) => x.id === r.r));
  const sw = (id, t, sub, is, off = false) => `<label class="setrow psw"><span>${t}<small>${sub}</small></span><input type="checkbox" id="${id}"${is ? " checked" : ""}${off ? " disabled" : ""}></label>`;
  const rideSw = (r) => `<label class="setrow psw"><span><span data-noi18n>${esc(r.name || "Giro")}</span><small data-noi18n>${num(+r.distKm || 0, 0)} km · +${esc(Math.round(+r.ascent || 0))} m</small></span><input type="checkbox" data-pr="${esc(r.id)}"${pubd.some((x) => x.r === r.id) ? " checked" : ""}></label>`;
  openDialog(`<form class="dform pdlg" id="pForm" novalidate><div class="dh"><h2>Profilo pubblico</h2><button type="button" class="ib" data-close aria-label="Chiudi">${ICON.close}</button></div>
    <label>Nome utente<input id="pUser" maxlength="21" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="es. mario.rossi" value="${p ? esc(p.name) : ""}"></label><p class="note small" id="pUrl" data-noi18n></p>
    <label>Dove pedali (se vuoi)<input id="pArea" maxlength="${PERSON_MAX.area}" autocomplete="off" placeholder="es. Valle Brembana" value="${p ? esc(p.area) : ""}"></label>
    <h3>Cosa mostro</h3>
    ${sw("pProps", "Salite che ho aggiunto alla mappa", "quelle accettate, e il mio livello", on.props)}
    ${sw("pDone", "Salite che ho fatto", climbs.length ? `<span data-noi18n>${climbs.length} ·</span> <span>solo i nomi: niente date né tempi</span>` : "non ne hai ancora", on.done, !climbs.length && !on.done)}
    ${sw("pBike", "La mia bici", bike ? `<span data-noi18n>${esc(bike)}</span>` : "prima mettila nel profilo", on.bike && bike, !bike)}
    ${rides.length || gone.length ? `<h3>Quali giri</h3><p class="note small">Il pezzo intorno alla partenza e all'arrivo viene tolto: non si vede dove abiti.</p>${rides.slice(0, 30).map(rideSw).join("")}${gone.map((r) => rideSw({ id: r.r, name: r.n, distKm: r.km, ascent: r.up })).join("")}` : ""}
    <p class="note small">Non si vedono mai: email, tempi, date, watt per chilo e posizione.</p>
    ${first ? `<label class="setrow psw"><span>Ho almeno 14 anni</span><input type="checkbox" id="pAge"></label>` : ""}
    <p class="note small" id="pMsg" role="alert"></p>
    <button type="submit" class="btn pri" id="pSave">${first ? "Apri il profilo" : "Salva"}</button>${first ? "" : `<button type="button" class="btn danger" id="pClose">Torna privato</button>`}</form>`);
  const inp = $("#pUser"), msg = $("#pMsg"), url = () => { const n = cleanName(inp.value); $("#pUrl").textContent = n ? "locaride.app/" + personHash(n) : ""; }; url(); inp.addEventListener("input", url);
  const fail = (e) => { msg.textContent = /permission/i.test(String((e && e.code) || (e && e.message))) ? (u.emailVerified === false ? "Prima conferma la tua email: apri il messaggio che ti abbiamo mandato." : "Non ancora attivo: manca una regola sul server. Riprova tra poco.") : (e && e.message) || "Non salvato: riprova."; };
  $("#pForm").addEventListener("submit", async (e) => {
    e.preventDefault(); const name = cleanName(inp.value), bad = nameProblem(name), save = $("#pSave"); inp.value = name; url();
    if (bad) { msg.textContent = bad; inp.focus(); return; }
    if (first && !$("#pAge").checked) { msg.textContent = "Il profilo pubblico è solo per chi ha almeno 14 anni."; return; }
    save.disabled = true; msg.textContent = "Salvo…"; const made = [];
    try {
      if (!p || p.name !== name) { const d = await getPerson(name); if (d && d.uid !== u.uid) throw new Error("Questo nome è già preso: provane un altro."); }
      const want = [...dlg.querySelectorAll("[data-pr]:checked")].map((x) => x.dataset.pr), keep = pubd.filter((r) => want.includes(r.r)), out = [...keep]; let short = "";
      for (const id of want.filter((x) => !keep.some((r) => r.r === x)).slice(0, PERSON_MAX.nRides - keep.length)) {
        const r = rides.find((x) => x.id === id), t = r && trimRide(decodeTrack(r.track)); if (!t) { short = (r && r.name) || "Giro"; continue; }
        const up = t.track.some((q) => q[2] != null) ? Math.round(ascent(t.track)) : 0, ends = [t.track[0], t.track[t.track.length - 1]].map((q) => ({ lat: q[0], lon: q[1] }));
        const sid = await shareRide(u, name, { name: String(r.name || "Giro").slice(0, 60), stops: ends, track: encodeTrack(t.track), distKm: +t.km.toFixed(1), ascent: up }); made.push(sid); out.push({ s: sid, n: r.name || "Giro", km: t.km, up, r: id });
      }
      await savePerson(u, name, personDoc({ uid: u.uid, area: $("#pArea").value, on: { props: $("#pProps").checked, done: $("#pDone").checked, bike: $("#pBike").checked }, climbs, bike, rides: out, now: Date.now() }), p ? p.name : "");
      made.length = 0; for (const r of pubd.filter((x) => !keep.includes(x))) await unshareRide(r.s).catch(() => {});
      closeDialog(); toast(short ? `«${short}» è troppo corto per togliere partenza e arrivo: resta privato` : first ? "Il profilo è aperto" : "Salvato", short ? 6000 : 2500); fillPerson(u);
    } catch (err) { for (const s of made) unshareRide(s).catch(() => {}); fail(err); save.disabled = false; }
  });
  const off = $("#pClose"); if (off) off.addEventListener("click", async () => {
    if (off.dataset.sure !== "1") { off.dataset.sure = "1"; off.textContent = "Conferma: cancella la pagina pubblica"; return; }
    try { await closePerson(u, p.name, p.rides); closeDialog(); toast("Il profilo è di nuovo privato", 3000); fillPerson(u); } catch (err) { fail(err); }
  });
}
/* #/u/<name> */
async function renderPerson(name) {
  setMode("diario"); const none = (t) => { panel.innerHTML = `<div class="hm pro"><header class="hero"><div class="hsay"><h1>${t}</h1><p>Il nome è sbagliato, o chi lo usa ha scelto di restare privato.</p></div><div class="proin"><a class="btn pri" href="#/">Torna alla home</a></div></header></div>`; };
  if (!name) return none("Qui non c'è nessuno");
  panel.innerHTML = `<div class="hm pro"><header class="hero" id="pwho"><p class="wait">Carico…</p></header><div class="hbody" id="pBody"></div></div>`; const who = $("#pwho");
  await new Promise((r) => (document.readyState === "complete" ? r() : addEventListener("load", r, { once: true })));
  let p = null, u = null; try { p = readPerson(name, await getPerson(name)); u = await currentUser(); } catch { if (who.isConnected) none("Non riesco a leggerlo ora"); return; }
  if (!who.isConnected) return; if (!p) return none("Qui non c'è nessuno");
  const mine = u && u.uid === p.uid;
  who.innerHTML = `<div class="prome"><span class="pav ini" data-noi18n>${esc(p.name[0].toUpperCase())}</span><div><h1 data-noi18n>@${esc(p.name)}</h1><p id="pLv" data-noi18n>${esc(p.area)}</p></div></div><div class="pronum" id="pNum"></div>
    <div class="ptb"><button type="button" class="btn" id="psShare">Condividi</button>${mine ? `<a class="btn" href="#/profilo">Cosa mostro</a>` : `<button type="button" class="btn" id="psRep">Segnala</button>`}</div>`;
  $("#psShare").addEventListener("click", () => sharePerson(p.name)); const rep = $("#psRep"); if (rep) rep.addEventListener("click", () => reportPerson(p));
  const row = (id, t, sub, card) => `<a class="hrow pr" href="${esc(climbHash(id))}"><span class="ht"><b data-noi18n>${esc(t)}</b>${sub ? `<small data-noi18n>${esc(sub)}</small>` : ""}</span>${card ? `<svg class="mini" width="80" height="40" viewBox="0 0 80 40" aria-hidden="true">${miniProfile(card)}</svg>` : "<span></span>"}</a>`;
  $("#pBody").innerHTML = `<div class="pcol">${p.hasDone ? `<section class="hsec" id="pcDone"><h2>Salite fatte</h2><div class="hlist"></div></section>` : ""}</div>
    <div class="pcol">${p.rides.length ? `<section class="hsec"><h2>Giri</h2><ul class="rides">${p.rides.map((r, i) => `<li><div><b data-noi18n>${esc(r.n)}</b><span class="mu" data-noi18n>${num(r.km, 0)} km · +${esc(r.up)} m</span></div><div class="ra"><button type="button" class="btn" data-ride="${i}">Apri</button></div></li>`).join("")}</ul></section>` : ""}
      ${p.bike ? `<section class="hsec"><h2>La bici</h2><p class="pbk" data-noi18n>${esc(p.bike)}</p></section>` : ""}${p.props ? `<section class="hsec" id="pcProps" hidden><h2>Aggiunte alla mappa</h2><div class="hlist"></div></section>` : ""}
      ${!p.hasDone && !p.rides.length && !p.bike && !p.props ? `<section class="hsec"><p class="hsub">Per ora mostra solo il nome.</p></section>` : ""}</div>`;
  panel.querySelectorAll("[data-ride]").forEach((b) => b.addEventListener("click", async () => { b.disabled = true; const r = p.rides[+b.dataset.ride], d = await getShared(r.s).catch(() => null); if (d && d.track) return openSaved(d); b.disabled = false; toast("Questo giro non c'è più"); }));
  const cards = new Map((await loadCards().catch(() => [])).map((c) => [c.id, c])); if (!who.isConnected) return;
  const paint = (n) => { const el = $("#pcDone .hlist"); if (!el) return; el.innerHTML = p.done.slice(0, n).map((c) => row(c.id, c.name, "", cards.get(c.id))).join("") + (p.done.length > n ? `<button type="button" class="hmore linkbtn" id="pAll">Tutte e ${p.done.length}</button>` : ""); const a = $("#pAll"); if (a) a.addEventListener("click", () => paint(Infinity)); };
  // the climbs everybody knows (with a card) first, then the others by name
  p.done.sort((a, b) => (cards.has(b.id) ? 1 : 0) - (cards.has(a.id) ? 1 : 0)); paint(8);
  const box = (n, one, many) => `<div><b data-noi18n>${n}</b><span>${n === 1 ? one : many}</span></div>`; let nums = p.hasDone && p.done.length ? box(p.done.length, "salita fatta", "salite fatte") : ""; $("#pNum").innerHTML = nums;
  if (!p.props) return;
  const rows = await approvedOf(p.uid).catch(() => []); if (!who.isConnected || !rows.length) return;
  const reg = await loadRegions().catch(() => null), top = pointsByArea(rows, (r) => (r.lat == null ? null : regionAt(reg, +r.lat, +r.lon) || COUNTRIES[countryNear(+r.lat, +r.lon)] || null))[0]; if (!who.isConnected) return;
  $("#pNum").innerHTML = nums + box(rows.length, "salita aggiunta", "salite aggiunte"); if (top) $("#pLv").textContent = [LANG === "en" ? top.lv.en : top.lv.it, p.area].filter(Boolean).join(" · ");
  $("#pcProps").hidden = false; $("#pcProps .hlist").innerHTML = rows.slice(0, 40).map((r) => row("usr-" + r.id, r.name, r.elevation ? r.elevation + " m" : "")).join("");
}
async function reportPerson(p) {
  const u = await currentUser(); if (!u) { openAccount(() => reportPerson(p)); return; }
  openDialog(`<form class="dform" id="prep"><div class="dh"><h2>Segnala il profilo</h2><button type="button" class="ib" data-close aria-label="Chiudi">${ICON.close}</button></div><p class="note" data-noi18n>@${esc(p.name)}</p>
    <label>Cosa non va<textarea id="prTxt" rows="4" maxlength="1000" required placeholder="Es.: nome offensivo, si finge un'altra persona."></textarea></label><button type="submit" class="btn pri" style="width:100%">Invia segnalazione</button><p class="note small" id="prMsg" role="status"></p></form>`);
  $("#prep").addEventListener("submit", async (e) => { e.preventDefault(); try { await sendReport("profilo:" + p.name, "@" + p.name, "profilo", $("#prTxt").value, u); $("#prMsg").textContent = "Grazie: segnalazione inviata, la controlliamo."; setTimeout(closeDialog, 1600); } catch (err) { $("#prMsg").textContent = "Non inviata: " + ((err && err.message) || err); } });
}
function rideVisible(on) {
  for (const id of ["route-risk", "route-case", "route-line", "route-hit", "route-surf", "route-tun", "route-riskpt", "route-train"]) if (map.getLayer && map.getLayer(id)) map.setLayoutProperty(id, "visibility", on ? "visible" : "none");
}
function paintRoute() {
  const a = map.getSource && map.getSource("route"), b = map.getSource && map.getSource("route-surf");
  if (!a || !b) return;
  a.setData({ type: "FeatureCollection", features: G.pre ? [{ type: "Feature", properties: { c: "#C8F560" }, geometry: { type: "LineString", coordinates: G.pre.track.map((q) => [q[1], q[0]]) } }] : G.side ? (G.res.noEle ? [{ type: "Feature", properties: { c: "#C8F560" }, geometry: { type: "LineString", coordinates: G.res.track.map((q) => [q[1], q[0]]) } }] : G.rp ? rideFeatures(G.rp) : routeFeatures(G.side)) : [] });
  const k = map.getSource && map.getSource("route-risk");
  if (k) k.setData({ type: "FeatureCollection", features: G.rp && G.risk.length && !G.pre ? [...riskyFeatures(G.rp, G.risk), ...G.risk.map((r) => ({ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [G.rp.side.track[r.a][1], G.rp.side.track[r.a][0]] } }))] : [] });
  b.setData({ type: "FeatureCollection", features: G.res && !G.pre ? surfaceFeatures(G.res.track, G.res.segs) : [] });
  const tn = map.getSource && map.getSource("route-tun");
  if (tn) tn.setData({ type: "FeatureCollection", features: G.res && !G.pre ? tunnelFeatures(G.res.track, G.res.tunnels) : [] });
  const rt = map.getSource && map.getSource("route-train"), it = trainItin();
  if (rt) rt.setData({ type: "FeatureCollection", features: it ? trainFeatures(it) : [] });
}
function fitRoute() {
  if (!G.res && !G.pre) return;
  clearPad();
  const t = (G.pre || G.res).track, lons = t.map((q) => q[1]), lats = t.map((q) => q[0]);
  const pad = DESKTOP() ? { top: 80, bottom: 60, left: 480, right: 60 } : { top: 70, bottom: sheetPx() + 20, left: 30, right: 30 };
  map.fitBounds([[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]], { padding: pad, duration: 900, maxZoom: 13 });
}

/* Giro: the climbs on the route that are closed or busy on the chosen day */
function giroClosuresHtml() {
  const day = isoDay(new Date(Date.now() + G.day * 864e5)), seen = new Set(), rows = [];
  for (const x of G.on || []) {
    const p = closureFor(WC, x.c.lat, x.c.lon), i = p && closureInfo(p, day, LANG);
    if (!i || !i.state || seen.has(p.id)) continue;
    seen.add(p.id); rows.push({ x, p, i });
  }
  if (!rows.length) return "";
  return `<section class="sec evs warn" id="giroWc"><h3>Attenzione: passi chiusi d'inverno sul percorso</h3><ul class="tips">${rows.map(({ x, p, i }) => `<li><span class="pill ${i.tone}">${esc(i.label)}</span> <a href="${esc(climbHash(x.c.id))}">${esc(p.name)}</a> <small class="mu" data-noi18n>km ${num(x.km, 0)}${i.when ? " · " + esc(i.when) : ""}</small></li>`).join("")}</ul></section>`;
}
function giroEventsHtml() {
  const day = isoDay(new Date(Date.now() + G.day * 864e5));
  const ids = G.on.flatMap((x) => [x.c.id, ...((x.c.twins || []).map((t) => t.id))]), ev = onDay(EV, ids, day);
  return ev.length ? `<section class="sec evs warn"><h3>Attenzione: strade chiuse o eventi nel giorno scelto</h3><ul class="tips">${ev.map((e) => evItem(e, true)).join("")}</ul></section>` : "";
}
/* where a descent comes from: the climb whose top is just before it, else a stop with a real name */
function riskFrom(x) {
  const c = (G.on || []).filter((o) => o.km >= x.fromKm - 2 && o.km <= x.fromKm + 0.5).pop();
  if (c) return c.c.name;
  const st = x.after >= 0 && G.stops[x.after];
  return st && st.name ? st.name : "";
}
/* tunnels and cycle lanes on the route (BRouter way tags): for someone who does not know the area */
function tunnelHtml() {
  const r = G.res; if (!r || r.noEle) return "";
  const t = tunnelSummary(r.tunnels), cyc = r.cycM || 0;
  if (!t && cyc < 200) return r.noTun ? "" : `<p class="note small mu" id="gtun">Nessuna galleria sul percorso.</p>`;
  return `<section class="sec" id="gtun"><h3>Gallerie e ciclabili</h3>
    ${t ? `<p><b data-noi18n>${t.n} ${t.n === 1 ? "galleria" : "gallerie"} · ${num(t.m / 1000, 1)} km</b> <span class="mu" data-noi18n>· la più lunga ${esc(t.long.m)} m al km ${num(t.long.km, 1)}</span></p>
      <ul class="tips tunl">${t.list.slice(0, 8).map((x) => `<li data-noi18n>km ${num(x.km, 1)} · ${esc(x.m)} m</li>`).join("")}${t.list.length > 8 ? "<li>…</li>" : ""}</ul>
      <p class="note small">In galleria: luci accese davanti e dietro, anche di giorno, e qualcosa di chiaro o riflettente.</p>` : ""}
    ${cyc >= 200 ? `<p data-noi18n><b>${num(cyc / 1000, 1)} km su ciclabile</b> <span class="mu">(${Math.round(cyc / (r.km * 10))}% del giro)</span></p>
    <p class="note small mu cyk"><i class="ck"></i> <span>Sulla mappa le ciclabili sono magenta. Tratteggiate: coi pedoni o sterrate, si va più piano.</span></p>` : ""}
    ${G.profile !== "safety" ? `<p class="note small mu">«Più ciclabili» cerca piste e strade tranquille, a costo di qualche km in più.</p>` : ""}</section>`;
}
/* steep, twisty descents of the ride (route.mjs riskyDescents): a tip, never an alarm */
function riskHtml() {
  if (sportOf(G.sport).foot) return "";        // fast descents are a bike matter
  if (!G.risk || !G.risk.length) return "";
  return `<section class="sec risk"><h3>Discese impegnative</h3><ul>${G.risk.map((x) => `<li><b>km ${num(x.fromKm, 1)}–${num(x.toKm, 1)}</b>${riskFrom(x) ? ` · ${esc(riskFrom(x))} →` : ""} ${num(x.km, 1)} km al ${num(x.avg, 1)}%, punte ${num(x.max, 0)}%</li>`).join("")}</ul>
    <p class="note small">I freni scaldano: frena a tratti, non tenerli sempre tirati, e rallenta prima delle curve.</p>
    <p class="note small mu">Stima automatica da dati OSM e del terreno: non vede ghiaia, lavori o asfalto bagnato. Non sostituisce la segnaletica né la prudenza.</p></section>`;
}
/* ------------------------------------------------------------------ "Treno + bici" (lib/transit.mjs, cf/transit.js)
   Rick 18/11/2026: from Milano to the Stelvio, cut the plain by regional train. On request only (one search = the
   stations around the first stop + one timetable query per station), so Transitous sees few calls. The train
   covers home -> station; the ride is routed from the station (routeStops). */
let TRULES = { operators: [] };
loadBikeRules().then((r) => { TRULES = r; if (G.tr && giroOn()) renderGiro(); });
function trainKey() { const a = G.stops[0], b = G.stops[1]; return a && b ? [a.lat, a.lon, b.lat, b.lon, G.day, G.start].join(",") : ""; }
function trainItin() { const o = G.tr && G.tr.sel >= 0 && G.tr.opts[G.tr.sel]; return o ? o.its[o.pick] || null : null; }
function routeStops() { const o = G.tr && G.tr.sel >= 0 && G.tr.opts[G.tr.sel]; return o ? [{ lat: o.st.lat, lon: o.st.lon, name: o.st.name }, ...G.stops.slice(1)] : G.stops; }
/* when the ride starts (minutes after midnight): at the train's arrival, else at the Giro's start time */
function rideStartMin() { const it = trainItin(); if (it) return minuteOfDay(itinView(it, TRULES).arr) + 5; const [hh, mm] = (G.start || "08:00").split(":").map(Number); return hh * 60 + (mm || 0); }
function trainWorth() { const a = G.stops[0], b = G.stops[1]; return !!(a && b && distKm(a.lat, a.lon, b.lat, b.lon) >= MIN_KM); }
/* the stations that bring the rider from a to b, soonest first, each with its trains (the Giro and "Bici + treno").
   Closest station is not best (Milano -> Stelvio: the Engadin stations are nearer the top than Tirano but 6 hours of
   trains away): ranked by the estimated time at b, train arrival + the ride (road km at 18 km/h). home = road km all the way */
async function trainOptions(a, b, iso, max) {
  const [rules, st] = await Promise.all([loadBikeRules(), fetch(stopsUrl(b.lat, b.lon, 60)).then((r) => r.json()).catch(() => null)]);
  TRULES = rules;
  const cand = pickStations((st && st.stations) || [], a, b, 15);
  if (!cand.length) return { st, opts: [], none: true };
  const rk = roadKm(await fetch(roadTableUrl([...cand, a], b)).then((r) => r.json()).catch(() => null), cand.length + 1);   // the last one: the ride all the way from home
  const ranked = cand.map((s, i) => ({ ...s, road: rk[i] })).sort((x, y) => guessHours(x) - guessHours(y));
  const best = spreadOut(ranked, max);
  if (!TRIP.until && Date.parse(iso) > Date.now() + 45 * 864e5) await askPlan(a, best[0], iso, { n: 3 });   // far away: first learn where the timetables end, one question instead of five
  const opts = await Promise.all(best.map(async (s) => { const r = await askPlan(a, s, iso, { n: 3 }); return { st: s, src: r.src, down: r.down, its: bikeable(r.its, TRULES), pick: 0 }; }));
  // Intercity and Railjet: asked for the best station only (for the first two when no regional train gets anywhere), Transitous slows down whoever asks a lot
  const soon = (o) => Date.parse(o.its[0].arr) + (o.st.road != null ? o.st.road : o.st.toT * 1.4) / 18 * 3600000, some = opts.filter((o) => o.its.length).sort((x, y) => soon(x) - soon(y));
  await Promise.all((some.length ? some.slice(0, 1) : opts.slice(0, 2)).map(async (o) => { const r = await askPlan(a, o.st, iso, { wide: true }); o.its = bikeable(o.its.concat(r.its), TRULES); o.src = o.src || r.src; }));
  return { st, down: opts.some((o) => o.down), home: rk[cand.length], opts: opts.filter((o) => o.its.length).map((o) => ({ ...o, eta: Date.parse(o.its[0].arr) + (o.st.road != null ? o.st.road : o.st.toT * 1.4) / 18 * 3600000 })).sort((x, y) => x.eta - y.eta) };
}
/* moved: asked again for tomorrow, because today it is too late */
async function trainSearch(moved = false) {
  const a = G.stops[0], b = G.stops[1], key = trainKey();
  G.tr = { key, busy: true, err: "", opts: [], sel: -1, src: null }; renderGiro();
  const { iso, past } = trainFrom(departIso(G.day, G.start)), { st, opts, home, none, down } = await trainOptions(a, b, iso, 5);
  if (!G.tr || G.tr.key !== key) return;
  G.tr.busy = false; G.tr.past = past;
  if (none) { G.tr.err = "Nessuna stazione utile vicino alla prima tappa."; renderGiro(); return; }
  G.tr.opts = opts;
  if (past && G.day === 0 && !stillToday(G.tr.opts.map((o) => o.eta))) {   // in the evening: tomorrow at the hour asked, not an error
    G.day = 1; G.wx = null; await trainSearch(true); fillGiroWeather(G.seq); return;
  }
  const some = G.tr.opts.length; G.tr.moved = moved === true;
  G.tr.opts = G.tr.opts.filter((o) => worthIt(o.eta, Date.parse(iso), home)).slice(0, 2);
  G.tr.src = (G.tr.opts[0] && G.tr.opts[0].src) || (st && st.source) || null;
  if (!G.tr.opts.length) G.tr.err = !some && down ? "Gli orari non rispondono." : some ? "Con i treni che troviamo arrivi più tardi che in bici da casa." : "Nessun treno con la bici a quell'ora: prova un'altra partenza.";
  renderGiro();
}
function trainPick(i) { if (!G.tr) return; G.tr.sel = i; G.tr.back = null; calcSoon(); paintRoute(); renderGiro(); }
/* from the Giro to "Bici + treno" with the same stops: the first by train (the station is chosen there), the rest ridden */
function tripDoor() {
  const st = G.stops.slice(0, MAX_PTS), nm = (s) => ({ lat: s.lat, lon: s.lon, name: s.name || coordText(s.lat, s.lon) }), o = G.tr && G.tr.sel >= 0 && G.tr.opts[G.tr.sel];
  const t = newTrip(st.map(nm), dayStr(new Date(Date.now() + G.day * 864e5)), G.start);
  return `<a class="linkbtn" href="${esc(encodeTrip(o ? { ...insertPt(t, 0, { lat: o.st.lat, lon: o.st.lon, name: o.st.name, st: true }, ["train", "bike"]) } : t))}">Crea il tuo CicloViaggio</a>`;
}
function trainHtml() {
  if (!trainWorth()) return "";
  const t = G.tr && G.tr.key === trainKey() ? G.tr : null;
  const src = t && t.src ? `<p class="note small mu">Orari: <a href="${t.src === "here" ? "https://www.here.com/" : "https://transitous.org/sources/"}" target="_blank" rel="noopener">${t.src === "here" ? "HERE" : "Transitous"}</a> · Regole bici degli operatori: verifica sempre sull'orario ufficiale.</p>` : "";
  if (!t) return `<section class="sec trn" id="gtrain"><h3>Come ci arrivi</h3><p class="note small">Tagli la pianura in treno e parti in bici più vicino alle salite.</p><button type="button" class="btn" id="trGo">Cerca un treno</button> ${tripDoor()}</section>`;
  // a line that runs but is not in our timetables: said, with the operator's page
  const miss = t.busy ? "" : missingLines(TRULES, G.stops[0], G.stops[1]).map((m) => `<p class="note small trmiss"><b data-noi18n>${esc(m.name)}</b> <span>${esc(m.note)}</span> <a href="${esc(m.url)}" target="_blank" rel="noopener">Orari ufficiali</a></p>`).join("");
  const late = t.moved ? `<p class="note small">Per oggi è tardi: ti mostro i treni di domani.</p>` : t.past ? `<p class="note small">L'ora di partenza di oggi è già passata: treni da adesso. Per domani cambia il giorno.</p>` : "";
  if (t.busy) return `<section class="sec trn" id="gtrain"><h3>Come ci arrivi</h3><p class="note">Cerco stazioni e treni…</p></section>`;
  if (t.err) return `<section class="sec trn" id="gtrain"><h3>Come ci arrivi</h3><p class="note">${esc(t.err)}</p>${miss}${late}<button type="button" class="btn" id="trGo">Riprova</button> ${tripDoor()}${src}</section>`;
  const tabs = [`<button type="button" data-tr="-1" aria-pressed="${t.sel < 0}"><b>Tutto in bici</b><small>da casa</small></button>`]
    .concat(t.opts.map((o, i) => `<button type="button" data-tr="${i}" aria-pressed="${t.sel === i}"><b>Treno + bici</b><small data-noi18n>${esc(o.st.name)} ${hm(itinView(o.its[o.pick], TRULES).arr)}</small></button>`)).join("");
  let card = "";
  const it = trainItin();
  if (it) {
    const v = itinView(it, TRULES), tone = { yes: "good", check: "warn", reserve: "warn", no: "bad" }[v.bike] || "warn";
    card = `<div class="trcard"><div class="trh"><span class="tri" aria-hidden="true">${ICON.train}</span><div><b data-noi18n>Andata · ${esc(v.names || "Treno")}</b>
        <span class="mu" data-noi18n>${esc(v.from)} ${hm(v.dep)} → ${esc(v.to)} ${hm(v.arr)} · ${trDur((Date.parse(v.arr) - Date.parse(v.dep)) / 60000)}${v.changes ? " · " + v.changes + (v.changes === 1 ? " cambio" : " cambi") : ""}</span></div></div>
      ${v.ride ? `<p class="note small" data-noi18n>${esc(tr("Parti da casa alle"))} <b>${hm(v.leave)}</b>: ${v.ride} min ${esc(tr("in bici fino a"))} ${esc(v.from)}</p>` : ""}
      <p class="trb"><span class="pill ${tone}"${v.prices[0] ? " data-noi18n" : ""}>${v.prices[0] ? esc(tr(v.prices[0])) : esc({ yes: "Bici a bordo", check: "Bici: da verificare", reserve: "Bici con prenotazione", no: "Bici non ammessa" }[v.bike])}</span></p>
      <p class="note small mu" data-noi18n>${esc(tr(v.rule.note || ""))}</p>
      ${G.eta && !G.busy ? `<p class="note small" data-noi18n>${esc(tr("In bici dalla stazione: all'arrivo verso le"))} <b>${hm(new Date(Date.parse(v.arr) + (G.eta[G.eta.length - 1] + 5) * 60000).toISOString())}</b></p>` : ""}
      ${dayHtml()}
      <div class="actions"><button type="button" class="btn" id="trMore">Altri orari e ritorno</button>${v.tickets.map((x) => `<a class="btn pri" href="${esc(x.url)}" target="_blank" rel="noopener" data-noi18n>Biglietto ${esc(x.op)}</a>`).join("")}</div></div>`;
  }
  return `<section class="sec trn" id="gtrain"><h3>Come ci arrivi</h3><div class="sides trs" role="group" aria-label="Come ci arrivi">${tabs}</div>${late}${card}${miss}${tripDoor()}${src}</section>`;
}
/* "In giornata?": the ride ends at the last stop; back to the station (estimate unless the ride ends there),
   then the first train with the bike, ride home included. One search per outward train and ride. */
function dayPlan() {
  const o = G.tr && G.tr.sel >= 0 && G.tr.opts[G.tr.sel], it = trainItin();
  if (!o || !it || !G.eta || G.busy) return null;
  const last = G.stops[G.stops.length - 1], back = toStation(last, o.st);
  const rideEnd = Date.parse(itinView(it, TRULES).arr) + (G.eta[G.eta.length - 1] + 5) * 60000;
  const ready = rideEnd + (back.min + BUFFER_MIN) * 60000;
  return { o, back, ready, key: o.st.name + "|" + o.pick + "|" + Math.round(ready / 300000) };
}
function dayHtml() {
  const p = dayPlan(); if (!p) return "";
  const d = G.tr.day && G.tr.day.key === p.key ? G.tr.day : null;
  const est = p.back.km ? `<p class="note small mu" data-noi18n>${esc(tr("Contati circa"))} ${p.back.km} km ${esc(tr("dall'ultima tappa alla stazione (stima)."))}</p><button type="button" class="linkbtn" id="trClose">Chiudi il giro alla stazione</button>` : "";
  if (!d || d.busy) return `<div class="trday"><b>In giornata?</b> <span class="mu">Cerco il treno del ritorno…</span></div>`;
  const r = d.res;
  if (r.state === "ok") return `<div class="trday ok"><b>${icon("check", 16)}<span>In giornata</span></b><span data-noi18n>${esc(tr("Ritorno"))} ${hm(r.dep)} ${esc(tr("da"))} ${esc(p.o.st.name)} · ${esc(tr("a casa alle"))} ${hm(r.arr)}</span>${est}</div>`;
  if (r.state === "late") return `<div class="trday warn"><b>${icon("alert", 16)}<span>Rientro tardi</span></b><span data-noi18n>${esc(tr("Il primo treno utile parte alle"))} ${hm(r.dep)}: ${esc(tr("a casa dopo mezzanotte"))} (${hm(r.arr)}).</span>${est}</div>`;
  if (r.state === "next") return `<div class="trday bad"><b>${icon("cross", 16)}<span>Non in giornata</span></b><span data-noi18n>${esc(tr("L'ultimo treno è già partito: il primo è il giorno dopo alle"))} ${hm(r.dep)}. ${esc(tr("Parti prima, accorcia il giro o scegli un'altra stazione."))}</span>${est}</div>`;
  return `<div class="trday bad"><b>${icon("cross", 16)}<span>Non in giornata</span></b><span data-noi18n>${esc(tr("Nessun treno con la bici dopo le"))} ${hm(new Date(p.ready).toISOString())}. ${esc(tr("Parti prima, accorcia il giro o scegli un'altra stazione."))}</span>${est}</div>`;
}
async function dayFetch() {
  const p = dayPlan(); if (!p || (G.tr.day && G.tr.day.key === p.key)) return;
  G.tr.day = { key: p.key, busy: true };
  const j = await fetch(planUrl(p.o.st, G.stops[0], new Date(p.ready).toISOString(), 3, true)).then((r) => r.json()).catch(() => null);
  if (!G.tr || !G.tr.day || G.tr.day.key !== p.key) return;
  G.tr.day = { key: p.key, res: dayTrip(p.ready, (j && j.itineraries) || [], TRULES) };
  if (giroOn()) renderGiro();
}
function wireTrain() {
  const go = $("#trGo"); if (go) go.addEventListener("click", () => trainSearch());
  dayFetch();
  const cl = $("#trClose"); if (cl) cl.addEventListener("click", () => {
    const p = dayPlan(); if (!p || G.stops.length >= MAX_STOPS) return;
    G.stops.push({ lat: p.o.st.lat, lon: p.o.st.lon, id: null, name: p.o.st.name }); G.res = null; syncMarkers(); calcSoon(); giroChanged();
  });
  panel.querySelectorAll("[data-tr]").forEach((b) => b.addEventListener("click", () => trainPick(+b.dataset.tr)));
  const mo = $("#trMore"); if (mo) mo.addEventListener("click", trainDialog);
}
/* other departures of the chosen station, and the trains back home after the ride */
async function trainDialog() {
  const o = G.tr && G.tr.opts[G.tr.sel]; if (!o) return;
  const row = (it, i, cur) => { const v = itinView(it, TRULES); return `<button type="button" class="opt" ${cur != null ? `data-pk="${i}"` : ""} aria-pressed="${i === cur}"><span><b data-noi18n>${hm(v.dep)} → ${hm(v.arr)}</b><small data-noi18n>${esc(v.names)}${v.changes ? " · " + v.changes + (v.changes === 1 ? " cambio" : " cambi") : ""}</small></span></button>`; };
  const back = () => (G.tr.back == null ? `<p class="note">Cerco i treni del ritorno…</p>` : G.tr.back.length ? G.tr.back.map((it, i) => row(it, i, null)).join("") : `<p class="note">Nessun treno con la bici dopo l'arrivo: valuta di tornare in bici o un'altra stazione.</p>`);
  const draw = () => openDialog(`<div class="dform shr"><div class="dh"><h2 data-noi18n>${esc(o.st.name)}</h2><button type="button" class="ib" data-close aria-label="Chiudi">${ICON.close}</button></div>
    <h3>Andata</h3>${o.its.map((it, i) => row(it, i, o.pick)).join("")}<h3 data-noi18n>${esc(tr("Ritorno da"))} ${esc(o.st.name)}</h3>${back()}
    <p class="note small mu">Dopo l'ultima tappa del giro; la strada fino alla stazione non è contata.</p></div>`);
  const d = draw();
  const wire = () => { d.querySelectorAll("[data-pk]").forEach((b) => b.addEventListener("click", () => { o.pick = +b.dataset.pk; G.tr.back = null; renderGiro(); paintRoute(); G.wx = null; fillGiroWeather(G.seq); closeDialog(); })); };
  wire();
  if (G.tr.back == null) {
    const it = o.its[o.pick], end = Date.parse(itinView(it, TRULES).arr) + ((G.eta ? G.eta[G.eta.length - 1] : 0) + 5) * 60000;
    const j = await fetch(planUrl(o.st, G.stops[0], new Date(end).toISOString(), 3, true)).then((r) => r.json()).catch(() => null);
    G.tr.back = bikeable((j && j.itineraries) || [], TRULES);
    if (dlg.open) { draw(); wire(); }
  }
}
/* ------------------------------------------------------------------ "Crea il tuo CicloViaggio" (#/cicloviaggio, lib/trip.mjs)
   Rick 31/12/2026: a page of its own, "una sorta di local maps ma dinamico": where from, where to, and for every stretch
   what is ridden and what goes by train or by a bus that takes bikes, over one or more days. A stretch is asked only when
   its hour is known (the clock runs along the chain) and is kept: few calls to Transitous. */
const TRIP_KEY = "lr_viaggio";
const TRIP = { t: null, a: null, b: null, date: "", start: "08:00", prop: null, got: new Map(), way: new Map(), mk: [], mkey: "", hold: false, drag: false, moved: 0, pick: null, queue: false, ck: null, on: false, open: new Set(), fit: "", until: null, saved: null };
const tripBike = () => (FOOT_PROFILES.has(G.profile) ? "fastbike" : G.profile || "fastbike");
/* one timetable question; beyond the last day of the timetables the same weekday inside them stands for it (said on the card) */
async function askPlan(from, to, iso, { n = 4, home = false, bus = false, wide = false } = {}) {
  const one = (x) => fetch(planUrl(from, to, x, n, home, bus, wide)).then(async (r) => { const j = await r.json(); return r.headers.get("X-Down") ? { ...j, down: true } : j; }).catch(() => null);
  // no answer: once more, but not after a long wait (Transitous is making us queue: asking again makes the queue longer)
  const get = async (x) => { const t0 = Date.now(); let j = await one(x); if ((!j || j.down) && !wide && Date.now() - t0 < 4000) { await later(800); j = await one(x); } return j; };
  let day = TRIP.until ? likeDay(iso, TRIP.until) : { iso, days: 0 }, j = await get(day.iso);
  if (j && j.until && !day.days) { TRIP.until = j.until; day = likeDay(iso, j.until); if (day.days) j = await get(day.iso); }
  return { src: j && j.source, down: !j || !!j.down, like: day.days ? day.iso : null, its: day.days ? shiftIts(j && j.itineraries, day.days) : (j && j.itineraries) || [] };
}
/* the regional trains, then the Intercity and Railjet that take a bike (wide), one after the other */
async function askTrains(from, to, iso, opt) {
  const r = await askPlan(from, to, iso, opt), w = distKm(from.lat, from.lon, to.lat, to.lon) < 50 || r.down ? null : await askPlan(from, to, iso, { ...opt, wide: true });
  return w ? { ...r, src: r.src || w.src, its: r.its.concat(w.its) } : r;
}
/* a ridden stretch: km, metres, minutes. An end BRouter cannot reach moves to OSRM's road; no BRouter at all: OSRM's line with the
   heights of the terrain (lib/dem.mjs), said to be about right. Kept on the device (lib/legstore.mjs) when it is the real one */
const rideOf = (res) => { const side = asSide(res.track), eta = side && etaMinutes(side, myWkg() || 3); return { km: res.km, gain: Math.round(res.gain || 0), min: eta ? eta[eta.length - 1] : res.km / 18 * 60, track: res.track }; };
async function demTile(z, x, y) {
  const r = await fetch(TERRAIN.tiles[0].replace("{z}", z).replace("{x}", x).replace("{y}", y), { signal: AbortSignal.timeout(15000) }); if (!r.ok) return null;
  const im = await createImageBitmap(await r.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" }), cv = document.createElement("canvas"); cv.width = cv.height = 256;
  const c = cv.getContext("2d", { willReadFrequently: true }); c.drawImage(im, 0, 0); im.close(); return c.getImageData(0, 0, 256, 256).data;
}
async function roughRide(km, line) {
  const d = await alongDem(line, km, demTile).catch(() => null);
  return d ? { ...rideOf({ km, gain: d.gain, track: d.track }), rough: true } : { km, gain: 0, min: km / 18 * 60, track: line, rough: true, flat: true };
}
async function askRide(a, b, i = 0, patience = 600000, tell = null) {
  const p = tripBike(), prof = customReady(p) || serverProfile(p), key = legKey(a, b, p), opt = { prio: 1 + i, patience, tell };
  const kept = LEGS.has(legKey(a, b, prof)) ? null : await getLeg(key);
  let { res, busy } = kept ? { res: kept } : await legOf(a, b, prof, opt);
  if (!res) {
    const j = await fetch(osrmUrl([a, b]), { signal: AbortSignal.timeout(8000) }).then((r) => r.json()).catch(() => null), s = osrmSnaps(j), r = j && j.code === "Ok" && j.routes && j.routes[0];
    if (s && s[0] && s[1] && !busy) ({ res } = await legOf(s[0], s[1], serverProfile(p), opt));
    if (!res) return r ? roughRide(r.distance / 1000, r.geometry.coordinates.map((c) => [c[1], c[0]])) : { err: true };
  }
  if (!kept) putLeg(key, { km: res.km, gain: res.gain, track: res.track });
  return rideOf(res);
}
/* brouter.de makes us wait: the stretches on their way get their rough figures now, the real ones take their place later. Not
   before a train: its hours would be asked twice (that stretch waits less, patienceOf) */
const beforeTrain = (t, i) => t.legs.slice(i).some((x) => isTransit(x.m));
function tripRefused() {
  if (!TRIP.on || !TRIP.t) return; const T = TRIP.t;
  T.legs.forEach((l, i) => {
    const k = tripKey(i, 0); if (l.m !== "bike" || beforeTrain(T, i) || !TRIP.got.has(k) || TRIP.got.get(k)) return;
    const w = TRIP.way.get(k) || {}; if (w.asked) return;
    w.asked = true; TRIP.way.set(k, w);
    (async () => {
      if (!w.track) {
        const j = await fetch(osrmUrl([T.pts[i], T.pts[i + 1]]), { signal: AbortSignal.timeout(8000) }).then((r) => r.json()).catch(() => null), r = j && j.code === "Ok" && j.routes && j.routes[0]; if (!r) return;
        Object.assign(w, { km: r.distance / 1000, track: r.geometry.coordinates.map((c) => [c[1], c[0]]), done: 0, of: 1 });
      }
      w.est = await roughRide(w.km, w.track); if (TRIP.on && TRIP.t && TRIP.way.get(k) === w) tripStep();
    })();
  });
}
const ptKey = (p) => (+p.lat).toFixed(4) + "," + (+p.lon).toFixed(4);
const tripKey = (i, ready) => { const l = TRIP.t.legs[i], a = TRIP.t.pts[i], b = TRIP.t.pts[i + 1]; return [l.m, ptKey(a), ptKey(b), l.m === "bike" ? tripBike() : Math.ceil(ready / 300000) + (b.st ? "s" : "")].join("|"); };
async function askLeg(i, ready) {
  const { pts, legs } = TRIP.t, a = pts[i], b = pts[i + 1], l = legs[i];
  if (l.m === "bike") { const k = tripKey(i, 0), T = TRIP.t; return askRide(a, b, i, beforeTrain(T, i) ? 40000 : 600000, (x) => { const w = TRIP.way.get(k) || {}; TRIP.way.set(k, Object.assign(w, x)); if (TRIP.queue) tripRefused(); if (TRIP.on && TRIP.t === T) tripSoon(); }).finally(() => TRIP.way.delete(k)); }
  const opt = { home: !b.st, bus: l.m === "bus" }, from = Math.ceil(ready / 300000) * 300000;
  TRULES = await loadBikeRules();
  let r = await askTrains(a, b, new Date(from).toISOString(), opt), its = goodIts(r.its, TRULES);
  const last = r.its.length ? Math.max(...r.its.map((x) => Date.parse(x.dep))) : 0;
  if (!its.length && last) { r = await askTrains(a, b, new Date(last + 60000).toISOString(), opt); its = goodIts(r.its, TRULES); }   // only trains without bikes: the next ones
  if (l.pick && Date.parse(l.pick) > from && its.length && !its.some((x) => Math.abs(Date.parse(x.dep) - Date.parse(l.pick)) < 60000)) its = mergeIts(its, goodIts((await askTrains(a, b, new Date(Date.parse(l.pick) - 60000).toISOString(), opt)).its, TRULES));
  return its.length ? { its, src: r.src, like: r.like } : { err: true, down: r.down, empty: !r.its.length };
}
const mergeIts = (a, b) => [...a, ...b.filter((x) => !a.some((y) => y.dep === x.dep && y.arr === x.arr))].sort((x, y) => Date.parse(x.dep) - Date.parse(y.dep) || Date.parse(x.arr) - Date.parse(y.arr));
function tripAsk(i, ready) {
  const k = tripKey(i, ready), T = TRIP.t, w = TRIP.way.get(k); if (TRIP.got.has(k)) return TRIP.got.get(k) || (w && w.est) || null;
  TRIP.got.set(k, null);
  askLeg(i, ready).catch(() => ({ err: true, down: true })).then((r) => { TRIP.got.set(k, r); if (TRIP.on && TRIP.t && (TRIP.t === T || TRIP.t.legs.length)) tripStep(); });
  return null;
}
/* the clock again with what is known now; a stretch whose hour is known is asked, the ridden ones all at once */
function tripStep() {
  if (!TRIP.on || !TRIP.t) return;
  TRIP.t.legs.forEach((l, i) => { if (l.m === "bike") tripAsk(i, 0); });
  TRIP.ck = tripClock(TRIP.t, tripAsk);
  paintTimeline(); tripPaint();
}
/* a stretch on its way: its first line and how far it is, a few times a second at most */
let tripT = null;
const tripSoon = () => { if (!tripT) tripT = setTimeout(() => { tripT = null; if (!TRIP.on || !TRIP.t) return; panel.querySelectorAll("[data-prog]").forEach((x) => { x.textContent = wayText(+x.dataset.prog); }); tripPaint(); }, 250); };
function wayText(i) {
  const w = TRIP.way.get(tripKey(i, 0)); if (!w || !w.km) return tr("Calcolo la strada…");
  return tr("Circa") + " " + num(w.km, 0) + " km · " + tr("misuro le salite…") + (w.of > 1 ? " " + Math.round(100 * w.done / w.of) + "%" : "");
}
function tripSet(t) {
  TRIP.t = t; TRIP.prop = null;
  if (t) { try { localStorage.setItem(TRIP_KEY, encodeTrip(t)); } catch { /* private mode */ } }
  tripKeep(t ? TRIP.saved : null);
  if (TRIP.on) { history.replaceState(history.state, "", t ? encodeTrip(t) : "#/cicloviaggio"); lastHash = TRIP.hash = location.hash; }
  if (t) tripStep(); else { try { localStorage.removeItem(TRIP_KEY); } catch { /* private mode */ } TRIP.ck = null; paintTimeline(); tripPaint(); }
}
/* the saved trip this one comes from: { uid, id, name, hash } as it is in the profile, cur = the link as it is now. Kept on
   the device, so after a reload the changes still go to the same trip; another link on the page has nothing to do with it */
function tripKeep(s) {
  TRIP.saved = s ? { ...s, cur: encodeTrip(TRIP.t) } : null;
  try { if (s) localStorage.setItem(TRIP_KEY + "_salvato", JSON.stringify(TRIP.saved)); else localStorage.removeItem(TRIP_KEY + "_salvato"); } catch { /* private mode */ }
}
function tripSavedAs(link) {
  let s = TRIP.saved; if (!s) { try { s = JSON.parse(localStorage.getItem(TRIP_KEY + "_salvato") || "null"); } catch { s = null; } }
  return s && s.id && s.cur === link ? s : null;
}
const tripIs = (id) => { let s = TRIP.saved; if (!s) try { s = JSON.parse(localStorage.getItem(TRIP_KEY + "_salvato") || "null"); } catch { s = null; } return !!s && s.id === id; };
const tripDirty = () => !!TRIP.saved && encodeTrip(TRIP.t) !== TRIP.saved.hash;
/* fresh: a new trip in the profile, also when this one is already there */
async function tripStore(name, fresh = false) {
  const u = await currentUser(); if (!u) { openAccount(() => tripSaveDialog()); return; }
  const s = !fresh && TRIP.saved && TRIP.saved.uid === u.uid ? TRIP.saved : null, d = tripDoc(TRIP.t, TRIP.ck, name || (s && s.name));
  try { const id = await saveTrip(u, d, s && s.id); tripKeep({ uid: u.uid, id, name: d.name, hash: d.hash }); closeDialog(); if (TRIP.on) paintTimeline(); toast(s ? "Modifiche salvate" : "CicloViaggio salvato nel profilo"); }
  catch (err) { toast("Non salvato: " + ((err && err.message) || "errore")); }
}
async function tripSaveDialog() {
  if (!TRIP.t) return;
  const u = await currentUser(); if (!u) { openAccount(() => tripSaveDialog()); return; }
  const s = TRIP.saved && TRIP.saved.uid === u.uid ? TRIP.saved : null;
  const d = openDialog(`<form method="dialog" class="dform" id="tSaveF"><h2>${s ? "Nome o copia" : "Salva il CicloViaggio"}</h2>
    <label class="k" for="tripName">Nome</label><input id="tripName" maxlength="80" value="${esc(s ? s.name : tripTitle(TRIP.t))}">
    <p class="note small mu">Lo ritrovi nel profilo: lo riapri e lo cambi quando vuoi.</p>
    <button type="submit" class="btn pri" value="save">Salva</button>${s ? `<button type="submit" class="btn" value="new">Salva come nuovo</button>` : ""}<button class="btn" value="x">Annulla</button></form>`);
  $("#tSaveF").addEventListener("submit", (e) => { const v = e.submitter ? e.submitter.value : "save"; if (v === "x") return; e.preventDefault(); tripStore($("#tripName").value, v === "new"); });
  d.querySelector("#tripName").select();
}
/* from the profile back to the page: every change there can go into the same trip */
function openTrip(uid, d) {
  const r = reopenTrip(d); if (!r) { toast("Viaggio non leggibile"); return; }
  TRIP.t = r.t; tripKeep({ uid, id: d.id, name: d.name || tripTitle(r.t), hash: d.hash }); TRIP.on = false;
  location.hash = encodeTrip(r.t);
  if (r.moved) toast("La data era passata: ho messo il primo giorno utile", 4000);
}
/* the page's own lines on the map: lime what is ridden, dashed blue what is carried */
function tripPaint() {
  const t = TRIP.on ? TRIP.t : null, pts = t ? t.pts : TRIP.on ? [TRIP.a, TRIP.b].filter(Boolean) : [];
  const fs = t && TRIP.ck ? tripFeatures(t, TRIP.ck, tripLine) : [], key = pts.map(ptKey).join(";") + "|" + fs.length;
  tripMarks(pts);
  const s = map.getSource && map.getSource("trip"), p = map.getSource && map.getSource("trip-pt");
  if (s && p) {
    for (const id of ["c-glow", "c-dot", "c-lab"]) if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", TRIP.on ? "none" : "visible");   // the trip alone
    s.setData({ type: "FeatureCollection", features: fs });
    p.setData({ type: "FeatureCollection", features: pts.map((q) => ({ type: "Feature", properties: { name: q.name || "" }, geometry: { type: "Point", coordinates: [q.lon, q.lat] } })) });
  }
  if (!pts.length || key === TRIP.fit) return;
  TRIP.fit = key; TRIP.box = [...pts.map((q) => [q.lon, q.lat]), ...fs.flatMap((f) => f.geometry.coordinates)]; if (!TRIP.hold) tripFit();   // hold: the rider is working on the map, it stays where it is
}
const tripRide = (i) => { const k = tripKey(i, 0), w = TRIP.way.get(k); return TRIP.got.get(k) || (w && w.est) || null; };
const tripLine = (i) => { const g = tripRide(i) || TRIP.way.get(tripKey(i, 0)); return g && g.track; };
/* ---- the trip written on the map too (Rick 31/12/2026): the places are numbers that can be dragged, a tap adds one, and
   "Scegli sulla mappa" answers any "where?" of the page. On the phone all this is on the enlarged map: the small one scrolls */
const tripPts = () => (TRIP.t ? TRIP.t.pts : [TRIP.a, TRIP.b]);
function tripMarks(pts) {
  const all = TRIP.on ? tripPts() : [], key = all.map((p) => (p ? ptKey(p) : "")).join(";") + !!TRIP.t; if (key === TRIP.mkey || TRIP.drag) return;
  TRIP.mkey = key; TRIP.mk.forEach((m) => m.remove()); TRIP.mk = [];
  all.forEach((p, i) => {
    if (!p || !pts.includes(p)) return;
    const el = document.createElement("div"); el.className = "tmk" + (i === 0 ? " a" : i === all.length - 1 ? " z" : ""); el.dataset.n = i; el.innerHTML = `<b>${i + 1}</b>`;
    const mk = new maplibregl.Marker({ element: el, draggable: true }).setLngLat([p.lon, p.lat]).addTo(map);
    mk.on("dragstart", () => { TRIP.drag = TRIP.hold = true; });
    mk.on("dragend", () => { const q = mk.getLngLat(); TRIP.drag = false; TRIP.moved = Date.now(); tripDrop(i, { lat: +q.lat.toFixed(5), lon: +q.lng.toFixed(5) }); });
    el.addEventListener("click", (e) => { e.stopPropagation(); if (Date.now() - (TRIP.moved || 0) < 400) return; if (TRIP.t) tripPoint(i); });
    TRIP.mk.push(mk);
  });
}
/* the name of a point: the climb it is on, else its town, else the numbers */
async function nameHere(p) {
  const st = await loadIndex().catch(() => null), c = st && nearest(p, st.climbs, 1, 0.3)[0]; if (c) return (c.c || c).name;
  const j = await fetch(reverseUrl(p, LANG), { signal: AbortSignal.timeout(6000) }).then((r) => r.json()).catch(() => null);
  return townOf(j) || coordText(p.lat, p.lon);
}
/* the place i of the trip (or the start / arrival still to confirm) goes to p; its name follows */
function tripPut(i, p) {
  if (TRIP.t) tripSet(movePt(TRIP.t, i, p)); else { TRIP[i ? "b" : "a"] = p; TRIP.prop = null; paintForm(); paintTimeline(); tripPaint(); }
}
function tripName(p, name) {
  const i = tripPts().findIndex((q) => q && q.lat === p.lat && q.lon === p.lon); if (i < 0 || !TRIP.on) return;
  if (TRIP.t) tripSet(namePt(TRIP.t, i, name)); else { TRIP[i ? "b" : "a"].name = name; paintForm(); tripPaint(); }
}
function tripDrop(i, p) {
  const was = TRIP.t, old = tripPts()[i], back = () => { if (was) tripSet(was); else tripPut(i, old); tripBar(null); };
  tripPut(i, { ...p, name: coordText(p.lat, p.lon) }); tripBar({ title: tr("Tappa spostata"), acts: [["Annulla", back]] });
  nameHere(p).then((name) => { const n = tripPts()[i]; if (!n || n.lat !== p.lat || n.lon !== p.lon) return; tripName(p, name); tripBar({ title: tr("Tappa spostata") + ": " + name, acts: [["Annulla", back]] }); });
}
/* the strip at the bottom of the map: what was touched and what can be done with it. acts = [[text, fn, main]] */
function tripBar(o) {
  const box = $("#mapBox"); if (!box) return; let el = $("#tBar"); if (el) el.remove();
  if (!o) { pinOff(); return; }
  el = document.createElement("div"); el.id = "tBar"; el.className = "tbar"; el.setAttribute("role", "status");
  el.innerHTML = `<p data-noi18n><b>${esc(o.title)}</b></p><div>${o.acts.map(([w, , main], k) => `<button type="button" class="btn${main ? " pri" : ""}" data-k="${k}">${w}</button>`).join("")}</div>`;
  el.addEventListener("click", (e) => { e.stopPropagation(); const b = e.target.closest("[data-k]"); if (b) o.acts[+b.dataset.k][1](); });
  box.appendChild(el);
}
function tripBig(on) { const b = $("#mapBox"); if (!b || b.classList.contains("big") === on) return; b.classList.toggle("big", on); map.resize(); if (!on) { TRIP.pick = null; tripBar(null); map.getCanvas().style.cursor = ""; } TRIP.hold = false; tripFit(); }
/* "Scegli sulla mappa": the next tap is the answer, and can be corrected with another tap before saying yes */
function tripPick(title, done) {
  closeDialog(); TRIP.pick = { title, done }; tripBar(null);
  if (!DESKTOP()) tripBig(true); else $("#mapBox").scrollIntoView({ block: "nearest", behavior: "smooth" });
  map.getCanvas().style.cursor = "crosshair"; tripBar({ title: tr("Tocca il punto sulla mappa"), acts: [["Annulla", tripPickOff]] });
}
function tripPickOff() { TRIP.pick = null; map.getCanvas().style.cursor = ""; tripBar(null); if (!DESKTOP()) tripBig(false); }
function tripTap(p) {
  TRIP.hold = true; pinOff(); pinOn(p);
  let name = ""; const at1 = () => ({ ...p, name: name || coordText(p.lat, p.lon) }), my = PT.seq;
  // what is chosen before the town's name has come gets it later
  const late = () => { if (!name) wait.then((n) => tripName(p, n)); };
  const add = (f) => () => { const was = TRIP.t; if (tripFull()) return; const q = at1(); tripSet(f(was, q)); late(); tripBar(null); tripBar({ title: tr("Tappa aggiunta") + (name ? ": " + name : ""), acts: [["Annulla", () => { tripSet(was); tripBar(null); }]] }); };
  const end = (i) => () => { tripPut(i, at1()); late(); tripBar(null); if (TRIP.a && TRIP.b) tripBar({ title: tr("Partenza e arrivo scelti"), acts: [["Trova come arrivarci", () => { tripBig(false); tripBar(null); tripPropose(); }, true]] }); };
  const acts = TRIP.pick ? [["Usa questo punto", () => { const q = at1(), d = TRIP.pick.done; tripPickOff(); d(q); late(); }, true], ["Annulla", tripPickOff]]
    : TRIP.t ? [["Passa di qui", add((t, q) => insertPt(t, legNear(t, q, tripLine), q)), true], ["Vacci dopo l'ultima tappa", add((t, q) => addPt(t, q))], ["Annulla", () => tripBar(null)]]
      : [["Parti da qui", end(0), !TRIP.a], ["Arrivi qui", end(1), !!TRIP.a], ["Annulla", () => tripBar(null)]];
  const show = () => tripBar({ title: name || coordText(p.lat, p.lon), acts });
  show(); const wait = nameHere(p); wait.then((n) => { name = n; if (my === PT.seq && $("#tBar")) show(); });
}
map.on("click", (e) => { if (!TRIP.on || !mapEl.closest("#mapBox") || Date.now() - (TRIP.moved || 0) < 400 || (e.originalEvent.target.closest && e.originalEvent.target.closest(".tmk"))) return; tripTap({ lat: +e.lngLat.lat.toFixed(5), lon: +e.lngLat.lng.toFixed(5) }); });
for (const k of ["dragstart", "zoomstart"]) map.on(k, (e) => { if (TRIP.on && e.originalEvent) TRIP.hold = true; });
function tripFit() {
  if (!TRIP.box || !TRIP.box.length) return;
  const lo = [], la = []; for (const [x, y] of TRIP.box) { lo.push(x); la.push(y); }
  map.fitBounds([[Math.min(...lo), Math.min(...la)], [Math.max(...lo), Math.max(...la)]], { padding: 46, maxZoom: 12, duration: 700 });
}
const dayWord = (ms) => new Date(ms).toLocaleDateString(LOC, { weekday: "short", day: "numeric", month: "short" });
const clk = (ms) => hm(new Date(ms).toISOString());
const upKm = (km, up) => `${num(km, km < 10 ? 1 : 0)} km${up >= 20 ? " · +" + num(up, 0) + " m" : ""}`;
function renderTrip(h) {
  if (TRIP.on && TRIP.hash === h && panel.querySelector(".trip")) { mapToBox(); return tripPaint(); }   // drawn again when the map is ready: what the rider has chosen stays
  setMode("diario"); TRIP.on = true; TRIP.fit = TRIP.mkey = ""; TRIP.hash = h; TRIP.hold = false; TRIP.pick = null;
  let t = decodeTrip(h), link = t && encodeTrip(t);
  if (!t && /^#\/(ciclo)?viaggio$/.test(h) && !TRIP.a) { try { t = decodeTrip(localStorage.getItem(TRIP_KEY)); } catch { /* private mode */ } link = t && encodeTrip(t); if (t && t.date && at(t.date, "23:59") < Date.now()) t.date = null; }
  if (t) TRIP.saved = tripSavedAs(link);
  if (t && !t.date) t.date = firstDate(new Date(), t.start);
  const from = /[?&]a=([^&]+)/.exec(h);              // "Come ci arrivi" of a climb or of the Giro: the arrival is known
  if (!t && from) { const [la, lo, n] = from[1].split(","); if (isFinite(+la) && isFinite(+lo)) { TRIP.t = null; TRIP.prop = null; tripKeep(null); let nm = ""; try { nm = decodeURIComponent(n || ""); } catch { /* bad link */ } TRIP.b = { lat: +la, lon: +lo, name: nm.slice(0, 80) }; } }
  if (t) { TRIP.t = t; TRIP.start = t.start; TRIP.date = t.date; TRIP.a = t.pts[0]; TRIP.b = t.pts[t.pts.length - 1]; }
  if (!TRIP.date || at(TRIP.date, "23:59") < Date.now()) TRIP.date = firstDate(new Date(), TRIP.start);
  panel.innerHTML = `<div class="hm trip">
    <header class="hero"><div class="hsay"><a class="gback" href="#/giro">${ICON.back}<span>Crea il tuo giro</span></a><h1>Crea il tuo CicloViaggio</h1><p>Scegli cosa pedalare e cosa fare in treno, o in bus dove la bici sale. Anche in più giorni, col road book da stampare.</p></div><div id="tForm"></div></header>
    <div class="tbody"><section class="tmain" id="tMain"></section><section class="tmap"><div class="mapbox" id="mapBox"><button type="button" class="tbig" id="tBig"><span class="btn">Scegli e sposta sulla mappa</span></button><button type="button" class="ib tsmall" id="tSmall" aria-label="Chiudi la mappa">${ICON.close}</button></div>
      <p class="note small tkey"><i class="b"></i><span>In bici</span> <i class="t"></i><span>In treno o in bus</span></p><p class="note small thow">Tocca la mappa per aggiungere un posto, trascina un numero per spostarlo.</p></section></div></div>`;
  mapToBox();
  $("#tBig").addEventListener("click", () => { tripBig(true); if (!tripPts().some(Boolean)) tripBar({ title: tr("Tocca il punto da cui parti"), acts: [] }); }); $("#tSmall").addEventListener("click", () => tripBig(false));
  if (!TRIP.a && !TRIP.t) { const k = knownHere(); if (k) TRIP.a = { ...k, name: tr("La mia posizione") }; }
  loadBikeRules().then((r) => { TRULES = r; }); customProfile(tripBike());
  paintForm();
  if (TRIP.t) tripSet(TRIP.t); else { paintTimeline(); tripPaint(); }
}
function paintForm() {
  const el = $("#tForm"); if (!el) return;
  const t = TRIP.t, box = (k, lab, p, empty) => `<button type="button" class="tq" data-q="${k}"><small>${lab}</small>${p ? `<b data-noi18n>${esc(p.name || coordText(p.lat, p.lon))}</b>` : `<b class="mu">${empty}</b>`}</button>`;
  el.className = "tform";
  el.innerHTML = `${t ? "" : box("a", "Parti da", TRIP.a, "Da dove parti?") + box("b", "Arrivi a", TRIP.b, "Salita, paese o stazione")}
    <div class="twhen"><label><small>Giorno</small><input type="date" id="tDate" value="${esc(TRIP.date)}" min="${dayStr(new Date())}"></label><label><small>${t ? "Partenza ogni giorno" : "Partenza"}</small><input type="time" id="tStart" value="${esc(TRIP.start)}"></label></div>
    ${t ? `<button type="button" class="btn" id="tNew">Nuovo viaggio</button>` : `<button type="button" class="btn pri" id="tGo"${TRIP.a && TRIP.b ? "" : " disabled"}>Trova come arrivarci</button>`}`;
  el.querySelectorAll("[data-q]").forEach((b) => b.addEventListener("click", () => tripPlace(b.dataset.q === "a" ? "Da dove parti?" : "Dove vuoi arrivare?", [], (p) => { TRIP[b.dataset.q] = p; TRIP.prop = null; paintForm(); paintTimeline(); tripPaint(); })));
  const when = () => {
    const d = $("#tDate").value, s = $("#tStart").value; if (d) TRIP.date = d; if (s) TRIP.start = s; TRIP.prop = null;
    if (TRIP.t) tripSet({ ...TRIP.t, date: TRIP.date, start: TRIP.start, legs: TRIP.t.legs.map((l) => ({ ...l, pick: undefined })) }); else paintTimeline();
  };
  $("#tDate").addEventListener("change", when); $("#tStart").addEventListener("change", when);
  const go = $("#tGo"); if (go) go.addEventListener("click", tripPropose);
  const nw = $("#tNew"); if (nw) nw.addEventListener("click", () => { tripSet(null); paintForm(); });
}
/* the first answer: the stations that get there soonest, one card each, and the whole way by bike */
async function tripPropose() {
  const a = TRIP.a, b = TRIP.b, P = TRIP.prop = { busy: true, opts: [] }; paintTimeline();
  $("#tMain").scrollIntoView({ block: "start", behavior: "smooth" });
  const t0 = at(TRIP.date, TRIP.start), { opts, down } = await trainOptions(a, b, new Date(t0).toISOString(), 4), x = gapOn(TRULES, a, b);
  // from an area whose trains we do not have (Emilia-Romagna): also with one of them to the hub, its hours guessed and said
  if (x && x.side === "from") {
    const far = await trainOptions(x.hub, b, new Date(t0 + (EST_WAIT + x.est + BUFFER_MIN) * 60000).toISOString(), 4), best = far.opts[0], free = noBooking(opts[0], far.opts, TRULES);
    if (free) opts.splice(free.i, 0, { ...free.opt, gap: x });
    else if (best && (!opts.length || best.eta < opts[0].eta - 15 * 60000)) opts.unshift({ ...best, gap: x });
  }
  // the other way out of that area (Modena - Mantova - Verona), asked for the best station only: shown when it is sooner or, unlike the best, needs no booking
  const y = gapVia(TRULES, a, b), top = opts[0];
  if (y && top) {
    const r = await askTrains(y.hub, top.st, new Date(t0 + (EST_WAIT + y.est + BUFFER_MIN) * 60000).toISOString(), { n: 3 }), its = bikeable(r.its, TRULES).filter((it) => itinView(it, TRULES).bike !== "reserve");
    if (its.length) {
      const o = { ...top, src: r.src, its, pick: 0, gap: y, eta: top.eta + Date.parse(its[0].arr) - Date.parse(top.its[0].arr) }, sooner = o.eta < top.eta - 15 * 60000;
      if (sooner) opts.unshift(o); else if (itinView(top.its[0], TRULES).bike === "reserve" && o.eta < top.eta + 4 * 3600000) opts.splice(1, 0, o);
    }
  }
  if (TRIP.prop !== P) return;
  Object.assign(P, { busy: false, down, opts: opts.slice(0, 4) }); paintTimeline();
}
function propHtml() {
  const P = TRIP.prop;
  if (!P) return `<div class="tempty"><h2>Come funziona</h2><ol><li>Scegli da dove parti e dove vuoi arrivare: una salita, un paese, una stazione.</li><li>Ti proponiamo le stazioni da cui conviene pedalare.</li><li>Poi cambi tu, tratto per tratto: scendi prima, prendi il treno dopo, dormi in un paese, torna da un'altra stazione.</li></ol></div>`;
  if (P.busy) return `<h2>Come ci arrivi</h2><p class="note">Cerco stazioni e treni…</p>`;
  const card = (o, i) => { const v = itinView(o.its[0], TRULES); return `<button type="button" class="topt" data-prop="${i}"><span class="tri" aria-hidden="true">${ICON.train}</span><span class="tot" data-noi18n><b>${o.gap ? esc(o.gap.gap.what) + " " + esc(tr("fino a")) + " " + esc(o.gap.hub.name) + ", " + esc(tr("poi treno fino a")) : esc(tr("Treno fino a"))} ${esc(nice(o.st.name, true))}</b><small>${o.gap ? esc(tr("da")) + " " + esc(o.gap.hub.name) + " " : ""}${hm(o.gap ? v.dep : v.leave)} → ${hm(v.arr)}${o.st.road >= 1 ? ` · ${esc(tr("poi"))} ${num(o.st.road, 0)} km ${esc(tr("in bici"))}` : ""}</small>${o.gap ? `<small>${esc(tr("Gli orari Tper non li abbiamo: il primo tratto è una stima"))}</small>` : ""}${v.bike === "reserve" ? `<small>${esc(tr(PILL.reserve[1]))}</small>` : ""}<small>${esc(tr("A destinazione verso le"))} ${clk(o.eta)}</small></span><span class="go" aria-hidden="true">›</span></button>`; };
  return `<h2>Come ci arrivi</h2>${P.opts.length ? "" : P.down ? `<p class="note">Gli orari non rispondono.</p>` : `<p class="note">Nessun treno con la bici trovato per quell'ora. Puoi comporre il viaggio a mano.</p>`}${P.opts.map(card).join("")}
    <button type="button" class="topt" data-prop="-1"><span class="tri b" aria-hidden="true">${icon("route", 22)}</span><span class="tot"><b>Tutto in bici</b><small>Poi puoi tagliare un pezzo in treno</small></span><span class="go" aria-hidden="true">›</span></button>`;
}
const WAYS = [["bike", "Bici"], ["train", "Treno"], ["bus", "Treno + bus"], ["own", "Altro"]];
const PILL = { yes: ["good", "Bici a bordo"], check: ["warn", "Bici: da verificare"], reserve: ["warn", "Bici con prenotazione"], no: ["bad", "Bici: chiedi prima"] };
function paintTimeline() {
  const el = $("#tMain"); if (!el) return;
  const t = TRIP.t, ck = TRIP.ck;
  if (!t || !ck) {
    el.innerHTML = propHtml();
    el.querySelectorAll("[data-prop]").forEach((b) => b.addEventListener("click", () => {
      const o = TRIP.prop.opts[+b.dataset.prop], base = newTrip([TRIP.a, TRIP.b], TRIP.date, TRIP.start);
      const n = o && { ...base, pts: [base.pts[0], { lat: o.st.lat, lon: o.st.lon, name: nice(o.st.name, true), st: true }, base.pts[1]], legs: [{ m: "train" }, { m: "bike" }] };
      const whole = o && (o.gap ? viaGap(n, 0, o.gap) : n), k = o && o.gap ? 1 : 0;   // k: the stretch of the train on the card, which stays the one chosen
      tripSet(o ? { ...whole, legs: whole.legs.map((l, j) => (j === k ? { ...l, pick: o.its[0].dep } : l)) } : base); paintForm(); panel.scrollTop = 0;
    }));
    return;
  }
  const days = dayTotals(t, ck), many = tripDays(t, ck) > 1 || t.pts.some((p) => p.night), last = t.pts.length - 1;
  const rows = []; let dayShown = 0;
  // a new day is written where it starts: at an arrival after midnight too, the last one included (Rick 31/12/2026)
  const head = (n, ms) => { if (n > dayShown) { dayShown = n; rows.push(`<li class="tday" data-noi18n>${esc(tr("Giorno"))} ${n + 1} · ${esc(dayWord(ms))}</li>`); } };
  t.pts.forEach((p, i) => {
    const inn = i ? ck.legs[i - 1] : null, out = ck.legs[i], day = out && out.day != null ? out.day : null;
    const wc = closureFor(WC, p.lat, p.lon), shut = wc && blocked(wc, dayStr(new Date((inn && inn.arr) || at(t.date, t.start))));
    if (many && i === 0) rows.push(`<li class="tday" data-noi18n>${esc(tr("Giorno"))} 1 · ${esc(dayWord(at(t.date, "12:00")))}</li>`);
    if (inn && inn.arr != null) head(dayNo(t, inn.arr), inn.arr);
    rows.push(`<li class="tpt${i === 0 ? " a" : i === last ? " z" : ""}"><span class="tt" data-noi18n>${inn ? (inn.arr != null ? clk(inn.arr) : "–:–") : out && out.dep != null ? clk(out.dep) : esc(t.start)}</span><i class="dot" aria-hidden="true"></i>
      <span class="tn"><b data-noi18n>${esc(p.name || coordText(p.lat, p.lon))}</b>${shut ? ` <span class="wck">chiuso d'inverno</span>` : ""}</span><button type="button" class="ib" data-pt="${i}" aria-label="Cambia la tappa">${ICON.more}</button></li>`);
    if (p.night && i && i < last) rows.push(`<li class="tnight"><span>Dormi qui</span><button type="button" class="linkbtn" data-wake="${i}">Togli la notte</button></li>`);
    if (i && day != null) head(day, out.dep != null ? out.dep : out.ready);
    if (i < last) rows.push(`<li class="tleg ${t.legs[i].m}">${legCard(i)}</li>`);
  });
  const src = [...TRIP.got.values()].some((g) => g && g.src === "here") ? ["https://www.here.com/", "HERE"] : ["https://transitous.org/sources/", "Transitous"];
  const sv = TRIP.saved, dirty = tripDirty();
  el.innerHTML = `${sv ? `<div class="tsaved${dirty ? " on" : ""}"><p><b data-noi18n>${esc(sv.name)}</b><span>${dirty ? "Modifiche da salvare" : "Salvato nel profilo"}</span></p>${dirty ? `<button type="button" class="btn pri" id="tSaveNow" data-savenow>Salva le modifiche</button>` : ""}</div>` : ""}<ol class="tline">${rows.join("")}</ol>
    <div class="tadd"><button type="button" class="btn" id="tAdd">Aggiungi una tappa</button>${near(t.pts[0], t.pts[last]) ? "" : `<button type="button" class="btn" id="tBack">Aggiungi il ritorno</button>`}${dirty ? `<button type="button" class="btn" data-savenow>Salva le modifiche</button>` : ""}<button type="button" class="btn" id="tSave">${sv ? "Nome o copia" : "Salva"}</button><button type="button" class="btn pri" id="tBook">Road book</button><button type="button" class="btn" id="tShare">Condividi il viaggio</button></div>
    ${days.length ? `<h2>Il viaggio in breve</h2><ul class="tsum">${days.map((d) => `<li${d.ride > 480 ? ` class="hard"` : ""}><b data-noi18n>${many ? esc(dayWord(d.from)) + " · " : ""}${clk(d.from)} → ${dayNo(t, d.to) > d.day ? esc(dayWord(d.to)) + " · " : ""}${clk(d.to)}</b><span data-noi18n>${d.km ? upKm(d.km, d.up) + " · " : ""}${esc(trDur(d.ride))} ${esc(tr("in sella"))}</span>${d.ride > 480 ? `<small>Più di otto ore in sella: aggiungi una notte o taglia un pezzo in treno.</small>` : ""}</li>`).join("")}</ul>` : ""}
    <p class="note small mu">Orari: <a href="${src[0]}" target="_blank" rel="noopener">${src[1]}</a> · Regole bici degli operatori: verifica sempre sull'orario ufficiale.</p>`;
  wireTimeline(el);
}
/* the ridden stretches one after the other, as one ride for the Giro (GPX, navigator, weather) */
function rideRun(i) { const t = TRIP.t; let j = i; while (j + 1 < t.legs.length && t.legs[j + 1].m === "bike" && !t.pts[j + 1].night) j++; return t.pts.slice(i, j + 2); }
function legCard(i) {
  const t = TRIP.t, l = t.legs[i], e = TRIP.ck.legs[i], g = l.m === "own" ? null : e.ready != null || l.m === "bike" ? TRIP.got.get(tripKey(i, e.ready)) : null;
  const seg = `<div class="sides tway" role="group" aria-label="Come fai questo tratto">${WAYS.map(([k, n]) => `<button type="button" data-way="${i}.${k}" aria-pressed="${l.m === k}">${n}</button>`).join("")}</div>`;
  const known = lineBetween(TRULES, t.pts[i], t.pts[i + 1]).map(({ line: m, a, b }) => `<div class="tline2"><p class="note small"><b data-noi18n>${esc(m.name)}</b> <span>${esc(m.note)}</span></p><div class="tacts"><a class="linkbtn" href="${esc(m.url)}" target="_blank" rel="noopener">Orari ufficiali</a>${l.m === "own" ? "" : `<button type="button" class="linkbtn" data-own="${i}" data-noi18n>${esc(tr("Usalo"))} ${esc(a.name)} → ${esc(b.name)}</button>`}</div></div>`).join("");
  const x = l.m === "bike" ? null : gapOn(TRULES, t.pts[i], t.pts[i + 1]), tper = x && (l.m !== "own" || l.what === x.gap.what) ? `<div class="tline2"><p class="note small"><b data-noi18n>${esc(x.gap.name)}.</b> <span>${esc(x.gap.note)}</span></p><div class="tacts">${l.m === "own" ? "" : `<button type="button" class="linkbtn" data-gap="${i}" data-noi18n>${esc(tr("Usa un regionale Tper"))}${x.hub ? " " + esc(tr(x.side === "from" ? "fino a" : "da")) + " " + esc(x.hub.name) : ""}</button>`}<a class="linkbtn" href="${esc(x.gap.url)}" target="_blank" rel="noopener">Orari ufficiali</a></div></div>` : "";
  const cut = `<button type="button" class="linkbtn" data-cut="${i}">Scegli le stazioni</button>`, ins = `<button type="button" class="linkbtn" data-ins="${i}">Tappa in mezzo</button>`;
  if (l.m === "bike") {
    const first = !i || t.legs[i - 1].m !== "bike" || t.pts[i].night;
    const w = TRIP.way.get(tripKey(i, 0)), r = g || (w && w.est);
    const body = r && r.min != null ? `<p class="tbigl" data-noi18n>${r.rough ? tr("Circa") + " " : ""}${upKm(r.km, r.gain)} · ${esc(trDur(r.min))}</p>` : g && g.err ? `<p class="note">Percorso non trovato: sposta una tappa su una strada. <button type="button" class="linkbtn" data-again="${i}">Riprova</button></p>` : `<p class="note" data-prog="${i}" data-noi18n>${esc(wayText(i))}</p>`;
    return `${seg}${body}${r && r.rough ? `<p class="note small">${g ? `Il servizio dei percorsi non risponde: strada e metri sono indicativi. <button type="button" class="linkbtn" data-again="${i}">Riprova</button>` : `Metri indicativi: quelli precisi arrivano tra poco.`}</p>` : ""}<div class="tacts">${first && g && g.min != null ? `<a class="linkbtn" href="#/giro?p=${esc(encodeURIComponent(encodeStops(rideRun(i))))}">Apri nel Giro</a>` : ""}<button type="button" class="linkbtn" data-cut="${i}">Taglia un pezzo in treno</button>${ins}</div>${known}`;
  }
  if (l.m === "own") return `${seg}<form class="town" data-ownf="${i}"><label><small>Mezzo</small><input name="what" maxlength="40" value="${esc(l.what || "")}" placeholder="Es.: bus, navetta, auto"></label><label><small>Parte</small><input name="dep" type="time" value="${esc(l.dep || "")}"></label><label><small>Arriva</small><input name="arr" type="time" value="${esc(l.arr || "")}"></label></form>
    ${e.state === "late" ? `<p class="note bad">A quell'ora non sei ancora arrivato qui: scegli una partenza più tardi.</p>` : e.state === "edit" ? `<p class="note small">Scrivi gli orari: il resto del viaggio si aggiorna.</p>` : e.state === "est" ? `<p class="note small" data-noi18n><b>${esc(tr("Orario stimato"))}: ${clk(e.dep)} → ${clk(e.arr)}</b>. ${esc(tr("Guarda quello vero e scrivilo qui sopra: il resto del viaggio si aggiorna."))}</p>` : ""}${tper}${known}`;
  if (e.ready == null) return `${seg}<p class="note">Aspetto l'orario del tratto prima.</p>`;
  if (!g) return `${seg}<p class="note">Cerco gli orari…</p>`;
  if (!e.it) return `${seg}<p class="note">${g.down ? "Gli orari non rispondono." : g.empty ? "Nessun treno arriva entro un'ora di bici da questa tappa." : l.m === "train" ? "Nessun treno che porta la bici da qui a quell'ora. Prova «Treno + bus» o un'altra stazione." : "Nessun treno o bus trovato da qui a quell'ora."} <button type="button" class="linkbtn" data-again="${i}">Riprova</button></p><div class="tacts">${g.empty ? `<button type="button" class="linkbtn" data-find="${i}">Trova la stazione più comoda</button>` : ""}${cut}${ins}</div>${tper}${known}`;
  const v = itinView(e.it, TRULES), [tone, word] = PILL[v.bike] || PILL.check, off = getOff(e.it), open = TRIP.open.has(i), tail = e.it.legs[e.it.legs.length - 1];
  const home = tail && tail.cat === "self" && /^(BIKE|bicycle)$/i.test(tail.mode || "") ? Math.round((Date.parse(tail.arr) - Date.parse(tail.dep)) / 60000) : 0;
  const rideRow = (r) => `<li data-noi18n><span>${hm(r.dep)} → ${hm(r.arr)}</span><span><b>${esc(nice(r.from.name, true))} → ${esc(nice(r.to.name, true))}</b><small>${esc([r.name, nice(r.agency)].filter(Boolean).join(" · "))}</small></span></li>`;
  return `${seg}${g.like ? `<p class="note small">Orario indicativo: per quel giorno gli orari non sono ancora usciti.</p>` : ""}${v.ride ? `<p class="note small" data-noi18n>${esc(tr("Parti alle"))} <b>${hm(v.leave)}</b>: ${v.ride} min ${esc(tr("in bici fino a"))} ${esc(v.from)}</p>` : ""}
    <ul class="trides">${rides(e.it).map(rideRow).join("")}</ul>${home >= 5 ? `<p class="note small" data-noi18n>${esc(tr("Poi"))} ${home} min ${esc(tr("in bici dalla stazione"))}</p>` : ""}
    <p class="trb"><span class="pill ${tone}">${word}</span>${v.prices.length ? ` <small data-noi18n>${esc(v.prices.map((x) => tr(x)).join(" + "))}</small>` : ""}</p>${v.rule.note ? `<p class="note small mu">${esc(v.rule.note)}</p>` : ""}${v.bike === "reserve" && x && x.side !== "in" ? `<button type="button" class="btn tfree" data-gap="${i}" data-noi18n>${esc(tr("Senza prenotare: regionale Tper"))} ${esc(tr(x.side === "from" ? "fino a" : "da"))} ${esc(x.hub.name)}</button>` : ""}
    ${off.length ? `<select class="toff" data-off="${i}" aria-label="Scendi prima"><option value="">Scendi prima…</option>${off.map((s, k) => `<option value="${k}" data-noi18n>${hm(s.arr)} ${esc(nice(s.name, true))}</option>`).join("")}</select>` : ""}
    <div class="tacts"><button type="button" class="linkbtn" data-more="${i}" aria-expanded="${open}">Altri orari</button>${cut}${v.tickets.map((x) => `<a class="linkbtn" href="${esc(x.url)}" target="_blank" rel="noopener" data-noi18n>${esc(tr("Biglietto"))} ${esc(x.op)}</a>`).join("")}</div>
    ${open ? `<div class="tmore">${e.can.map((it, k) => { const w = itinView(it, TRULES); return `<button type="button" data-pick="${i}.${k}" aria-pressed="${it === e.it}" data-noi18n><b>${hm(w.dep)} → ${hm(w.arr)}</b><small>${esc(w.from)} → ${esc(w.to)}${w.changes ? " · " + w.changes + " " + esc(tr(w.changes === 1 ? "cambio" : "cambi")) : ""}</small></button>`; }).join("")}<button type="button" class="linkbtn" data-later="${i}">Più tardi</button></div>` : ""}${tper}${known}`;
}
function wireTimeline(el) {
  const on = (attr, fn) => el.querySelectorAll(`[data-${attr}]`).forEach((b) => b.addEventListener("click", () => { const [i, k] = b.getAttribute("data-" + attr).split("."); fn(+i, k, b); }));
  const t = TRIP.t, legSet = (i, x) => tripSet({ ...t, legs: t.legs.map((l, k) => (k === i ? { ...l, ...x } : l)) });
  on("way", (i, k) => { if (t.legs[i].m === k) return; TRIP.open.delete(i); tripSet({ ...t, legs: t.legs.map((l, n) => (n === i ? { m: k } : l)) }); });
  on("again", (i) => { if (t.legs[i].m === "bike") TRIP.got.delete(tripKey(i, 0)); TRIP.got.delete(tripKey(i, TRIP.ck.legs[i].ready)); tripStep(); });
  on("more", (i) => { if (!TRIP.open.delete(i)) TRIP.open.add(i); paintTimeline(); });
  on("pick", (i, k) => legSet(i, { pick: TRIP.ck.legs[i].can[+k].dep }));
  on("own", (i) => { if (t.pts.length + 2 > MAX_PTS) return tripFull(true); tripSet(viaLine(t, i, lineBetween(TRULES, t.pts[i], t.pts[i + 1])[0])); });
  on("later", async (i, _, b) => {
    const e = TRIP.ck.legs[i], g = TRIP.got.get(tripKey(i, e.ready)), lastDep = Math.max(...e.can.map((x) => Date.parse(x.dep))); b.disabled = true;
    const r = await askTrains(t.pts[i], t.pts[i + 1], new Date(lastDep + 60000).toISOString(), { home: !t.pts[i + 1].st, bus: t.legs[i].m === "bus" }), n = g.its.length;
    g.its = mergeIts(g.its, goodIts(r.its, TRULES)); if (g.its.length === n) toast("Nessun'altra corsa con la bici"); if (TRIP.on && TRIP.t === t) tripStep();
  });
  el.querySelectorAll("[data-off]").forEach((x) => x.addEventListener("change", () => {
    if (x.value === "") return;
    const i = +x.dataset.off, s = getOff(TRIP.ck.legs[i].it)[+x.value], p = { lat: s.lat, lon: s.lon, name: nice(s.name, true), st: true }, q = t.pts[i + 1];
    tripSet(q.st && !q.night && t.legs[i + 1] && t.legs[i + 1].m === "bike" ? movePt(t, i + 1, p) : insertPt(t, i, p));
  }));
  on("wake", (i) => tripSet({ ...t, pts: t.pts.map((p, k) => (k === i ? { ...p, night: undefined } : p)) }));
  on("ins", (i) => { if (tripFull()) return; tripPlace("Dove passi?", [t.pts[i], t.pts[i + 1]], (p) => tripSet(insertPt(t, i, p))); });
  on("cut", (i) => tripStations(i));
  on("gap", (i) => { if (!tripFull()) tripSet(viaGap(t, i, gapOn(TRULES, t.pts[i], t.pts[i + 1]))); });
  on("find", (i) => tripFind(i));
  on("pt", (i) => tripPoint(i));
  el.querySelectorAll("[data-ownf]").forEach((f) => { f.addEventListener("submit", (e) => e.preventDefault()); f.addEventListener("change", () => legSet(+f.dataset.ownf, { ...(f.dep.value && f.arr.value ? { est: undefined } : {}), dep: f.dep.value, arr: f.arr.value, what: f.what.value.trim() })); });
  $("#tAdd").addEventListener("click", () => { if (tripFull()) return; tripPlace("Dove vai dopo?", [t.pts[t.pts.length - 1]], (p) => tripSet(addPt(t, p))); });
  const bk = $("#tBack"); if (bk) bk.addEventListener("click", () => { if (t.pts.length + 2 > MAX_PTS) return tripFull(true); tripSet(wayBack(t)); });
  $("#tBook").addEventListener("click", printTripBook);
  $("#tSave").addEventListener("click", tripSaveDialog);
  el.querySelectorAll("[data-savenow]").forEach((b) => b.addEventListener("click", () => { b.disabled = true; tripStore().then(() => { b.disabled = false; }); }));
  $("#tShare").addEventListener("click", () => shareLink("CicloViaggio · LocaRide", location.origin + location.pathname + encodeTrip(t)));
}
function tripFull(yes = TRIP.t.pts.length >= MAX_PTS) { if (yes) toast("Il viaggio ha già troppe tappe", 2500); return yes; }
/* the road book of the whole trip (lib/tripbook.mjs): a cover with the map, the plan day by day and what to do before leaving, then a
   page for every ride (stretches ridden one after the other), with its climbs, water, profile and map */
async function printTripBook() {
  const t = TRIP.t, ck = TRIP.ck; if (!t || !ck) return;
  if (ck.end == null) { toast("Prima scegli un treno o scrivi un orario per ogni tratto", 3500); return; }
  const b = $("#tBook"); b.disabled = true; toast("Preparo il road book…", 4000);
  try {
    const st = await loadIndex(), nm = (i) => t.pts[i].name || coordText(t.pts[i].lat, t.pts[i].lon), nDays = tripDays(t, ck), many = nDays > 1;
    const tools = { nice, hm, isBus, onDay: (a, z) => { const n = dayNo(t, +new Date(z)); return n > dayNo(t, +new Date(a)) ? dayWord(z) : ""; }, bikeInfo: (e) => upKm(e.km, e.gain) + " · " + trDur(e.min), rowInfo: (x) => { const r = bikeRule(x, TRULES); return [x.name, nice(x.agency)].filter(Boolean).join(" ") + " · " + tr(PILL[r.bike][1]); } };
    const days = dayTotals(t, ck).map((d) => ({ ...d, label: (many ? tr("Giorno") + " " + (d.day + 1) + " · " : "") + new Date(d.from).toLocaleDateString(LOC, { weekday: "long", day: "numeric", month: "long" }), rows: [], night: "" })), dayOf = (n) => days.find((d) => d.day === n);
    const todo = new Map(), runs = [];
    t.legs.forEach((l, i) => {
      const e = ck.legs[i]; dayOf(e.day).rows.push(...legRows(l, e, nm(i), nm(i + 1), tools));
      if (t.pts[i + 1].night) dayOf(e.day).night = nm(i + 1);
      for (const x of e.it ? rides(e.it) : []) { const r = bikeRule(x, TRULES), op = r.op || nice(x.agency); if (op && !todo.has(op)) todo.set(op, { op: nice(op), price: tr(r.price || ""), note: tr(r.note || ""), url: r.ticket || "" }); }
      const gx = l.m === "own" && ((TRULES.gaps || []).find((g) => g.what === l.what)); if (gx) todo.set(gx.name, { op: gx.name, price: tr(gx.price), note: tr("Scrivi l'orario vero: qui è una stima se non l'hai già fatto."), url: gx.url });
      const own = l.m === "own" && ((TRULES.missing || []).find((m) => m.name.startsWith(l.what || "?"))); if (own) todo.set(own.id, { op: l.what, price: "", note: tr(own.note), url: own.url });
      if (l.m === "bike" && (!i || t.legs[i - 1].m !== "bike" || t.pts[i].night)) runs.push(i);
    });
    const book = [];
    for (const i of runs) {
      const pts = rideRun(i), legs = pts.slice(1).map((_, k) => tripRide(i + k)), track = legs.flatMap((g, k) => (k ? g.track.slice(1) : g.track));
      const side = asSide(track, 300), full = track.length > 1 && track[0][2] != null, rp = full ? rideProfile(track) : null, risk = rp ? riskyDescents(rp, pts) : [], on = climbsOnRoute(track, st.climbs, 0.25).filter((x) => distKm(x.c.lat, x.c.lon, pts[0].lat, pts[0].lon) > 0.3).slice(0, 40);
      const dense = asSide(track, Math.min(4000, Math.max(300, Math.round(side.distance_km * 20)))), poi = await poisNear(dense.track).catch(() => null);
      const snap = await snapClimb(side, 1200, 900, { base: basemap("chiara"), pitch: 0, terrain: false, pad: { top: 40, bottom: 40, left: 40, right: 40 }, marks: on.map((x, k) => ({ n: k + 1, lat: x.c.lat, lon: x.c.lon })), feats: rp ? rideFeatures(rp) : null, risk: risk.length ? riskyFeatures(rp, risk) : null }).catch(() => null);
      let mapImg = null; if (snap) try { mapImg = snap.toDataURL("image/jpeg", 0.8); } catch { /* tainted canvas: SVG route instead */ }
      const eta = full ? etaMinutes(side, myWkg() || 3) : null, e = ck.legs[i];
      book.push({ title: pts.filter((p, k) => p.name && (!k || k === pts.length - 1 || (near(pts[0], pts[pts.length - 1]) && k === Math.floor(pts.length / 2)))).map((p) => p.name).join(" → "), date: new Date(e.dep).toLocaleDateString(LOC, { weekday: "short", day: "numeric", month: "short", year: "numeric" }), start: clk(e.dep), wkg: myWkg() || 3, km: legs.reduce((a, g) => a + g.km, 0), gain: legs.reduce((a, g) => a + g.gain, 0), minutes: legs.reduce((a, g) => a + g.min, 0),
        side, eta, climbs: on.map((x) => ({ name: x.c.name, km: x.km, elevation: x.c.elevation, difficulty: x.c.difficulty })), water: poi ? alongTrack(dense, poi.points.filter((p) => p.kind === "water"), 100).map((x) => ({ km: x.km, name: x.p.name || x.p.label || "" })) : [],
        stops: pts, weather: null, risky: risk.map((x) => ({ fromKm: x.fromKm, toKm: x.toKm, km: x.km, avg: x.avg, max: x.max })), mapImg });
    }
    // the cover's map: the whole line in order, green where it is ridden, blue where it is carried, the places numbered
    const fs = tripFeatures(t, ck, tripLine), line = fs.flatMap((f) => f.geometry.coordinates.map(([x, y]) => [y, x]));
    const ov = await snapClimb({ track: line }, 1200, 900, { base: basemap("chiara"), pitch: 0, terrain: false, pad: { top: 40, bottom: 40, left: 40, right: 40 }, marks: t.pts.map((p, i) => ({ n: i + 1, lat: p.lat, lon: p.lon })).filter((p, i) => t.pts.findIndex((q) => near(q, p)) === i), feats: fs.map((f) => ({ ...f, properties: { c: f.properties.k === "b" ? "#7FC41C" : "#4F86F7" } })) }).catch(() => null);
    let mapImg = null; if (ov) try { mapImg = ov.toDataURL("image/jpeg", 0.8); } catch { /* tainted canvas: no map */ }
    const d0 = new Date(at(t.date, "12:00")), d1 = new Date(ck.end), f = { day: "numeric", month: "short", year: "numeric" };
    const far = t.pts.reduce((m, p) => (distKm(p.lat, p.lon, t.pts[0].lat, t.pts[0].lon) > distKm(m.lat, m.lon, t.pts[0].lat, t.pts[0].lon) ? p : m), t.pts[0]);
    const html = tripBookHtml({ lang: LANG, title: nm(0) + " → " + (far.name || nm(t.pts.length - 1)), date: d0.toLocaleDateString(LOC, f) + (many ? " – " + d1.toLocaleDateString(LOC, f) : ""), mapImg, places: t.pts.map((_, i) => nm(i)), est: ck.legs.some((e) => e.state === "est"), like: [...TRIP.got.values()].some((g) => g && g.like), nDays, days, todo: [...todo.values()], rides: book });
    bookDialog(html, "cicloviaggio_locaride_" + t.date + ".html", tr("Pronto: la mappa del viaggio, il programma con treni e bus, i biglietti da fare e un road book per ogni tratto in bici. Da stampare o salvare in PDF."));
  } catch { toast("Road book non riuscito: riprova", 2500); } finally { if (b.isConnected) b.disabled = false; }
}
/* a road book is opened with a tap of its own: a window opened after a wait is blocked as a popup */
function bookDialog(html, name, text) {
  const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  openDialog(`<div class="dform shr"><div class="dh"><h2>Road book</h2><button type="button" class="ib" data-close aria-label="Chiudi">${ICON.close}</button></div><p class="note" data-noi18n>${esc(text)}</p>
    <div class="actions" style="position:static"><button type="button" class="btn pri" id="rbOpen">Apri</button><button type="button" class="btn" id="rbDl">Scarica</button></div></div>`);
  $("#rbOpen").addEventListener("click", () => { if (!window.open(url, "_blank")) { saveFile(name, html, "text/html"); toast("Road book scaricato: aprilo e stampa"); } });
  $("#rbDl").addEventListener("click", () => saveFile(name, html, "text/html"));
  setTimeout(() => URL.revokeObjectURL(url), 600000);
}
/* what can be done with a place of the chain */
function tripPoint(i) {
  const t = TRIP.t, p = t.pts[i], mid = i > 0 && i < t.pts.length - 1, opt = (k, h) => `<button type="button" class="opt" data-do="${k}"><span><b>${h}</b></span></button>`;
  const d = openDialog(`<div class="dform shr"><div class="dh"><h2 data-noi18n>${esc(p.name || coordText(p.lat, p.lon))}</h2><button type="button" class="ib" data-close aria-label="Chiudi">${ICON.close}</button></div>
    ${opt("move", "Cambia posto")}${mid ? opt("night", p.night ? "Togli la notte" : "Dormi qui") : ""}${t.pts.length > 2 ? opt("out", "Togli la tappa") : ""}</div>`);
  d.querySelectorAll("[data-do]").forEach((b) => b.addEventListener("click", () => {
    const k = b.dataset.do; closeDialog();
    if (k === "out") tripSet(removePt(t, i));
    else if (k === "night") tripSet({ ...t, pts: t.pts.map((q, n) => (n === i ? { ...q, night: p.night ? undefined : true } : q)) });
    else tripPlace("Cambia posto", [t.pts[i - 1], p, t.pts[i + 1]].filter(Boolean), (q) => tripSet(movePt(t, i, q)));
  }));
}
/* rail stations around a place, nearest first (asked once per place) */
const STN = new Map();
function stationsBy(p, km = 45) {
  const k = ptKey(p) + km; if (!STN.has(k)) STN.set(k, fetch(stopsUrl(p.lat, p.lon, km)).then((r) => r.json()).then((j) => { if (!j.source) STN.delete(k); return j.stations || []; }).catch(() => { STN.delete(k); return []; }));
  return STN.get(k);
}
/* one place to choose: our climbs, towns (Nominatim), where I am, or a station near the places given */
function tripPlace(title, around, done) {
  const d = openDialog(`<div class="dform tpick"><div class="dh"><h2>${title}</h2><button type="button" class="ib" data-close aria-label="Chiudi">${ICON.close}</button></div>
    <input type="search" id="tpq" placeholder="Salita, paese o stazione" autocomplete="off" aria-label="Cerca un posto"><ul class="results" id="tpr"></ul></div>`), q = $("#tpq"), ul = $("#tpr");
  let hits = [], sta = [], places = [], timer = null, asked = "";
  const row = (p, sub) => { hits.push(p); return `<li><button type="button" data-h="${hits.length - 1}"><span data-noi18n>${esc(p.name)}</span><small data-noi18n>${esc(sub || "")}</small></button></li>`; };
  const paint = () => {
    const txt = q.value.trim(); hits = [];
    const climbs = txt.length > 1 && FIND ? (findAll(txt, FIND).find((x) => x.k === "salite") || { list: [] }).list.slice(0, 5) : [];
    ul.innerHTML = txt.length > 1 ? (climbs.length ? `<li class="rh">Salite</li>` + climbs.map((c) => row({ lat: c.lat, lon: c.lon, name: c.name, id: c.id }, c.elevation ? c.elevation + " m" : "")).join("") : "")
      + (places.length ? `<li class="rh">Località</li>` + places.map((p) => row({ lat: p.lat, lon: p.lon, name: p.name }, p.sub)).join("") : "")
      + (!climbs.length && !places.length && asked === txt ? `<li class="rno">Non trovo niente con questo nome. Prova con il passo o con il paese più vicino.</li>` : "")
      : `<li><button type="button" data-map><span>Scegli sulla mappa</span></button></li><li><button type="button" data-me><span>La mia posizione</span></button></li>` + sta.map((s) => `<li class="rh" data-noi18n>${esc(tr("Stazioni vicino a"))} ${esc(s.p.name)}</li>` + s.l.map((x) => row({ lat: x.lat, lon: x.lon, name: nice(x.name, true), st: true }, num(x.km, x.km < 10 ? 1 : 0) + " km")).join("")).join("");
  };
  const end = (p) => { TRIP.hold = false; closeDialog(); done(p); };
  ul.addEventListener("click", async (e) => {
    if (e.target.closest("[data-map]")) return tripPick(title, done);
    if (e.target.closest("[data-me]")) { const h = await hereNow(); if (h) { saveHere(h); end({ ...h, name: tr("La mia posizione") }); } else toast("Posizione non disponibile", 2500); return; }
    const b = e.target.closest("[data-h]"); if (b) end(hits[+b.dataset.h]);
  });
  q.addEventListener("input", () => {
    places = []; paint(); clearTimeout(timer); const txt = q.value.trim(); if (txt.length < 3) return;
    timer = setTimeout(async () => {
      const j = await fetch("https://nominatim.openstreetmap.org/search?" + new URLSearchParams({ q: txt, format: "jsonv2", limit: "5", "accept-language": LANG })).then((r) => r.json()).catch(() => null);
      if (q.value.trim() === txt) { const l = placeHits(j, 5); places = l.filter((x) => !x.area || !l.some((y) => !y.area && y.name === x.name)); asked = txt; paint(); }
    }, 450);
  });
  q.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); const b = ul.querySelector("[data-h]"); if (b) b.click(); } });
  findReady().then(() => { if (d.open) paint(); }); paint(); q.focus();
  around.forEach((p) => stationsBy(p).then((l) => { if (l.length) { sta.push({ p, l: l.slice(0, 6) }); if (q.isConnected && !q.value.trim()) paint(); } }));
}
/* a stretch that ends where no train goes (Passo Resia): the stations that get there soonest, the rest is ridden */
async function tripFind(i) {
  if (tripFull()) return;
  const t = TRIP.t, head = `<div class="dh"><h2>Dove scendi?</h2><button type="button" class="ib" data-close aria-label="Chiudi">${ICON.close}</button></div>`;
  const d = openDialog(`<div class="dform shr" id="tFind">${head}<p class="note">Cerco stazioni e treni…</p></div>`), { opts, down } = await trainOptions(t.pts[i], t.pts[i + 1], new Date(TRIP.ck.legs[i].ready).toISOString(), 5), el = $("#tFind");
  if (!d.open || !el) return;
  el.innerHTML = head + (opts.length ? opts.map((o, k) => { const v = itinView(o.its[0], TRULES); return `<button type="button" class="opt" data-st="${k}"><span data-noi18n><b>${esc(nice(o.st.name, true))}</b><small>${hm(v.leave)} → ${hm(v.arr)}${o.st.road != null ? ` · ${esc(tr("poi"))} ${num(o.st.road, 0)} km ${esc(tr("in bici"))}` : ""}</small></span></button>`; }).join("") : down ? `<p class="note">Gli orari non rispondono.</p>` : `<p class="note">Nessun treno con la bici trovato per quell'ora. Puoi comporre il viaggio a mano.</p>`);
  el.querySelectorAll("[data-st]").forEach((b) => b.addEventListener("click", () => { const s = opts[+b.dataset.st].st; closeDialog(); tripSet(insertPt(t, i, { lat: s.lat, lon: s.lon, name: nice(s.name, true), st: true }, ["train", "bike"])); }));
}
/* "from which station to which station" (Rick): the ones near the two ends of a stretch */
async function tripStations(i) {
  if (TRIP.t.pts.length + 2 > MAX_PTS) return tripFull(true);
  const t = TRIP.t, a = t.pts[i], b = t.pts[i + 1], bus = t.legs[i].m === "bus";
  const d = openDialog(`<form class="dform" id="tStF"><div class="dh"><h2>Scegli le stazioni</h2><button type="button" class="ib" data-close aria-label="Chiudi">${ICON.close}</button></div><p class="note" id="tStB">Cerco le stazioni…</p></form>`);
  const [A, B] = await Promise.all([stationsBy(a), stationsBy(b, 60)]);
  const bx = $("#tStB"); if (!d.open || !bx) return;
  if (!A.length || !B.length) { bx.textContent = tr("Nessuna stazione vicina a uno dei due posti: aggiungi una tappa più vicina alla ferrovia."); return; }
  const sel = (n, l, p) => `<label><span data-noi18n>${esc(tr(n === "a" ? "Sali a" : "Scendi a"))}</span><select name="${n}" data-noi18n>${l.slice(0, 40).map((s, k) => `<option value="${k}">${esc(nice(s.name, true))} (${num(s.km, s.km < 10 ? 1 : 0)} km ${esc(tr("da"))} ${esc(p.name)})</option>`).join("")}</select></label>`;
  bx.outerHTML = `<div class="tsta">${sel("a", A, a)}${sel("b", B, b)}</div><p class="note small">Fino alla prima stazione e dopo la seconda si va in bici.</p><button type="submit" class="btn pri">Usa queste stazioni</button>`;
  $("#tStF").addEventListener("submit", (e) => {
    e.preventDefault(); const f = e.target, x = A[+f.a.value], y = B[+f.b.value];
    if (near(x, y)) { toast("Scegli due stazioni diverse", 2500); return; }
    closeDialog(); tripSet(viaStations(t, i, x, y, bus ? "bus" : "train"));
  });
}
/* reorder the stops from the list (Rick 29/11/2026): drag the grip with mouse or finger, or arrow keys on it.
   The row follows the pointer, the others make room; the panel scrolls near its edges, so a stop can go
   from the start to the end of a long list in one drag (or in several). */
function moveStop(from, to) {
  if (to < 0 || to >= G.stops.length || to === from) return false;
  const [s] = G.stops.splice(from, 1); G.stops.splice(to, 0, s); giroChanged(); return true;
}
function wireStopDrag(ol) {
  ol.querySelectorAll("[data-grip]").forEach((h) => {
    h.addEventListener("keydown", (e) => {
      const i = +h.dataset.grip, d = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
      if (!d) return;
      e.preventDefault();
      if (moveStop(i, i + d)) requestAnimationFrame(() => { const b = panel.querySelector(`[data-grip="${i + d}"]`); if (b) b.focus(); });
    });
    h.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      e.preventDefault(); e.stopPropagation();
      const li = h.closest("li"), rows = [...ol.children], from = rows.indexOf(li);
      const tops = rows.map((r) => r.getBoundingClientRect()), hgt = tops[from].height + 4;
      const y0 = e.clientY, st0 = panel.scrollTop;
      let to = from, raf = 0, lastY = y0;
      try { h.setPointerCapture(e.pointerId); } catch { /* pointer gone */ }
      li.classList.add("drag"); ol.classList.add("sorting");
      const place = () => {
        const dy = lastY - y0 + panel.scrollTop - st0, mid = tops[from].top + tops[from].height / 2 + dy;
        to = from;
        rows.forEach((r, k) => { const m = tops[k].top + tops[k].height / 2; if (k < from && mid < m) to = Math.min(to, k); if (k > from && mid > m) to = Math.max(to, k); });
        li.style.transform = `translateY(${dy}px)`;
        rows.forEach((r, k) => { if (r !== li) r.style.transform = k >= Math.min(from, to) && k <= Math.max(from, to) && k !== from ? `translateY(${to > from ? -hgt : hgt}px)` : ""; });
      };
      const edge = () => {
        const b = panel.getBoundingClientRect(), zone = 56;
        const v = lastY < b.top + zone ? -10 : lastY > b.bottom - zone - 70 ? 10 : 0;   // 70: the sticky action bar
        if (v) { panel.scrollTop += v; place(); }
        raf = requestAnimationFrame(edge);
      };
      raf = requestAnimationFrame(edge);
      const move = (ev) => { lastY = ev.clientY; place(); };
      const up = () => {
        cancelAnimationFrame(raf); h.removeEventListener("pointermove", move); h.removeEventListener("pointerup", up); h.removeEventListener("pointercancel", up);
        rows.forEach((r) => { r.style.transform = ""; }); li.classList.remove("drag"); ol.classList.remove("sorting");
        if (!moveStop(from, to)) h.focus();
      };
      h.addEventListener("pointermove", move); h.addEventListener("pointerup", up); h.addEventListener("pointercancel", up);
    });
  });
}
/* the stops calcRoute moved onto their road (a pedestrian square, a private yard: BRouter cannot reach them) */
function movedHtml() {
  const m = G.moved;
  if (!m || !m.stops.length) return "";
  const which = m.stops.length === 1 ? `Tappa ${m.stops[0]} spostata` : `Tappe ${m.stops.slice(0, -1).join(", ")} e ${m.stops[m.stops.length - 1]} spostate`;
  return `<p class="note small">${esc(which)} sulla strada più vicina (${esc(m.m)} m): ${m.stops.length === 1 ? "il punto era" : "i punti erano"} in una zona pedonale o privata.</p>`;
}
function renderGiro() {
  const n = G.stops.length, r = G.res, sd = G.side;
  const stops = G.stops.map((s, i) => `<li data-i="${i}">${n > 1 ? `<button type="button" class="grip" data-grip="${i}" aria-label="Sposta la tappa ${i + 1}: trascina, o frecce su e giù">${ICON.grip}</button>` : ""}<span class="wp ${i === 0 ? "a" : i === n - 1 && i ? "z" : ""}">${i + 1}</span><span class="nm">${esc(stopName(s, i))}</span>
    <button type="button" class="ib sm" data-rm="${i}" aria-label="Togli la tappa ${i + 1}">${ICON.close}</button></li>`).join("");
  let body = "", sum = "";
  if (G.busy) {
    if (G.pre) sum = `<div class="strip" data-peek><div><b>${num(G.pre.km, G.pre.km < 100 ? 1 : 0)}</b><span>km circa</span></div><div><b>…</b><span>dislivello</span></div><div><b>…</b><span>${sportOf(G.sport).foot ? "a piedi" : "in sella"}</span></div><div><b>…</b><span>quota max</span></div></div>`;
    body = `<p class="note" data-peek>${G.pre ? "Calcolo salite, quote e fondo…" : "Calcolo il percorso…"}</p>`;
  }
  else if (G.err) body = `<p class="note" data-peek>${esc(G.err)}</p>`;
  else if (r && sd) {
    const sh = r.noEle ? null : profileShapes(sd, 680, 160, 8), shares = surfaceShares(r.surf), tot = G.eta ? G.eta[G.eta.length - 1] : null;
    sum = `<div class="strip" data-peek>
        <div><b>${num(r.km, r.km < 100 ? 1 : 0)}</b><span>km</span></div>
        <div><b>${r.gain != null ? "+" + esc(r.gain) : "–"}</b><span>dislivello</span></div>
        <div><b>${r.noEle ? "–" : clock(tot)}</b><span>${sportOf(G.sport).foot ? (sportOf(G.sport).pace === "run" ? "di corsa" : "a piedi") : "in sella"}</span></div>
        <div><b>${sh ? esc(sh.hi) : "–"}</b><span>quota max</span></div></div>`;
    body = `${G.gpx && r.noEle ? `<p class="note warn" data-peek>Il file non ha le quote e ora non riesco a leggerle dal terreno: mostro solo la linea.</p>` : G.gpx && G.gpx.rough ? `<p class="note small">Il file non ha le quote: dislivello e profilo sono indicativi, letti dal terreno.</p>` : ""}${r.noEle && !G.gpx ? `<p class="note warn" data-peek>Mostro solo la linea: una tappa non si raggiunge in bici, quindi niente dislivello né fondo. Spostala su una strada vicina.</p>` : ""}${movedHtml()}
      ${sh ? `<figure class="prof" id="giroProf">${profSvg(sd, 170, 8, "Profilo del giro", G.risk, G.rp ? rideColor : null)}
        <figcaption><span>0 km</span><span>${num(r.km, 0)} km</span></figcaption></figure>` : ""}
      ${G.rp ? `<div class="gleg rleg"><b>Salita</b>${UP_STOPS.map((g) => `<span style="--c:${g.color}">${esc(g.label)}</span>`).join("")}<i class="br"></i><b>Piano</b><span style="--c:#FFFFFF"></span><b>Discesa</b>${DOWN_STOPS.map((g) => `<span style="--c:${g.color}">${esc(g.label)}</span>`).join("")}</div>` : ""}
      ${riskHtml()}
      <div id="gtunbox">${tunnelHtml()}</div>
      ${shares.length ? `<div class="surf">${shares.map((x) => `<span class="${esc(x.k)}">${esc(x.k)} ${x.pct}%</span>`).join("")}</div>` : ""}
      <p class="note small mu">Tempo stimato a ${num(myWkg() || 3)} W/kg${myWkg() ? "" : " (impostalo nel profilo)"}, soste escluse.</p>
      ${G.on.length ? `<section class="sec"><h3>Salite sul percorso</h3><div class="cards">${G.on.map((x) => `<a class="card" href="${esc(climbHash(x.c.id))}" style="text-decoration:none;color:inherit"><span class="badge" style="background:${difficultyColor(x.c.difficulty || 0)}">${x.c.difficulty ? x.c.difficulty + "/10" : "–"}</span><span class="nm">${esc(x.c.name)}</span><span class="mt">km ${num(x.km, 0)}${x.c.elevation ? " · " + esc(x.c.elevation) + " m" : ""}</span></a>`).join("")}</div></section>` : ""}
      ${tourHtml()}
      ${giroClosuresHtml()}${giroEventsHtml()}
      <section class="sec" id="gwx"><h3>Meteo lungo il giro</h3>
        <div class="when"><div class="sides" role="group" aria-label="Giorno">${["Oggi", "Domani", "Dopodomani"].map((l, i) => `<button type="button" data-day="${i}" aria-pressed="${G.day === i}">${l}</button>`).join("")}</div>
        <label>Partenza <input type="time" id="gstart" value="${esc(G.start)}" step="900"></label></div>
        <div id="gwxt"><p class="note">Carico…</p></div></section>
      <section class="sec" id="gwater"><h3>Acqua lungo il giro</h3><p class="note">Cerco fontane vicino alla strada…</p></section>`;
  } else body = `<p class="note" data-peek>${n ? "Aggiungi almeno un'altra tappa." : "Tocca la mappa per mettere la partenza, poi le tappe. Puoi toccare anche una salita, o usare «Al giro» nella sua scheda."}</p>`
    + (n ? "" : `<a class="btn pri" href="#/giri" style="display:flex;align-items:center;justify-content:center;text-decoration:none;margin-top:8px">Giri consigliati</a><button type="button" class="btn ggrp" id="ghave">${GROUP_ICON}<span>Ho il link di un gruppo</span></button>`);
  panel.innerHTML = `<div class="handle"></div><div class="cl giro">
    <div class="ph" style="padding:4px 0 10px"><h2>Crea il tuo giro</h2><small>${G.gpx ? "da un GPX" : n ? n + (n === 1 ? " tappa" : " tappe") : "nessuna tappa"}</small>${n ? `<a class="gidea" href="#/giri">Giri consigliati</a>` : `<button type="button" class="gidea" id="gopen">Apri un GPX</button>`}</div>
    ${sum}
    ${G.gpx ? `<div class="gpxr"><b data-noi18n>${esc(G.gpx.name)}</b><p class="note small">La traccia è quella del tuo file, non la ricalcolo.</p><button type="button" class="btn" id="gedit">Modifica il percorso</button></div>` : n ? `<ol class="stops">${stops}</ol>` : ""}
    ${n > 1 && !G.gpx ? `<p class="note small mu">${matchMedia("(hover: hover)").matches ? "Trascina una tappa (in lista o sulla mappa) per spostarla, la linea per passare da un'altra strada." : "Trascina una tappa dalla maniglia o sulla mappa per spostarla. Tieni premuto sulla linea e trascina per passare da un'altra strada."}</p>` : ""}
    <div class="sides sport" role="group" aria-label="Attività">${SPORTS.map((x) => `<button type="button" data-sport="${x.k}" aria-pressed="${G.sport === x.k}">${esc(x.label)}</button>`).join("")}</div>
    ${G.gpx ? "" : `<div class="sides" role="group" aria-label="Tipo di strada">${sportOf(G.sport).profiles.map(([k, l]) => `<button type="button" data-prof="${k}" aria-pressed="${G.profile === k}">${l}</button>`).join("")}</div>
    ${trainHtml()}`}
    ${body}
    ${r ? `<button type="button" class="btn ggrp" id="ggrp">${GROUP_ICON}<span>Inizia il gruppo</span></button>` : ""}
    ${n ? `<div class="actions gact">${r ? `<button type="button" class="btn pri" id="gnav">${ICON.nav}<span>Naviga</span></button><button type="button" class="btn" id="gsave">Salva</button><button type="button" class="btn" id="gshare">Condividi</button>` : ""}
      <button type="button" class="btn gmore" id="gmore" aria-expanded="false" aria-controls="gmenu">${ICON.more}<span>${r ? "Altro" : "Opzioni"}</span></button>
      <div class="gmenu" id="gmenu" role="menu" hidden>${r ? `<button type="button" role="menuitem" id="gsend">Manda al dispositivo</button><button type="button" role="menuitem" id="ggpx">Scarica GPX</button><button type="button" role="menuitem" id="gbook">Road book da stampare</button><button type="button" role="menuitem" id="gprop">Proponi una salita</button>` : ""}<button type="button" role="menuitem" id="gopen">Apri un GPX</button><button type="button" role="menuitem" class="danger" id="gclear">Svuota il giro</button></div></div>` : ""}
  </div>`;
  panel.querySelectorAll("[data-rm]").forEach((b) => b.addEventListener("click", () => { G.stops.splice(+b.dataset.rm, 1); giroChanged(); }));
  const ol = panel.querySelector("ol.stops"); if (ol) wireStopDrag(ol);
  const gm = $("#gmore"), menu = $("#gmenu");
  if (gm && menu) {
    const close = () => { menu.hidden = true; gm.setAttribute("aria-expanded", "false"); document.removeEventListener("pointerdown", away, true); };
    const away = (e) => { if (!e.target.closest("#gmenu, #gmore")) close(); };
    gm.addEventListener("click", () => { const open = menu.hidden; menu.hidden = !open; gm.setAttribute("aria-expanded", String(open)); if (open) { document.addEventListener("pointerdown", away, true); const f = menu.querySelector("button"); if (f) f.focus(); } else close(); });
    menu.addEventListener("keydown", (e) => { if (e.key === "Escape") { close(); gm.focus(); } });
    menu.addEventListener("click", (e) => { if (e.target.closest("button")) close(); });
  }
  panel.querySelectorAll("[data-prof]").forEach((b) => b.addEventListener("click", () => { G.profile = b.dataset.prof; giroChanged(); }));
  panel.querySelectorAll("[data-sport]").forEach((b) => b.addEventListener("click", () => {
    const sp = sportOf(b.dataset.sport); if (sp.k === G.sport) return;
    G.sport = sp.k; G.profile = sp.profiles[0][0];
    setBase(sp.map === "topo" ? "topo" : GIRO_MAP, true);
    if (G.gpx) { if (G.res && !G.res.noEle) G.eta = giroEta(G.side); saveGiro(); renderGiro(); fillGiroWeather(G.seq); return; }   // the same line, another pace
    giroChanged();
  }));
  panel.querySelectorAll("[data-day]").forEach((b) => b.addEventListener("click", () => { G.day = +b.dataset.day; G.wx = null; renderGiro(); fillGiroWeather(G.seq); }));
  const gs = $("#gstart"); if (gs) gs.addEventListener("change", () => { G.start = gs.value || "08:00"; paintGiroWeather(); });
  const gg = $("#ggpx"); if (gg) gg.addEventListener("click", () => { const f = giroFile(); if (f) saveFile(f.name, f.text); });
  const gop = $("#gopen"); if (gop) gop.addEventListener("click", pickGpx);
  const ged = $("#gedit"); if (ged) ged.addEventListener("click", editGpx);
  const ggr = $("#ggrp"); if (ggr) ggr.addEventListener("click", () => groupDialog(true));
  const ghv = $("#ghave"); if (ghv) ghv.addEventListener("click", () => { G.res = null; groupDialog(true); });
  const gsv = $("#gsave"); if (gsv) gsv.addEventListener("click", saveGiroDialog);
  const gpr = $("#gprop"); if (gpr) gpr.addEventListener("click", proposeDialog);
  const gsd = $("#gsend"); if (gsd) gsd.addEventListener("click", () => { const f = giroFile(); if (f) sendToDevice(f.title, f.name, f.text); });
  const gnv = $("#gnav"); if (gnv) gnv.addEventListener("click", navGiro);
  const gh = $("#gshare"); if (gh) gh.addEventListener("click", shareGiroDialog);
  const gb = $("#gbook"); if (gb) gb.addEventListener("click", printRoadbook);
  const gc = $("#gclear"); if (gc) gc.addEventListener("click", clearGiro);
  const gp = $("#giroProf"); if (gp) wireProfile(gp, sd, 170, 8);
  wireTrain(); wireTour();
  if (G.wx) paintGiroWeather();
  if (G.water) paintGiroWater();
  setSheet(S.giroOpen ? S.sheet : "peek", true); S.giroOpen = true;
}

/* ---------------------------------------------------------------- several days (lib/tour.mjs, 24/11/2026)
   Set-up (bike + bags) and fitness -> hours a day and speed on every metre; each day ends in the town or village
   (OpenStreetMap, Overpass) nearest to the day's hours. The choice is remembered on this device. */
const TOUR_KEY = "lr_tour";
const TOUR = (() => { try { return { setup: "bikepacking", fit: "allenato", ...JSON.parse(localStorage.getItem(TOUR_KEY) || "{}") }; } catch { return { setup: "bikepacking", fit: "allenato" }; } })();
TOUR.places = null; TOUR.pkey = ""; TOUR.mk = []; TOUR.rev = {};
function tourPlan() {
  const r = G.res; if (!r || r.noEle || !r.track || r.track.length < 2) return null;
  const n = Math.max(300, Math.min(3000, Math.round(r.km * 2)));
  const side = asSide(r.track, n); if (!side) return null;
  const sp = sportOf(G.sport);
  const st = sp.foot ? (FOOT_SETUPS.find((x) => x.k === TOUR.fsetup) || FOOT_SETUPS[1]) : setupOf(TOUR.setup);
  const ft = sp.foot ? (FOOT_FITNESS.find((x) => x.k === TOUR.ffit) || FOOT_FITNESS[1]) : fitnessOf(TOUR.fit);
  const cum = sp.foot ? footMinutes(side, sp.pace, ft.speed, st.kg) : tourMinutes(side, ft, st.kg), budget = ft.h * 60;
  const cuts = cutDays(cum, budget, TOUR.places || []).map((c) => (c.name ? c : { ...c, name: TOUR.rev[c.i] || null }));
  const names = G.stops.length ? [stopName(G.stops[0], 0), stopName(G.stops[G.stops.length - 1], G.stops.length - 1)] : [STOP_L[0], STOP_L[1]];
  const days = daySummary(side, cum, cuts, names[0], names[1]);
  // metres up per day from the sampled profile add up a little more than the router's filtered total: scale them to it
  const upSum = days.reduce((a, x) => a + x.up, 0);
  if (r.gain > 0 && upSum > 0) days.forEach((x) => { x.up = Math.round(x.up * r.gain / upSum); });
  return { side, cum, budget, st, ft, foot: sp.foot, cuts, days };
}
function tourHtml() {
  const tp = tourPlan(); if (!tp) return "";
  const chip = (g, list, cur) => `<div class="sides" role="group" data-tg="${g}">${list.map((x) => `<button type="button" data-t="${x.k}" aria-pressed="${cur === x.k}" title="${esc(x.note)}">${esc(x.label)}</button>`).join("")}</div>`;
  const one = tp.days.length < 2;
  const days = one ? `<p class="note">Si fa in un giorno: circa ${clock(tp.cum[tp.cum.length - 1])} ${tp.foot ? "di cammino" : "in sella"} con questo assetto.</p>`
    : `<ol class="days">${tp.days.map((d) => `<li><b>Giorno ${d.day}</b><span>${esc(d.from)} → ${esc(d.to)}</span><small>${num(d.km, 0)} km · +${esc(d.up)} m · ${clock(d.min)}</small><button type="button" class="ib sm" data-dgpx="${d.day - 1}" aria-label="GPX del giorno ${d.day}" title="GPX del giorno">GPX</button></li>`).join("")}</ol>
      ${TOUR.places == null ? `<p class="note small mu">Cerco i paesi dove fermarsi…</p>` : ""}
      <button type="button" class="btn" id="gtbook">Road book di tutti i giorni</button>`;
  return `<section class="sec" id="gtour"><h3>Più giorni</h3>
    ${tp.foot ? `<p class="note small">Zaino</p>${chip("fsetup", FOOT_SETUPS, TOUR.fsetup || "rifugi")}
    <p class="note small">Allenamento</p>${chip("ffit", FOOT_FITNESS, TOUR.ffit || "allenato")}
    <p class="note small mu">${esc(tp.st.kg)} kg sulle spalle · circa ${String(tp.ft.h).replace(".", ",")} ore di cammino al giorno, soste escluse.</p>`
    : `<p class="note small">Bici e bagagli</p>${chip("setup", TOUR_SETUPS, TOUR.setup)}
    <p class="note small">Allenamento</p>${chip("fit", FITNESS, TOUR.fit)}
    <p class="note small mu">${esc(tp.st.kg)} kg di bici e bagagli · circa ${String(tp.ft.h).replace(".", ",")} ore in sella al giorno, soste escluse.</p>`}
    ${days}</section>`;
}
function wireTour() {
  const box = $("#gtour"); if (!box) { tourMarks(null); return; }
  box.querySelectorAll("[data-tg] [data-t]").forEach((b) => b.addEventListener("click", () => {
    TOUR[b.parentElement.dataset.tg] = b.dataset.t;
    try { localStorage.setItem(TOUR_KEY, JSON.stringify({ setup: TOUR.setup, fit: TOUR.fit, fsetup: TOUR.fsetup, ffit: TOUR.ffit })); } catch { /* private mode */ }
    renderGiro();
  }));
  const tp = tourPlan();
  box.querySelectorAll("[data-dgpx]").forEach((b) => b.addEventListener("click", () => {
    const d = tp && tp.days[+b.dataset.dgpx]; if (!d) return;
    const tr = tp.side.track.slice(d.a, d.b + 1).map((t, i) => [t[0], t[1], tp.side.elevationProfile[d.a + i]]);
    const nm = `${G.title || "Giro"} - giorno ${d.day}`;
    saveFile(nm.replace(/[^\p{L}\p{N} _-]+/gu, "").trim().replace(/\s+/g, "_") + ".gpx", routeGpx(nm, tr, [{ lat: tr[tr.length - 1][0], lon: tr[tr.length - 1][1], name: d.to, sym: "Lodging" }]));
  }));
  tourMarks(tp && tp.days.length > 1 ? tp : null);
  const tb = $("#gtbook"); if (tb) tb.addEventListener("click", printRoadbook);
  // the towns along the route, once per route
  const key = G.res ? G.res.km.toFixed(2) + ":" + G.res.track.length : "";
  if (tp && tp.days.length > 1 && TOUR.pkey !== key) {
    TOUR.pkey = key; TOUR.places = null; TOUR.rev = {}; TOUR.ph = null;
    fetch("https://overpass-api.de/api/interpreter", { method: "POST", body: "data=" + encodeURIComponent(placesQuery(tp.side.track)), signal: AbortSignal.timeout(12000) })
      .then((r) => r.json()).then((j) => { if (TOUR.pkey !== key) return; TOUR.places = placesOnSide(tp.side.track, j.elements || []); if (giroOn()) renderGiro(); })
      .catch(() => { if (TOUR.pkey !== key) return; TOUR.places = []; if (giroOn()) renderGiro(); });
  }
  // Overpass busy or empty (24/11/2026: 502 "at capacity" for hours): villages and towns near each day's window
  // from Photon (OpenStreetMap, komoot), 5 points per window; a day end still unnamed gets the nearest place's name
  if (tp && TOUR.places != null && !TOUR.ph && TOUR.pkey) {
    TOUR.ph = TOUR.pkey;
    const k0 = TOUR.pkey, want = tp.cuts.filter((c) => !TOUR.places.some((p) => Math.abs(p.i - c.i) < tp.side.track.length * 0.03)).slice(0, 10);
    if (!want.length) TOUR.phDone = k0;
    const pts = [];
    for (const c of want) { const t = tp.cum[c.i]; for (const f of [-0.12, -0.04, 0.05]) { let i = c.i; while (i > 0 && i < tp.cum.length - 1 && (f < 0 ? tp.cum[i] > t + f * tp.budget : tp.cum[i] < t + f * tp.budget)) i += f < 0 ? -1 : 1; pts.push(tp.side.track[i]); } }
    // one request at a time (Photon is a free service: a burst of 50 got 429 without CORS headers, 24/11/2026)
    if (want.length) (async () => {
      const all = [];
      for (const t of pts) {
        if (TOUR.pkey !== k0) return;
        const r = await fetch(`https://photon.komoot.io/reverse?lat=${t[0].toFixed(5)}&lon=${t[1].toFixed(5)}&limit=3&radius=3&osm_tag=place:village&osm_tag=place:town&osm_tag=place:city`, { signal: AbortSignal.timeout(15000) })
          .then((x) => x.json()).catch(() => null);
        for (const f of (r && r.features) || []) all.push({ lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], tags: { name: f.properties.name, place: f.properties.osm_value } });
        await new Promise((ok) => setTimeout(ok, 150));
      }
      if (TOUR.pkey !== k0) return;
      TOUR.places = TOUR.places.concat(placesOnSide(tp.side.track, all)); TOUR.phDone = k0; if (giroOn()) renderGiro();
    })();
  }
  if (tp && TOUR.places != null && TOUR.phDone === TOUR.pkey) {
    const todo = tp.cuts.filter((c) => !c.name && !(c.i in TOUR.rev)).slice(0, 12), k0 = TOUR.pkey;
    todo.forEach((c) => { TOUR.rev[c.i] = null; });
    if (todo.length) (async () => {
      for (const c of todo) {
        const t = tp.side.track[c.i];
        const j = await fetch(`https://photon.komoot.io/reverse?lat=${t[0].toFixed(5)}&lon=${t[1].toFixed(5)}&limit=1&osm_tag=place`, { signal: AbortSignal.timeout(15000) }).then((r) => r.json()).catch(() => null);
        const f = j && j.features && j.features[0], nm = f && f.properties && f.properties.name;
        if (TOUR.pkey !== k0) return;
        if (nm) TOUR.rev[c.i] = nm;
        await new Promise((ok) => setTimeout(ok, 150));
      }
      if (giroOn()) renderGiro();
    })();
  }
}
/* the end of every day but the last on the map: a small numbered flag */
function tourMarks(tp) {
  TOUR.mk.forEach((m) => m.remove()); TOUR.mk = [];
  if (!tp) return;
  tp.days.slice(0, -1).forEach((d) => {
    const el = document.createElement("div"); el.className = "dayend"; el.textContent = "G" + d.day; el.title = "Fine giorno " + d.day + ": " + d.to;
    const t = tp.side.track[d.b];
    TOUR.mk.push(new maplibregl.Marker({ element: el }).setLngLat([t[1], t[0]]).addTo(map));
  });
}

/* weather at the start, at every climb on the way, at the top and at the finish - at the hour you get there */
function keyPoints() {
  const sd = G.side, L = sd.distance_km, n = sd.elevationProfile.length, at = (km) => Math.max(0, Math.min(n - 1, Math.round(km / L * (n - 1))));
  const pts = [{ name: trainItin() ? G.tr.opts[G.tr.sel].st.name : STOP_L[0], i: 0 }];
  for (const x of G.on.slice(0, 6)) pts.push({ name: x.c.name, i: at(x.km) });
  const hi = highestIdx(sd.elevationProfile);
  if (!pts.some((p) => Math.abs(p.i - hi) <= 3)) pts.push({ name: "Punto più alto", i: hi });
  pts.push({ name: STOP_L[1], i: n - 1 });
  return pts.sort((a, b) => a.i - b.i).map((p) => ({ ...p, lat: sd.track[p.i][0], lon: sd.track[p.i][1], ele: sd.elevationProfile[p.i], km: p.i / (n - 1) * L, min: G.eta ? G.eta[p.i] : p.i / (n - 1) * L / 24 * 60 }));
}
async function fillGiroWeather(seq) {
  if (!G.side) return;
  const pts = keyPoints();
  let h = null;
  try { h = await fetchForecast(pts, 3); } catch { h = null; }
  if (seq !== G.seq) return;
  G.wx = { pts, h }; paintGiroWeather();
}
function paintGiroWeather() {
  const el = $("#gwxt"); if (!el || !G.wx) return;
  const { pts, h } = G.wx;
  if (!h) { el.innerHTML = `<p class="note">Meteo non disponibile ora.</p>`; return; }
  const t0 = rideStartMin();
  const base = new Date(); base.setHours(0, 0, 0, 0); base.setDate(base.getDate() + G.day);
  const rows = pts.map((p, k) => {
    const at = new Date(base.getTime() + (t0 + p.min) * 60000), hk = at.getFullYear() + "-" + String(at.getMonth() + 1).padStart(2, "0") + "-" + String(at.getDate()).padStart(2, "0") + "T" + String(at.getHours()).padStart(2, "0") + ":00";
    const H = h[k] || {}, i = (H.time || []).indexOf(hk);
    const x = i >= 0 ? { temp: H.temperature_2m?.[i], pp: H.precipitation_probability?.[i], wind: H.wind_speed_10m?.[i], cape: H.cape?.[i] } : null;
    return `<tr><td>${esc(at.toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" }))}</td><td><b>${esc(p.name)}</b><br><span class="mu">km ${num(p.km, 0)} · ${esc(p.ele)} m</span></td>${x ? `<td><i class="st ${hourState(x)}"></i>${num(x.temp, 0)}°</td><td>${num(x.wind, 0)} km/h</td><td>${esc(x.pp ?? "–")}%</td>` : `<td colspan="3" class="mu">fuori previsione</td>`}</tr>`;
  }).join("");
  el.innerHTML = `<table class="vt wxt"><thead><tr><th>Ora</th><th>Dove</th><th>Temp.</th><th>Vento</th><th>Pioggia</th></tr></thead><tbody>${rows}</tbody></table>`;
}
async function fillGiroWater(seq) {
  if (!G.res || G.res.track.length < 2) return;
  const dense = asSide(G.res.track, Math.min(4000, Math.max(300, Math.round(G.res.km * 20))));
  let r = null;
  try { r = await poisNear(dense.track); } catch { r = null; }
  if (seq !== G.seq) return;
  G.water = r ? { covered: r.covered, list: alongTrack(dense, r.points.filter((p) => p.kind === "water"), 100) } : { covered: false, list: [] };
  paintGiroWater();
}
function paintGiroWater() {
  const el = $("#gwater"); if (!el || !G.water) return;
  const w = G.water.list;
  // gaps: the longest stretch without water
  let gap = 0, prev = 0;
  for (const x of w) { gap = Math.max(gap, x.km - prev); prev = x.km; }
  if (G.res) gap = Math.max(gap, G.res.km - prev);
  el.innerHTML = `<h3>Acqua lungo il giro</h3>${!w.length && !G.water.covered ? `<p class="note">Dati non ancora disponibili in questa zona.</p>` :
    `<p class="note">${w.length ? `<b>${w.length}</b> ${w.length === 1 ? "punto" : "punti"} acqua entro 100 m · tratto più lungo senza: <b>${num(gap, 0)} km</b>` : "Nessun punto acqua mappato entro 100 m: parti con le borracce piene."}</p>
    ${w.length ? `<ul class="tips water">${w.slice(0, 15).map((x) => `<li><b>km ${num(x.km, 0)}</b> · ${esc(x.p.name || x.p.label)}</li>`).join("")}</ul>` : ""}
    <p class="note small mu">Nel GPX con punti utili trovi questi punti e le cime delle salite.</p>`}`;
}
/* the ride as GPX with useful points (summits, water) as waypoints */
function giroFile() {
  if (!G.res) return null;
  const wpts = [];
  G.stops.forEach((s, i) => { if (s.name) wpts.push({ lat: s.lat, lon: s.lon, name: s.name, sym: "Summit" }); else if (i === 0 || i === G.stops.length - 1) wpts.push({ lat: s.lat, lon: s.lon, name: stopName(s, i), sym: "Flag, Blue" }); });
  for (const x of G.on) if (!wpts.some((w) => Math.abs(w.lat - x.c.lat) < 1e-4 && Math.abs(w.lon - x.c.lon) < 1e-4)) wpts.push({ lat: x.c.lat, lon: x.c.lon, ele: x.c.elevation, name: x.c.name, sym: "Summit" });
  for (const x of (G.water && G.water.list) || []) wpts.push({ lat: x.p.lat, lon: x.p.lon, name: "Acqua" + (x.p.name ? " - " + x.p.name : ""), sym: "Drinking Water" });
  const name = G.gpx ? G.gpx.name : "Giro LocaRide " + new Date().toLocaleDateString(LOC);
  const track = G.res.noEle ? G.res.track : G.res.track.map((q) => [q[0], q[1], q[2]]);
  return { title: name, name: "giro_locaride_" + num(G.res.km, 0) + "km.gpx", text: routeGpx(name, track, wpts) };
}
// the saved ride is drawn and routed only inside the Giro (outside it stayed on the map, 31/10)
map.once("load", () => { syncMarkers(); });

/* ------------------------------------------------------------------ interactive profile (lib/profile.mjs)
   A light elevation axis (start, finish and a few round values) and a cursor: move the mouse or the
   finger along the profile and a dot runs along the road on the map, with km, elevation and gradient;
   move the mouse along the road on the map and the cursor follows on the profile. */
let PROF = null;   // { v, fig, h, pad, lo, hi } of the profile on screen
/* W: the drawing width. The page shows it at about its real size: 680 for the wide figures, CW for the climb page
   (on a phone a 680-wide drawing is halved and its 12 px labels become 6 px) */
const CW = 400;
const profSize = () => (DESKTOP() ? [300, 26, 680] : [216, 24, CW]);   // height, padding, width of the climb page's profile
function profSvg(v, h, pad, label, bands = [], colorOf = null, W = 680, byKm = false) {
  const PW = W - AXIS_W, sh = profileShapes(v, PW, h, pad), kms = byKm ? kmShapes(v, PW, h, pad) : null, p = v.elevationProfile || [];
  const ticks = yTicks(p[0], p[p.length - 1], sh.lo, sh.hi, h, pad);
  return `<svg class="pf" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(label)}">
    <g class="ax">${ticks.map((t) => `<line x1="${AXIS_W}" x2="${W}" y1="${t.y}" y2="${t.y}"/><text x="${AXIS_W - 6}" y="${Math.max(11, Math.min(h - 2, t.y + 4))}" class="${t.kind}">${esc(t.e)}</text>`).join("")}</g>
    <g transform="translate(${AXIS_W},0)">${bands.map((b) => { const L = v.distance_km || 1, x = +(b.fromKm / L * PW).toFixed(1); return `<rect class="rk" x="${x}" y="0" width="${+Math.max(3, (b.toKm - b.fromKm) / L * PW).toFixed(1)}" height="${h}"/>`; }).join("")}${kms ? kms.map((s) => `<path d="${s.d}" fill="${s.color}"/>`).join("") : sh.segs.map((s) => `<path d="${s.d}" fill="${colorOf ? colorOf(s.g) : s.color}"/>`).join("")}<path d="${sh.line}" fill="none" class="ln"/>${kms && h > 120 && kms.length > 1 && PW / kms.length >= 23 ? `<g class="kmn">${kms.filter((s) => s.w >= 20).map((s) => `<text x="${s.mid}" y="${h - 6}">${num(s.g, Math.abs(s.g) >= 10 && s.w < 30 ? 0 : 1)}</text>`).join("")}</g>` : ""}
    <g class="cur" visibility="hidden"><line x1="0" x2="0" y1="0" y2="${h}"/><circle r="5.5" cx="0" cy="0"/></g></g></svg><div class="ptip" hidden></div>`;
}
function wireProfile(fig, v, h, pad, W = 680) {
  if (!fig) return;
  const svg = fig.querySelector("svg"), p = v.elevationProfile || [];
  PROF = { v, fig, h, pad, W, lo: Math.min(...p), hi: Math.max(...p) };
  const at = (ev) => { const r = svg.getBoundingClientRect(); return kmAtX(v, (ev.clientX - r.left) / r.width * W - AXIS_W, W - AXIS_W); };
  let hideT = 0;
  svg.addEventListener("pointermove", (ev) => { clearTimeout(hideT); showCursor(at(ev), false); });
  svg.addEventListener("pointerdown", (ev) => { tipDone("prof"); clearTimeout(hideT); showCursor(at(ev), false); });
  svg.addEventListener("pointerleave", (ev) => { if (ev.pointerType === "mouse") hideCursor(); else hideT = setTimeout(hideCursor, 1800); });
  svg.addEventListener("pointercancel", () => { hideT = setTimeout(hideCursor, 1800); });
}
let curRaf = 0, curKm = null, curFromMap = false;
function showCursor(km, fromMap) {
  curKm = km; curFromMap = fromMap;
  if (!curRaf) curRaf = requestAnimationFrame(paintCursor);
}
function paintCursor() {
  curRaf = 0;
  const P = PROF; if (!P || !P.fig.isConnected || curKm == null) return;
  const PW = P.W - AXIS_W, pt = pointAt(P.v, curKm), span = P.hi - P.lo || 1;
  const x = +(curKm / (kmAtX(P.v, PW, PW) || 1) * PW).toFixed(1), y = pt.ele == null ? P.h / 2 : +(P.h - P.pad - (pt.ele - P.lo) / span * (P.h - 2 * P.pad)).toFixed(1);
  const g = P.fig.querySelector(".cur"); g.setAttribute("visibility", "visible"); g.setAttribute("transform", `translate(${x},0)`); g.querySelector("circle").setAttribute("cy", y);
  const tip = P.fig.querySelector(".ptip"), fx = (AXIS_W + x) / P.W;
  tip.hidden = false; tip.textContent = `km ${num(pt.km, 1)} · ${pt.ele != null ? pt.ele + " m" : "–"} · ${num(pt.grade, 1)}%`;
  tip.style.left = (fx * 100).toFixed(1) + "%"; tip.style.transform = `translateX(${fx > 0.75 ? "-100%" : fx < 0.25 ? "0" : "-50%"})`;
  tip.style.setProperty("--c", gradeColor(pt.grade));
  const src = map.getSource && map.getSource("cur");
  if (src && pt.lat != null && !curFromMap) src.setData({ type: "Feature", geometry: { type: "Point", coordinates: [pt.lon, pt.lat] }, properties: {} });
}
function hideCursor() {
  curKm = null;
  if (PROF && PROF.fig.isConnected) { const g = PROF.fig.querySelector(".cur"); if (g) g.setAttribute("visibility", "hidden"); const t = PROF.fig.querySelector(".ptip"); if (t) t.hidden = true; }
  const src = map.getSource && map.getSource("cur"); if (src) src.setData(EMPTY);
}
/* the road on the map drives the profile (mouse only: a finger on the map pans it) */
function mapCursor(e) {
  const P = PROF; if (!P || !P.fig.isConnected) return;
  const f = e.features && e.features[0];
  if (f && f.layer.id === "sel-line" && f.properties.sel !== 1) return;   // the admin preview; the climb itself is selm-line
  const km = kmNear(P.v, e.lngLat.lat, e.lngLat.lng); if (km == null) return;
  const src = map.getSource("cur"); if (src) src.setData({ type: "Feature", geometry: { type: "Point", coordinates: [e.lngLat.lng, e.lngLat.lat] }, properties: {} });
  showCursor(km, true);
}
map.once("style.load", () => { for (const id of ["selm-line", "route-line"]) { map.on("mousemove", id, mapCursor); map.on("mouseleave", id, hideCursor); } });

/* ------------------------------------------------------------------ "Crea post": the climb as a picture (lib/postcard.mjs)
   A second, hidden MapLibre map on the satellite basemap (Sentinel-2 cloudless 2016, CC BY 4.0: it looks like a photo;
   the dark style read as a black slab) (fixed size, preserveDrawingBuffer) shows the chosen side in 3D, looking from the
   start towards the summit; its canvas is the background of the picture. Tiles and DEM come with CORS: no tainted
   canvas. If the snapshot fails (offline, WebGL lost) the picture is drawn on the plain dark background. */
/* o: { base, pitch, terrain, pad } - the giro card uses the map the user sees, from above */
async function snapClimb(v, w, h, o = {}) {
  const t = v.track || [];
  if (t.length < 2 || typeof maplibregl === "undefined") return null;
  const pr = 2, box = document.createElement("div");
  box.style.cssText = `position:fixed;left:-${w + 200}px;top:0;width:${w / pr}px;height:${h / pr}px;pointer-events:none;opacity:0`;
  document.body.appendChild(box);
  let m = null;
  try {
    const bm = o.base || basemap("satellite");
    m = new maplibregl.Map({ container: box, style: bm.style, interactive: false, attributionControl: false, canvasContextAttributes: { preserveDrawingBuffer: true }, pixelRatio: pr, fadeDuration: 0, maxPitch: 75 });
    const ok = await new Promise((res) => { m.once("load", () => res(true)); setTimeout(() => res(false), 15000); });
    if (!ok) return null;
    if (bm.id === "notte") for (const l of m.getStyle().layers) { const pt = notteRoads(l); if (pt) for (const [k, x] of Object.entries(pt)) { try { m.setPaintProperty(l.id, k, x); } catch { /* not this layer */ } } }
    if (bm.id === "export") {   // the shared ride image: no icons or small labels, relief under the roads (lib/maps.mjs EXPORT_MAP)
      for (const l of m.getStyle().layers) if (!exportLayer(l)) m.removeLayer(l.id);
      const under = m.getStyle().layers.find((l) => l.type === "line" || l.type === "symbol");
      m.addSource("hsdem", TERRAIN); m.addLayer({ id: "hs", type: "hillshade", source: "hsdem", paint: bm.hillshade }, under && under.id);
    }
    if (o.terrain !== false) { m.addSource("dem", TERRAIN); m.setTerrain({ source: "dem", exaggeration: 1.35 }); }
    const coords = t.map((q) => [q[1], q[0]]);
    m.addSource("p", { type: "geojson", lineMetrics: true, data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: coords } } });
    m.addLayer({ id: "p-case", type: "line", source: "p", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": bm.id === "export" ? "#F5F7FA" : "#0B0F14", "line-width": 15, "line-opacity": 0.85 } });
    if (o.risk && o.risk.length) {   // road book of a ride: steep, twisty descents under the line, as on the Giro map
      m.addSource("rk", { type: "geojson", data: { type: "FeatureCollection", features: o.risk } });
      m.addLayer({ id: "rk", type: "line", source: "rk", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#FFD60A", "line-width": 26, "line-opacity": 0.75 } }, "p-case");
    }
    if (o.feats && o.feats.length) {   // a ride: the same two-scale line as the Giro map (route.mjs rideFeatures)
      m.addSource("rf", { type: "geojson", data: { type: "FeatureCollection", features: o.feats } });
      m.addLayer({ id: "p-line", type: "line", source: "rf", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["get", "c"], "line-width": 9 } });
    } else m.addLayer({ id: "p-line", type: "line", source: "p", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#F28C38", "line-width": 9, "line-gradient": lineGradient(v) } });
    if (o.marks && o.marks.length) {   // numbered climbs (road book): same numbers as the list and the profile
      m.addSource("mk", { type: "geojson", data: { type: "FeatureCollection", features: o.marks.map((k) => ({ type: "Feature", properties: { n: String(k.n) }, geometry: { type: "Point", coordinates: [k.lon, k.lat] } })) } });
      m.addLayer({ id: "mk-c", type: "circle", source: "mk", paint: { "circle-radius": 13, "circle-color": "#0B0F14", "circle-stroke-color": "#C8F560", "circle-stroke-width": 2.5 } });
      m.addLayer({ id: "mk-t", type: "symbol", source: "mk", layout: { "text-field": ["get", "n"], "text-font": ["Noto Sans Bold"], "text-size": 15, "text-allow-overlap": true, "icon-allow-overlap": true }, paint: { "text-color": "#C8F560" } });
    }
    const b = coords.reduce((bb, q) => bb.extend(q), new maplibregl.LngLatBounds(coords[0], coords[0]));
    // the climb fills the space between the logo and the profile (the title sits on it, with a shadow)
    const H = h / pr, pad = o.pad || { top: H * 0.14, bottom: H * 0.36, left: 30, right: 30 }, pitch = o.pitch ?? 60;
    const cam = m.cameraForBounds(b, { padding: pad, bearing: pitch ? bearingOf(t) : 0 });
    if (cam) m.jumpTo({ center: cam.center, zoom: cam.zoom + (pitch ? 0.15 : 0), bearing: cam.bearing, pitch });
    await new Promise((res) => { m.once("idle", res); setTimeout(res, 20000); });
    const out = document.createElement("canvas"); out.width = w; out.height = h;
    out.getContext("2d").drawImage(m.getCanvas(), 0, 0, w, h);
    return out;
  } catch { return null; } finally { try { if (m) m.remove(); } catch { /* gone */ } box.remove(); }
}
async function postDialog(c, v) {
  openDialog(`<div class="dform shr"><div class="dh"><h2>Crea post</h2><button type="button" class="ib" data-close aria-label="Chiudi">${ICON.close}</button></div>
    <p class="note">${esc(c.name)}${v.side ? " · " + esc(v.side) : ""}: la salita in 3D con i numeri, pronta per Instagram, WhatsApp o Strava.</p>
    <div class="seg" role="group" aria-label="Formato"><button type="button" data-fmt="post" aria-pressed="true">Post 4:5</button><button type="button" data-fmt="story" aria-pressed="false">Storia 9:16</button></div>
    <div class="seg" role="group" aria-label="Sfondo" style="margin-top:8px"><button type="button" data-src="3d" aria-pressed="true">Vista 3D</button><button type="button" data-src="photo" aria-pressed="false">La tua foto</button></div>
    <input type="file" id="pcFile" accept="image/*" hidden>
    <div id="pcFocus" hidden><label class="note small">Sposta la foto <input type="range" id="pcRange" min="0" max="100" value="50" style="width:100%"></label></div>
    <p class="note small mu" id="pcPriv" hidden>La foto resta sul tuo telefono: l'immagine si crea qui, non viene caricata da nessuna parte.</p>
    <div id="pcOut"></div></div>`);
  const st = { fmt: "post", src: "3d", photo: null, focus: 0.5 }, snaps = {};
  let seq = 0;
  const paint = async () => {
    const my = ++seq, out = $("#pcOut"); if (!out) return;
    const sz = st.fmt === "story" ? STORY : POST;
    out.innerHTML = `<p class="note">${st.src === "3d" && !snaps[st.fmt] ? "Preparo l'immagine… (qualche secondo: carico la vista 3D)" : "Preparo l'immagine…"}</p>`;
    try { await Promise.all([document.fonts.load("italic 800 80px 'Barlow Condensed'"), document.fonts.load("700 40px Barlow"), document.fonts.load("500 30px Barlow")]); } catch { /* system font */ }
    let bg = null;
    if (st.src === "photo" && st.photo) bg = st.photo;
    else if (st.src === "3d") { if (!(st.fmt in snaps)) snaps[st.fmt] = await snapClimb(v, sz.w, sz.h); bg = snaps[st.fmt]; }
    if (my !== seq) return;                          // the user changed something meanwhile
    const cv = document.createElement("canvas"); cv.width = sz.w; cv.height = sz.h;
    drawPost(cv.getContext("2d"), c, v, { w: sz.w, h: sz.h, lang: LANG, bg, focus: st.focus, photo: st.src === "photo" && !!st.photo });
    const blob = await new Promise((r) => cv.toBlob(r, "image/jpeg", 0.92));
    const o2 = $("#pcOut"); if (!blob || !o2 || my !== seq) return;
    const name = "locaride_" + String(c.name || "salita").normalize("NFD").replace(/[^\w]+/g, "_").replace(/^_|_$/g, "").toLowerCase() + (st.fmt === "story" ? "_storia" : "") + ".jpg";
    const file = new File([blob], name, { type: "image/jpeg" }), url = URL.createObjectURL(blob);
    const canShare = !!(navigator.canShare && navigator.canShare({ files: [file] }));
    o2.innerHTML = `<img class="shimg" src="${url}" alt="Anteprima del post">
      <div class="actions" style="position:static">${canShare ? `<button type="button" class="btn pri" id="pcGo">Condividi</button>` : ""}<button type="button" class="btn ${canShare ? "" : "pri"}" id="pcDl">Scarica</button></div>`;
    const go = $("#pcGo"); if (go) go.addEventListener("click", async () => { try { await navigator.share({ files: [file], title: c.name + " · LocaRide" }); } catch { /* cancelled */ } });
    $("#pcDl").addEventListener("click", () => { const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); });
  };
  const press = (sel, b) => dlg.querySelectorAll(sel).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  const showPhotoUi = () => { $("#pcFocus").hidden = !(st.src === "photo" && st.photo); $("#pcPriv").hidden = st.src !== "photo"; };
  dlg.querySelectorAll("[data-fmt]").forEach((b) => b.addEventListener("click", () => { press("[data-fmt]", b); st.fmt = b.dataset.fmt; paint(); }));
  dlg.querySelectorAll("[data-src]").forEach((b) => b.addEventListener("click", () => {
    if (b.dataset.src === "photo" && !st.photo) { $("#pcFile").click(); return; }   // pick first, switch when a photo is there
    press("[data-src]", b); st.src = b.dataset.src; showPhotoUi(); paint();
  }));
  $("#pcFile").addEventListener("change", async (e) => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    if (f.size > 25 * 1024 * 1024) { toast("Foto troppo grande (max 25 MB)"); return; }
    try { st.photo = await createImageBitmap(f, { imageOrientation: "from-image" }); }
    catch { try { st.photo = await createImageBitmap(f); } catch { toast("Non riesco ad aprire questa foto"); return; } }
    st.src = "photo"; st.focus = 0.5; $("#pcRange").value = 50;
    press("[data-src]", dlg.querySelector('[data-src="photo"]')); showPhotoUi(); paint();
  });
  let rt = 0;
  $("#pcRange").addEventListener("input", (e) => { st.focus = +e.target.value / 100; clearTimeout(rt); rt = setTimeout(paint, 120); });
  paint();
}

/* ------------------------------------------------------------------ share the ride: link, image, road book (lib/rideout.mjs) */
const giroUrl = () => location.origin + location.pathname + "#/giro?p=" + encodeStops(G.stops) + sportQ();
function rideData() {
  if (!G.res || !G.side) return null;
  const w = G.wx && G.wx.h ? weatherRows() : null;
  return {
    title: G.title || "", date: new Date(Date.now() + G.day * 864e5).toLocaleDateString(LOC, { weekday: "short", day: "numeric", month: "short", year: "numeric" }), lang: LANG,
    start: trainItin() ? hm(itinView(trainItin(), TRULES).arr) : G.start, wkg: myWkg() || 3, url: giroUrl(), km: G.res.km, gain: G.res.gain, minutes: G.eta ? G.eta[G.eta.length - 1] : null,
    side: G.side, eta: G.eta, climbs: G.on.map((x) => ({ name: x.c.name, km: x.km, elevation: x.c.elevation, difficulty: x.c.difficulty })),
    water: ((G.water && G.water.list) || []).map((x) => ({ km: x.km, name: x.p.name || x.p.label || "" })),
    stops: G.stops.map((s, i) => ({ lat: s.lat, lon: s.lon, name: s.name || (i === 0 ? STOP_L[0] : i === G.stops.length - 1 ? STOP_L[1] : "") })), weather: w,
    risky: (G.risk || []).map((x) => ({ fromKm: x.fromKm, toKm: x.toKm, km: x.km, avg: x.avg, max: x.max, after: riskFrom(x) }))
  };
}
/* the same numbers as the weather table of the Giro, for the road book */
function weatherRows() {
  const { pts, h } = G.wx, t0 = rideStartMin();
  const base = new Date(); base.setHours(0, 0, 0, 0); base.setDate(base.getDate() + G.day);
  return pts.map((p, k) => {
    const at = new Date(base.getTime() + (t0 + p.min) * 60000), hk = at.getFullYear() + "-" + String(at.getMonth() + 1).padStart(2, "0") + "-" + String(at.getDate()).padStart(2, "0") + "T" + String(at.getHours()).padStart(2, "0") + ":00";
    const H = h[k] || {}, i = (H.time || []).indexOf(hk);
    return { name: p.name, km: p.km, temp: i >= 0 ? H.temperature_2m?.[i] : null, wind: i >= 0 ? H.wind_speed_10m?.[i] : null, pp: i >= 0 ? H.precipitation_probability?.[i] : null };
  });
}
function shareGiroDialog() {
  openDialog(`<div class="dform shr"><div class="dh"><h2>Condividi il giro</h2><button type="button" class="ib" data-close aria-label="Chiudi">${ICON.close}</button></div>
    <button type="button" class="opt" id="shLink"><span class="oi">${ICON.share}</span><span><b>Link del giro</b><small>${G.gpx ? "Chi lo apre vede il percorso ricalcolato sulle strade: può cambiare in qualche punto" : "Chi lo apre vede lo stesso percorso in LocaRide"}</small></span></button>
    ${G.gpx ? `<button type="button" class="opt" id="shFile"><span class="oi">${icon("download")}</span><span><b>File GPX</b><small>La traccia identica alla tua</small></span></button>` : ""}
    <button type="button" class="opt" id="shImg"><span class="oi"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 16l5-5 4 4 3-3 6 6"/></svg></span><span><b>Immagine</b><small>Per Instagram, WhatsApp, Strava: tracciato, profilo e numeri</small></span></button>
    <button type="button" class="opt" id="shLive"><span class="oi">${LIVE_ICON}</span><span><b>Dove sono adesso</b><small>Chi apre il link ti segue sulla mappa mentre pedali</small></span></button>
    <button type="button" class="opt" id="shGrp"><span class="oi">${GROUP_ICON}</span><span><b>Segui il Gruppetto</b><small>Tutti sulla mappa con questa traccia: chi arriva in cima e quando</small></span></button>
    <div id="shOut"></div></div>`);
  $("#shLive").addEventListener("click", liveDialog); $("#shGrp").addEventListener("click", () => groupDialog());
  $("#shLink").addEventListener("click", () => shareLink("Il mio giro · LocaRide", giroUrl()));
  $("#shImg").addEventListener("click", shareImage);
  const sf = $("#shFile"); if (sf) sf.addEventListener("click", () => { const f = giroFile(); if (f) sendToDevice(f.title, f.name, f.text); });
}
async function shareImage() {
  const d = rideData(), out = $("#shOut"); if (!d || !out) return;
  out.innerHTML = `<p class="note">Preparo l'immagine…</p>`;
  try { await Promise.all([document.fonts.load("italic 800 80px 'Barlow Condensed'"), document.fonts.load("800 80px 'Barlow Condensed'"), document.fonts.load("600 30px Barlow")]); } catch { /* system font */ }
  const cv = document.createElement("canvas"); cv.width = CARD_W; cv.height = CARD_H;
  // behind the route: the map the user is looking at, from above (Rick, 07/11); plain dark if it fails
  const bg = await snapClimb(d.side, CARD_W, MAP_H, { base: EXPORT_MAP, pitch: 0, terrain: false, pad: { top: 100, bottom: 40, left: 30, right: 30 } });
  if (!$("#shOut")) return;
  const credit = EXPORT_MAP.credit;
  drawCard(cv.getContext("2d"), d, undefined, { bg, credit: bg ? credit : null });
  const blob = await new Promise((r) => cv.toBlob(r, "image/png"));
  if (!blob || !$("#shOut")) return;
  const name = "giro_locaride_" + num(d.km, 0) + "km.png", file = new File([blob], name, { type: "image/png" }), url = URL.createObjectURL(blob);
  const canShare = !!(navigator.canShare && navigator.canShare({ files: [file] }));
  out.innerHTML = `<img class="shimg" src="${url}" alt="Anteprima dell'immagine del giro">
    <div class="actions" style="position:static">${canShare ? `<button type="button" class="btn pri" id="shGo">Condividi</button>` : ""}<button type="button" class="btn ${canShare ? "" : "pri"}" id="shDl">Scarica</button></div>`;
  const go = $("#shGo"); if (go) go.addEventListener("click", async () => { try { await navigator.share({ files: [file], title: "Il mio giro · LocaRide" }); } catch { /* cancelled */ } });
  requestAnimationFrame(() => { const dl = $("#shDl"); if (dl) dl.scrollIntoView({ block: "end", behavior: "smooth" }); });
  $("#shDl").addEventListener("click", () => { const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); });
}
/* the road book now carries a real map (07/11 Rick: "manca la mappa"): the light map with the route and the
   numbered climbs, made like the Giro image. The snapshot needs this tab in front (a background tab stops
   drawing), and a window opened after an await is blocked as a popup: so the map is made first, then a small
   dialog opens the road book with a fresh tap. Plain SVG route if the snapshot fails. */
async function printRoadbook() {
  const d = rideData(); if (!d) return;
  const tp = tourPlan();
  if (tp && tp.days.length > 1) return printTourBook(d, tp);
  toast("Preparo il road book…");
  const marks = G.on.map((x, i) => ({ n: i + 1, lat: x.c.lat, lon: x.c.lon })).filter((k) => Number.isFinite(k.lat) && Number.isFinite(k.lon));
  const snap = await snapClimb(d.side, 1200, 900, { base: basemap("chiara"), pitch: 0, terrain: false, pad: { top: 40, bottom: 40, left: 40, right: 40 }, marks,
    feats: G.rp ? rideFeatures(G.rp) : null, risk: G.rp && G.risk.length ? riskyFeatures(G.rp, G.risk) : null }).catch(() => null);
  if (snap) try { d.mapImg = snap.toDataURL("image/jpeg", 0.85); } catch { /* tainted canvas: SVG route instead */ }
  const html = roadbookHtml(d), url = URL.createObjectURL(new Blob([html], { type: "text/html" })), name = "roadbook_locaride_" + num(d.km, 0) + "km.html";
  openDialog(`<div class="dform shr"><div class="dh"><h2>Road book</h2><button type="button" class="ib" data-close aria-label="Chiudi">${ICON.close}</button></div>
    <p class="note">Pronto: mappa, salite numerate, profilo, orari e meteo lungo il giro. Da stampare o salvare in PDF.</p>
    <div class="actions" style="position:static"><button type="button" class="btn pri" id="rbOpen">Apri</button><button type="button" class="btn" id="rbDl">Scarica</button></div></div>`);
  $("#rbOpen").addEventListener("click", () => { if (!window.open(url, "_blank")) { saveFile(name, html, "text/html"); toast("Road book scaricato: aprilo e stampa"); } });
  $("#rbDl").addEventListener("click", () => saveFile(name, html, "text/html"));
  setTimeout(() => URL.revokeObjectURL(url), 600000);
}

/* several days (24/11/2026): a cover with the days, then one road book per day, each with its own map */
async function printTourBook(d0, tp) {
  toast(`Preparo il road book di ${tp.days.length} giorni…`);
  const d = { ...d0, side: tp.side, eta: tp.cum, start: G.start, date: "",
    setup: `${tp.st.label} · ${tp.ft.label} · ${tp.st.kg} kg · ~${String(tp.ft.h).replace(".", ",")} h/giorno` };
  const imgs = [];
  for (const day of tp.days) {
    const dr = dayRide(d, day);
    const marks = dr.climbs.map((c, i) => { const x = G.on.find((o) => o.c.name === c.name); return x ? { n: i + 1, lat: x.c.lat, lon: x.c.lon } : null; }).filter(Boolean);
    const snap = await snapClimb(dr.side, 1200, 900, { base: basemap("chiara"), pitch: 0, terrain: false, pad: { top: 40, bottom: 40, left: 40, right: 40 }, marks }).catch(() => null);
    let img = null; if (snap) try { img = snap.toDataURL("image/jpeg", 0.8); } catch { /* tainted canvas: SVG route instead */ }
    imgs.push(img);
  }
  const html = roadbookTourHtml(d, tp.days, imgs), url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  const name = "roadbook_locaride_" + tp.days.length + "giorni_" + num(d.km, 0) + "km.html";
  openDialog(`<div class="dform shr"><div class="dh"><h2>Road book</h2><button type="button" class="ib" data-close aria-label="Chiudi">${ICON.close}</button></div>
    <p class="note">Pronto: ${tp.days.length} giorni, una pagina di riepilogo e per ogni giorno mappa, salite, profilo e orari. Da stampare o salvare in PDF.</p>
    <div class="actions" style="position:static"><button type="button" class="btn pri" id="rbOpen">Apri</button><button type="button" class="btn" id="rbDl">Scarica</button></div></div>`);
  $("#rbOpen").addEventListener("click", () => { if (!window.open(url, "_blank")) { saveFile(name, html, "text/html"); toast("Road book scaricato: aprilo e stampa"); } });
  $("#rbDl").addEventListener("click", () => saveFile(name, html, "text/html"));
  setTimeout(() => URL.revokeObjectURL(url), 600000);
}

/* ------------------------------------------------------------------ install (lib/install.mjs)
   One tap where the browser allows it (beforeinstallprompt, captured in index.html), the Share-sheet
   steps on iPhone, the browser menu otherwise. A card suggests it to people who come back or are
   using the app (never on the very first look, never again for 30 days after "Non ora"); the Diario
   keeps a permanent entry. */
const INST_KEY = "lr_install";
const instState = () => { try { return JSON.parse(localStorage.getItem(INST_KEY)) || {}; } catch { return {}; } };
const instSave = (st) => { try { localStorage.setItem(INST_KEY, JSON.stringify(st)); } catch { /* private mode */ } };
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const instMode = () => installMode({ standalone: standalone() || (window.LR_INSTALL && LR_INSTALL.installed), prompt: !!(window.LR_INSTALL && LR_INSTALL.prompt), ua: navigator.userAgent });
const IOS_SHARE = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4M6 11H5v10h14V11h-1"/></svg>`;

async function doInstall() {
  const m = instMode();
  if (m === "prompt") {
    const e = LR_INSTALL.prompt; LR_INSTALL.prompt = null;      // the event can be used once
    hideInstallCard();
    try { await e.prompt(); const r = await e.userChoice; if (r && r.outcome === "accepted") toast("Installata: la trovi nella schermata Home"); } catch { /* dismissed */ }
    return;
  }
  hideInstallCard();
  openDialog(`<div class="dform inst"><div class="dh"><h2>LocaRide sul telefono</h2><button type="button" class="ib" id="instX" aria-label="Chiudi">${ICON.close}</button></div>
    ${m === "ios" ? `<ol class="steps"><li><span>Tocca</span> <b class="key">${IOS_SHARE}</b> <span>Condividi, nella barra del browser</span></li><li><span>Scorri e scegli</span> <b>Aggiungi alla schermata Home</b></li><li><span>Conferma con</span> <b>Aggiungi</b></li></ol>`
      : `<ol class="steps"><li><span>Apri il menu del browser</span> <b class="key">⋮</b></li><li><span>Scegli</span> <b>Installa app</b> <span>(o «Aggiungi a schermata Home»)</span></li></ol><p class="note">Se nel menu c'è «Apri app», LocaRide è già installata: aprila dall'icona.</p>`}
    <p class="note">Si apre dall'icona, a tutto schermo, e ricorda le ultime salite anche con poco campo.</p></div>`);
  $("#instX").addEventListener("click", closeDialog);
}

function installSec() {
  const m = instMode();
  if (m === "none") return "";
  return `<section class="hsec" id="instSec"><h2>App sul telefono</h2><p class="note">Icona nella schermata Home, a tutto schermo, più veloce ad aprirsi.</p>
    <div class="actions" style="position:static"><button type="button" class="btn" id="instBtn">${m === "prompt" ? "Installa LocaRide" : "Come installarla"}</button></div></section>`;
}
function wireInstallSec() { const b = $("#instBtn"); if (b) b.addEventListener("click", doInstall); }

function hideInstallCard() { const c = $("#instCard"); if (c) { c.classList.remove("on"); setTimeout(() => c.remove(), 250); } }
function nudgeInstall(engaged = false) {
  const m = instMode(), st = instState(), md = panel.dataset.mode;
  if ($("#instCard") || md === "climb" || md === "giro" || !shouldNudge(m, st, Date.now(), engaged)) return;
  const c = document.createElement("div");
  c.id = "instCard"; c.className = "instcard"; c.setAttribute("role", "dialog"); c.setAttribute("aria-label", "Installa LocaRide");
  c.innerHTML = `<img src="apple-touch-icon.png" width="48" height="48" alt=""><div class="it"><b>App LocaRide</b><span>Dalla Home, a tutto schermo</span></div>
    <button type="button" class="ib" id="instNo" aria-label="Non ora">${ICON.close}</button><button type="button" class="btn pri" id="instGo">${m === "prompt" ? "Installa" : "Come fare"}</button>`;
  document.body.appendChild(c);
  requestAnimationFrame(() => c.classList.add("on"));
  $("#instGo").addEventListener("click", doInstall);
  $("#instNo").addEventListener("click", () => { instSave(snooze(instState())); hideInstallCard(); });
  setTimeout(() => { if ($("#instCard")) { instSave(snooze(instState(), Date.now(), SEEN_DAYS)); hideInstallCard(); } }, 10000);   // a hint, not a wall: gone after 10 s
}
addEventListener("lr-install", () => {
  if (window.LR_INSTALL.installed) { hideInstallCard(); const s = $("#instSec"); if (s) s.remove(); return; }
  setTimeout(() => nudgeInstall(false), 20000);                 // a returning visitor: after 20 s of use, not on top of the first paint
});
instSave(countVisit(instState()));
addEventListener("load", () => setTimeout(() => onUser((u) => { S.user = u; paintTabAvatar(u); paintHomeUser(); syncBike(u); }), panel.dataset.mode === "home" ? 600 : 2500), { once: true });
if (instMode() !== "none") setTimeout(() => nudgeInstall(false), 20000);   // the dialog may have been offered before this module ran

/* Service worker (sw.js, shared with the classic app): installable everywhere and a last copy of the page
   and the climbs for a mountain without signal. Registered after the first paint, never in its way. */
/* a new release while the app sat in the background: a bar to reload (never during navigation; never forced) */
let hiddenAt = 0, updBar = null;
document.addEventListener("visibilitychange", async () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (!hiddenAt || Date.now() - hiddenAt < UPDATE_AFTER_MS || updBar || NAV.on) return;
  let html = ""; try { html = await (await fetch(new URL("../index.html", import.meta.url), { cache: "no-store" })).text(); } catch { return; }
  if (!newerRelease(html, import.meta.url) || updBar) return;
  updBar = document.createElement("div"); updBar.className = "updbar"; updBar.setAttribute("role", "status");
  updBar.innerHTML = `<span>È uscita una nuova versione di LocaRide</span><button type="button" class="btn pri">Aggiorna</button><button type="button" class="ib sm" aria-label="Chiudi">${ICON.close}</button>`;
  updBar.querySelector(".pri").addEventListener("click", () => location.reload());
  updBar.querySelector(".ib").addEventListener("click", () => { updBar.remove(); });
  document.body.appendChild(updBar);
});
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  addEventListener("load", () => setTimeout(() => navigator.serviceWorker.register(new URL("../sw.js", import.meta.url)).catch(() => { /* not fatal */ }), 4000), { once: true });
}

/* ------------------------------------------------------------------ icons */
const ICON = {
  nav: `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l7.5 18.5-7.5-4.3-7.5 4.3z" fill="currentColor"/></svg>`,
  back: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>`,
  share: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v13M7 8l5-5 5 5M5 14v6h14v-6"/></svg>`,
  close: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`,
  grip: `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></g></svg>`,
  more: `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></g></svg>`,
  train: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M9 21l-2-4M15 21l2-4"/></svg>`
};

doorTake();
startI18n(LANG);
