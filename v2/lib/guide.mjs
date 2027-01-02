/*
 * guide.mjs - "Tutto quello che puoi fare" (Rick 31/12/2026: "un tutorial per spiegare tutte le funzioni del sito"): what the
 * app does, in the order of a ride, each line with the way to it. Route #/guida, opened from the top of the start page.
 * The three radios come first because nobody can guess what a voice says: each one can be heard, with the real sentence of
 * the navigator. The three languages live here and not in the dictionary: whole sentences, used on this page only.
 * A new function of the app gets a line here. Pure, tested in test/v2-guide.test.mjs.
 */
import { voiceText } from "./nav.mjs?v=135";
import { turnLine } from "./radiolocal.mjs?v=135";
import { groupWords } from "./group.mjs?v=135";

const T = {
  it: {
    title: "Tutto quello che puoi fare", intro: "Prima, durante e dopo il giro. Comincia da quello che ti serve oggi.", link: "Scopri cosa puoi fare", play: "Ascolta", back: "Torna alla home",
    voice: ["Tre radio per pedalare", "Il navigatore ti parla, così guardi la strada e non il telefono. Ascolta come suonano."],
    radio: { corsa: "Solo le svolte, come la radiolina dei pro. Ogni tanto conferma che sei sul percorso giusto.", local: "Le svolte con il nome della via e un punto di riferimento, come te le direbbe uno del posto.", gruppetto: "Dove sono gli amici: chi si è fermato, chi è fuori traccia, chi manca in cima. La mappa resta aperta su tutto il gruppo." },
    where: "Dove sono: tocca «Naviga» su una salita o su un giro, poi il tasto con la maglia in basso. Radio Gruppetto si accende dalla scheda del gruppo.",
    group: ["Segui il Gruppetto", "Fino a dieci amici sulla stessa mappa, ognuno col suo passo. Basta un link, senza account."],
    steps: ["Scegli il giro, o carica un GPX", "Tocca «Crea il gruppo» e manda il link", "Ognuno scrive il suo nome ed entra"], go: "Inizia un gruppo",
    turn: "Svolta a destra", street: "Via Roma",
    parts: [
      ["Prima di partire", [
        ["road", "Cerca una salita, un giro o un evento", "Un riquadro solo: prova Stelvio, giri Toscana o granfondo giugno.", "#/"],
        ["peak", "La pagina della salita", "Profilo, versanti, meteo in cima per 7 giorni, ombra e acqua.", "#/s/stelvio"],
        ["weather", "Le salite buone per oggi", "Quelle col tempo migliore, ora per ora.", "#/oggi"],
        ["map", "La mappa", "Isoipse, rilievo 3D, fontane, bar e ciclabili. Tieni premuto un punto per mandarlo a qualcuno.", "#/mappa"],
        ["alert", "Strade chiuse ed eventi", "Passi senza auto, granfondo e chiusure, mese per mese.", "#/eventi"]]],
      ["Costruisci il giro", [
        ["route", "Crea il tuo giro", "Aggiungi le tappe e trascina la linea per cambiare strada, oppure apri un GPX che hai già. Anche gravel, a piedi e di corsa.", "#/giro"],
        ["star", "Giri consigliati", "Percorsi pronti, per zona e stagione.", "#/giri"],
        ["clock", "Crea il tuo CicloViaggio", "Scegli cosa pedalare e cosa fare in treno o in bus: da che stazione parti, dove scendi, dove dormi. I posti li scrivi o li tocchi sulla mappa, e li sposti trascinandoli. Lo salvi nel profilo, lo cambi quando vuoi e stampi il road book.", "#/cicloviaggio"],
        ["device", "Sul ciclocomputer", "Manda la traccia a Garmin, Wahoo, Karoo e altri, scarica il GPX o stampa il road book.", "#/giro"]]],
      ["Dopo, e a casa", [
        ["check", "Le tue salite", "Carica i giri da Strava, da Garmin o in GPX: trovi le salite fatte, con i tuoi tempi.", "#/profilo"],
        ["gear", "La tua bici", "Segna corone e cassetta: ogni salita ti dice se il rapporto basta.", "#/profilo"],
        ["pin", "Posizione dal vivo", "Un link per chi ti aspetta: vede dove sei finché vuoi tu. È in «Vicino a me», sulla mappa.", "#/mappa"],
        ["download", "LocaRide sul telefono", "Si installa in un minuto, senza store.", "/installa"]]]]
  },
  en: {
    title: "Everything you can do", intro: "Before, during and after the ride. Start with what you need today.", link: "See what you can do", play: "Listen", back: "Back to the home page",
    voice: ["Three radios to ride with", "The navigator talks to you, so you watch the road and not the phone. Hear how they sound."],
    radio: { corsa: "Only the turns, like the pros' race radio. Now and then it confirms you are on the right route.", local: "The turns with the street name and a landmark, the way a local would tell you.", gruppetto: "Where your friends are: who has stopped, who is off the route, who is missing at the top. The map stays open on the whole group." },
    where: "Where they are: tap “Navigate” on a climb or a ride, then the button with the jersey at the bottom. Radio Gruppetto starts from the group's card.",
    group: ["Follow the Gruppetto", "Up to ten friends on one map, each at their own pace. One link, no account."],
    steps: ["Choose the ride, or upload a GPX", "Tap “Create the group” and send the link", "Everybody types a name and joins"], go: "Start a group",
    turn: "Turn right", street: "Via Roma",
    parts: [
      ["Before you leave", [
        ["road", "Search a climb, a ride or an event", "One box for all: try Stelvio, Sellaronda or gran fondo June.", "#/"],
        ["peak", "The climb page", "Profile, sides, 7-day weather at the top, shade and water.", "#/s/stelvio"],
        ["weather", "Good climbs for today", "The ones with the best weather, hour by hour.", "#/oggi"],
        ["map", "The map", "Contour lines, 3D relief, fountains, bars and cycle paths. Press and hold a point to send it to someone.", "#/mappa"],
        ["alert", "Closed roads and events", "Car-free passes, gran fondos and closures, month by month.", "#/eventi"]]],
      ["Build the ride", [
        ["route", "Create your ride", "Add the stops and drag the line to change road, or open a GPX you already have. Gravel, hiking and running too.", "#/giro"],
        ["star", "Suggested rides", "Ready-made routes, by area and season.", "#/giri"],
        ["clock", "Create your bike trip", "Choose what you ride and what you do by train or bus: which station you leave from, where you get off, where you sleep. Type the places or tap them on the map, and drag them to move them. Save it in your profile, change it whenever you like and print the road book.", "#/cicloviaggio"],
        ["device", "On your bike computer", "Send the track to Garmin, Wahoo, Karoo and others, download the GPX or print the road book.", "#/giro"]]],
      ["Afterwards, and at home", [
        ["check", "Your climbs", "Upload rides from Strava, Garmin or GPX: you find the climbs you did, with your times.", "#/profilo"],
        ["gear", "Your bike", "Enter chainrings and cassette: every climb tells you if your gears are low enough.", "#/profilo"],
        ["pin", "Live position", "A link for whoever is waiting: they see where you are for as long as you like. It is in “Near me”, on the map.", "#/mappa"],
        ["download", "LocaRide on your phone", "Installs in a minute, no store.", "/installa"]]]]
  },
  es: {
    title: "Todo lo que puedes hacer", intro: "Antes, durante y después de la ruta. Empieza por lo que necesitas hoy.", link: "Descubre qué puedes hacer", play: "Escuchar", back: "Volver al inicio",
    voice: ["Tres radios para pedalear", "El navegador te habla: miras la carretera y no el móvil. Escucha cómo suenan."],
    radio: { corsa: "Solo los giros, como el pinganillo de los pros. De vez en cuando confirma que vas por buen camino.", local: "Los giros con el nombre de la calle y un punto de referencia, como te los diría alguien de allí.", gruppetto: "Dónde están tus amigos: quién se ha parado, quién está fuera de la ruta, quién falta arriba. El mapa sigue abierto con todo el grupo." },
    where: "Dónde están: toca «Navegar» en una subida o en una ruta y luego el botón del maillot, abajo. Radio Gruppetto se enciende desde la ficha del grupo.",
    group: ["Sigue a la grupeta", "Hasta diez amigos en el mismo mapa, cada uno a su ritmo. Basta un enlace, sin cuenta."],
    steps: ["Elige la ruta o sube un GPX", "Toca «Crea el grupo» y manda el enlace", "Cada uno escribe su nombre y entra"], go: "Empezar un grupo",
    turn: "Gira a la derecha", street: "Via Roma",
    parts: [
      ["Antes de salir", [
        ["road", "Busca una subida, una ruta o un evento", "Un solo cuadro: prueba Stelvio, Sellaronda o marcha junio.", "#/"],
        ["peak", "La página de la subida", "Perfil, vertientes, tiempo arriba a 7 días, sombra y agua.", "#/s/stelvio"],
        ["weather", "Subidas buenas para hoy", "Las que tienen mejor tiempo, hora a hora.", "#/oggi"],
        ["map", "El mapa", "Curvas de nivel, relieve 3D, fuentes, bares y carriles bici. Mantén pulsado un punto para enviárselo a alguien.", "#/mappa"],
        ["alert", "Carreteras cortadas y eventos", "Puertos sin coches, marchas y cortes, mes a mes.", "#/eventi"]]],
      ["Prepara la ruta", [
        ["route", "Crea tu ruta", "Añade las paradas y arrastra la línea para cambiar de carretera, o abre un GPX que ya tengas. También gravel, a pie y corriendo.", "#/giro"],
        ["star", "Rutas recomendadas", "Recorridos listos, por zona y temporada.", "#/giri"],
        ["clock", "Crea tu cicloviaje", "Elige qué pedaleas y qué haces en tren o en bus: de qué estación sales, dónde bajas, dónde duermes. Escribe los lugares o tócalos en el mapa, y arrástralos para moverlos. Lo guardas en tu perfil, lo cambias cuando quieras e imprimes el road book.", "#/cicloviaggio"],
        ["device", "En el ciclocomputador", "Manda el track a Garmin, Wahoo, Karoo y otros, descarga el GPX o imprime el road book.", "#/giro"]]],
      ["Después, y en casa", [
        ["check", "Tus subidas", "Sube tus salidas de Strava, Garmin o GPX: encuentras las subidas hechas, con tus tiempos.", "#/profilo"],
        ["gear", "Tu bici", "Apunta platos y casete: cada subida te dice si el desarrollo te basta.", "#/profilo"],
        ["pin", "Posición en directo", "Un enlace para quien te espera: ve dónde estás mientras tú quieras. Está en «Cerca de mí», en el mapa.", "#/mappa"],
        ["download", "LocaRide en el móvil", "Se instala en un minuto, sin tienda.", "/installa"]]]]
  }
};
export const guide = (lang) => T[lang] || T.it;
/* what each radio really says, by the same functions the navigator uses */
export function radioSamples(lang) {
  const g = guide(lang), l = T[lang] ? lang : "it";
  return [["corsa", "Radio Corsa", voiceText(g.turn, 200, l)],
    ["local", "Radio Local", turnLine(g.turn, { k: "right", road: { name: g.street }, mark: { kind: "water", name: "" } }, true, l)],
    ["gruppetto", "Radio Gruppetto", groupWords({ k: "still", n: "Marco", min: 4, see: { d: -1.2, min: 6 }, now: 0 }, l)]];
}
