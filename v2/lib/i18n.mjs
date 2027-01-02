/*
 * i18n.mjs - Italiano / English / Español for v2 (Spanish dictionary in i18n_es.mjs, 02/11/2026).
 *
 * Same idea as the classic app (js/i18n.js): the UI is written in Italian and translated AFTER it
 * is drawn, text node by text node, only on an EXACT match with the dictionary or with one of the
 * patterns below. Climb names, comments and place names never match an interface label, so they are
 * left alone; elements marked data-noi18n (and climb names, .nm / h1) are skipped anyway.
 * A label missing from the dictionary stays in Italian: nothing breaks.
 * Same setting as the classic app (localStorage "locaride_lang"): switch once, both follow.
 * translate() is pure and tested (test/v2-i18n.test.mjs).
 */
import { DICT_ES, RULES_ES } from "./i18n_es.mjs?v=136";

export const LANG_KEY = "locaride_lang";
export const LANGS = ["it", "en", "es"];

export const DICT = {
  // the trips saved in the profile
  "Nome o copia": "Name or copy",
  "Salva il CicloViaggio": "Save your bike trip",
  "Lo ritrovi nel profilo: lo riapri e lo cambi quando vuoi.": "You find it in your profile: open it again and change it whenever you like.",
  "Salva come nuovo": "Save as new",
  "Modifiche da salvare": "Changes to save",
  "Salvato nel profilo": "Saved in your profile",
  "Salva le modifiche": "Save the changes",
  "Modifiche salvate": "Changes saved",
  "CicloViaggio salvato nel profilo": "Bike trip saved in your profile",
  "Viaggio non leggibile": "This trip cannot be read",
  "La data era passata: ho messo il primo giorno utile": "The date had passed: it is now the first day possible",
  "I tuoi CicloViaggi": "Your bike trips",
  "Non riesco a leggere i tuoi CicloViaggi ora.": "I cannot read your bike trips right now.",
  "Nessun CicloViaggio salvato. Crealo e premi «Salva».": "No bike trip saved. Create one and tap “Save”.",
  "Apri e modifica": "Open and edit",
  "Accedi per salvare il CicloViaggio": "Sign in to save your bike trip",
  "treno o bus": "train or bus",
  "treni e bus": "trains and buses",
  "giorno": "day",
  "giorni": "days",
  // the trip on the map, rough figures (v130)
  "Circa": "About",
  "misuro le salite…": "measuring the climbs…",
  "Il servizio dei percorsi non risponde: strada e metri sono indicativi.": "The routing service is not answering: road and metres are approximate.",
  "Metri indicativi: quelli precisi arrivano tra poco.": "Approximate metres: the exact ones are on their way.",
  "Tappa spostata": "Stop moved",
  "Tappa aggiunta": "Stop added",
  "Tocca il punto sulla mappa": "Tap the point on the map",
  "Tocca il punto da cui parti": "Tap where you start from",
  "Partenza e arrivo scelti": "Start and finish chosen",
  "Usa questo punto": "Use this point",
  "Passa di qui": "Ride through here",
  "Vacci dopo l'ultima tappa": "Go there after the last stop",
  "Parti da qui": "Start here",
  "Arrivi qui": "Finish here",
  "Scegli e sposta sulla mappa": "Choose and move on the map",
  "Scegli sulla mappa": "Choose on the map",
  "Tocca la mappa per aggiungere un posto, trascina un numero per spostarlo.": "Tap the map to add a place, drag a number to move it.",
  "Senza prenotare: regionale Tper": "No booking: Tper regional train",
  // "Crea il tuo CicloViaggio": names and road book
  "Crea il tuo giro": "Create your ride", "Crea il tuo CicloViaggio": "Create your bike trip", "CicloViaggio": "Bike trip", "Scegli cosa pedalare e cosa fare in treno, o in bus dove la bici sale. Anche in più giorni, col road book da stampare.": "Choose what you ride and what you do by train, or by bus where bikes are allowed. Over several days too, with a road book to print.",
  "Bici, treno e bus insieme, anche in più giorni. Col road book da stampare.": "Bike, train and bus together, over several days too. With a road book to print.", "Prima scegli un treno o scrivi un orario per ogni tratto": "First choose a train or enter the times of every stretch", "Road book non riuscito: riprova": "Road book failed: try again", "Scrivi l'orario vero: qui è una stima se non l'hai già fatto.": "Enter the real time: here it is a guess unless you already did.",
  "Pronto: la mappa del viaggio, il programma con treni e bus, i biglietti da fare e un road book per ogni tratto in bici. Da stampare o salvare in PDF.": "Ready: the map of the trip, the plan with trains and buses, the tickets to get and a road book for every ride. To print or save as PDF.",
  // Trenitalia Tper: trains in no open timetable (data/rail_bike_rules.json gaps)
  "poi treno fino a": "then train to", "Gli orari Tper non li abbiamo: il primo tratto è una stima": "We do not have the Tper timetable: the first stretch is a guess", "Usa un regionale Tper": "Use a Tper regional train", "Orario stimato": "Estimated times",
  "Guarda quello vero e scrivilo qui sopra: il resto del viaggio si aggiorna.": "Check the real one and enter it above: the rest of the trip follows.", "Nessun treno arriva entro un'ora di bici da questa tappa.": "No train gets within an hour's ride of this stop.", "Trova la stazione più comoda": "Find the handiest station", "Dove scendi?": "Where do you get off?",
  "Supplemento bici 3,50 € al giorno": "Bike supplement €3.50 a day", "In Emilia-Romagna quasi tutti i regionali sono di Trenitalia Tper e non sono nei nostri orari: ne passano molti di più di quelli che vedi qui. La bici sale sui treni col simbolo della bici.": "In Emilia-Romagna almost all regional trains are run by Trenitalia Tper and are not in our timetables: there are many more than you see here. Bikes are allowed on trains with the bike symbol.",
  // "Bici + treno": buses
  "Fuori stagione il portabici può mancare: chiedi all'operatore prima di partire.": "Out of season the bike rack may be missing: ask the operator before you leave.",
  // bike rules of the operators (data/rail_bike_rules.json)
  "Nessun treno con la bici a quell'ora: prova un'altra partenza.": "No train with bikes at that time: try another start time.",
  "Intercity: posto bici 3,50 €, da prenotare": "Intercity: bike space €3.50, to be booked",
  "Sugli Intercity col simbolo della bici: 6 posti, si prenota insieme al biglietto.": "On Intercity trains with the bike symbol: 6 spaces, booked with your ticket.",
  "EuroCity per la Svizzera: supplemento bici 12 €": "EuroCity to Switzerland: bike supplement €12",
  "Solo su alcuni treni, col simbolo della bici: prenota il posto insieme al biglietto.": "Only on some trains, with the bike symbol: book the space with your ticket.",
  "Frecciarossa, Frecciargento, Frecciabianca: solo bici piegata o in sacca.": "Frecciarossa, Frecciargento, Frecciabianca: folded or bagged bikes only.",
  "Solo bici pieghevole.": "Folding bikes only.",
  "Railjet ed EuroCity: posto bici da prenotare (12 € a bordo, se c'è posto)": "Railjet and EuroCity: bike space to be booked (€12 on board, if there is room)",
  "Pochi posti per treno: prenotali con ÖBB (sito, app o telefono). Trenitalia non li vende.": "Few spaces per train: book them with ÖBB (website, app or phone). Trenitalia does not sell them.",
  "Gratis in Lombardia": "Free in Lombardy", "Solo sui treni col simbolo della bici, una bici a testa. Se il treno è pieno il capotreno può dire di no.": "Only on trains with the bike symbol, one bike each. If the train is full the conductor can say no.", "Supplemento bici 3,50 € al giorno (gratis in alcune regioni)": "Bike supplement €3.50 a day (free in some regions)", "Solo sui regionali col simbolo della bici nell'orario.": "Only on regional trains with the bike symbol in the timetable.",
  "Dentro l'Alto Adige vale il biglietto bici provinciale, senza posto garantito.": "Inside South Tyrol the provincial bike ticket is valid, with no guaranteed space.", "Frecciarossa, Frecciargento, Frecciabianca: solo bici piegata o in sacca. Intercity: dove il servizio c'è, con prenotazione e 3,50 €.": "Frecciarossa, Frecciargento, Frecciabianca: folded or bagged bikes only. Intercity: where the service exists, with a booking and €3.50.", "Vale fino a Trento, senza posto garantito. Sui bus sostitutivi la bici non sale.": "Valid as far as Trento, with no guaranteed space. No bikes on replacement buses.", "Di solito 2 € a viaggio: chiedi conferma prima di partire.": "Usually €2 a trip: ask before you leave.",
  "Gratis": "Free", "Se il treno ha i posti numerati serve il biglietto gratuito Tren+Bici. A treno pieno la bici può restare a terra.": "If the train has numbered seats you need the free Tren+Bici ticket. If it is full the bike may be left behind.", "AVE, Avlo e Intercity: solo bici piegata o smontata in sacca.": "AVE, Avlo and Intercity: only folded bikes, or taken apart in a bag.", "Biglietto bici 3 € a tratta": "Bike ticket €3 each way",
  "Si compra solo a bordo, senza prenotazione. Nei feriali evita 6-8 e 14-16. Sui bus sostitutivi la bici non sale.": "Sold on board only, no booking. On weekdays avoid 6-8 and 14-16. No bikes on replacement buses.", "Sul Pendolino ICS la bici non sale.": "No bikes on the ICS Pendolino.", "Biglietto bici: ~10% della tariffa, minimo 1,40 €": "Bike ticket: about 10% of the fare, at least €1.40", "Senza prenotazione: se lo spazio è pieno non si sale.": "No booking: if the space is full you cannot board.",
  "Biglietto bici + prenotazione obbligatoria (3 € online)": "Bike ticket + compulsory booking (€3 online)", "Railjet, ICE, IC e Nightjet.": "Railjet, ICE, IC and Nightjet.", "Biglietto bici regionale (tariffa del Land)": "Regional bike ticket (fare of the Land)", "Alcune reti limitano le bici in certe ore: controlla l'orario.": "Some networks limit bikes at certain hours: check the timetable.",
  "Fahrradkarte 7,99–14,99 € con prenotazione obbligatoria": "Fahrradkarte €7.99–14.99 with compulsory booking", "ICE, IC, EC.": "ICE, IC, EC.", "Gratis su gran parte dei TER": "Free on most TER trains", "Alcune regioni chiedono la prenotazione: controlla la pagina TER della regione.": "Some regions ask for a booking: check the region's TER page.",
  "TGV INOUI e Intercités: prenotazione 10 € (5 € su alcune linee)": "TGV INOUI and Intercités: booking €10 (€5 on some lines)", "Bici smontata in sacca: gratis.": "Bike taken apart in a bag: free.", "Carta giornaliera bici CHF 16": "Bike day pass CHF 16", "Vale fino alle 5 del giorno dopo. Posti limitati con il bel tempo.": "Valid until 5 am the next day. Few spaces in good weather.",
  "Dal 21 marzo al 31 ottobre sugli InterCity serve anche la prenotazione: CHF 2.": "From 21 March to 31 October InterCity trains also need a booking: CHF 2.",
  // "Bici + treno", more
  "Scendi prima": "Get off earlier", "Scendi prima…": "Get off earlier…", "Usalo": "Use it",
  // "Bici + treno" (#/viaggio)
  "Torna al Giro": "Back to the ride", "Bici + treno": "Bike + train", "Scegli cosa pedalare e cosa fare in treno, o in bus dove la bici sale. Anche in più giorni.": "Choose what you ride and what you do by train, or by bus where bikes are allowed. Over several days too.", "Ingrandisci la mappa": "Enlarge the map",
  "Chiudi la mappa": "Close the map", "In bici": "By bike", "In treno o in bus": "By train or bus", "La mia posizione": "My position",
  "Parti da": "From", "Arrivi a": "To", "Da dove parti?": "Where do you start?", "Salita, paese o stazione": "Climb, town or station",
  "Partenza ogni giorno": "Start every day", "Nuovo viaggio": "New trip", "Trova come arrivarci": "Find how to get there", "Dove vuoi arrivare?": "Where do you want to get to?",
  "Come funziona": "How it works", "Scegli da dove parti e dove vuoi arrivare: una salita, un paese, una stazione.": "Choose where you start and where you want to get to: a climb, a town, a station.", "Ti proponiamo le stazioni da cui conviene pedalare.": "We suggest the best stations to start riding from.", "Poi cambi tu, tratto per tratto: scendi prima, prendi il treno dopo, dormi in un paese, torna da un'altra stazione.": "Then you change it, stretch by stretch: get off earlier, take the next train, sleep in a town, go back from another station.",
  "Treno fino a": "Train to", "in bici": "by bike", "A destinazione verso le": "There around", "Nessun treno con la bici trovato per quell'ora. Puoi comporre il viaggio a mano.": "No train with bikes found for that time. You can build the trip by hand.",
  "Poi puoi tagliare un pezzo in treno": "You can cut a piece by train later", "Treno": "Train", "Treno + bus": "Train + bus", "Bici: chiedi prima": "Bike: ask first",
  "Cambia la tappa": "Change the stop", "Dormi qui": "Sleep here", "Togli la notte": "Remove the night", "Aggiungi una tappa": "Add a stop",
  "Aggiungi il ritorno": "Add the way back", "Condividi il viaggio": "Share the trip", "Il viaggio in breve": "The trip at a glance", "Più di otto ore in sella: aggiungi una notte o taglia un pezzo in treno.": "More than eight hours in the saddle: add a night or cut a piece by train.",
  "Come fai questo tratto": "How you do this stretch", "Scegli le stazioni": "Choose the stations", "Tappa in mezzo": "Stop in between",
  "Calcolo la strada…": "Working out the road…", "Taglia un pezzo in treno": "Cut a piece by train", "Mezzo": "What", "Es.: bus, navetta, auto": "E.g. bus, shuttle, car",
  "Parte": "Leaves", "Arriva": "Arrives", "A quell'ora non sei ancora arrivato qui: scegli una partenza più tardi.": "You are not here yet at that time: choose a later departure.", "Scrivi gli orari: il resto del viaggio si aggiorna.": "Enter the times: the rest of the trip follows.",
  "Aspetto l'orario del tratto prima.": "Waiting for the time of the stretch before.", "Cerco gli orari…": "Looking for times…", "Gli orari non rispondono.": "The timetables are not answering.", "Nessun treno che porta la bici da qui a quell'ora. Prova «Treno + bus» o un'altra stazione.": "No train that takes bikes from here at that time. Try “Train + bus” or another station.",
  "Nessun treno o bus trovato da qui a quell'ora.": "No train or bus found from here at that time.", "Orario indicativo: per quel giorno gli orari non sono ancora usciti.": "Approximate times: the timetable for that day is not out yet.", "Parti alle": "Leave at", "Poi": "Then",
  "in bici dalla stazione": "by bike from the station", "Altri orari": "Other times", "Biglietto": "Ticket",
  "cambio": "change", "cambi": "changes", "Più tardi": "Later", "Nessun'altra corsa con la bici": "No other departure with bikes",
  "Dove passi?": "Where do you go through?", "Dove vai dopo?": "Where do you go next?", "Il viaggio ha già troppe tappe": "The trip has too many stops already", "Cambia posto": "Change the place",
  "Togli la tappa": "Remove the stop", "Cerca un posto": "Search a place", "Stazioni vicino a": "Stations near", "Posizione non disponibile": "Position not available",
  "Cerco le stazioni…": "Looking for stations…", "Nessuna stazione vicina a uno dei due posti: aggiungi una tappa più vicina alla ferrovia.": "No station near one of the two places: add a stop closer to the railway.", "Sali a": "Get on at", "Scendi a": "Get off at",
  "Fino alla prima stazione e dopo la seconda si va in bici.": "You ride to the first station and from the second one.", "Usa queste stazioni": "Use these stations", "Scegli due stazioni diverse": "Choose two different stations", "Componi il viaggio tratto per tratto": "Build the trip stretch by stretch",
  "Sui battelli di solito la bici sale con un biglietto: chiedi al molo.": "Boats usually take bikes with a ticket: ask at the pier.", "Biglietto bici 7,50 € al giorno": "Bike ticket €7.50 a day", "Dalla primavera all'autunno, sulle corse col simbolo della bici: al massimo 5-6 bici, senza prenotazione.": "From spring to autumn, on departures with the bike symbol: 5-6 bikes at most, no booking.", "Carta giornaliera bici CHF 16 + prenotazione CHF 2": "Bike day pass CHF 16 + booking CHF 2",
  "Da maggio a ottobre, sulle linee turistiche col portabici: il posto si prenota sull'app FFS. Non su tutte le corse e non a tutte le fermate.": "From May to October, on tourist lines with a bike rack: book the space in the SBB app. Not on every departure, nor at every stop.", "Controlla sull'orario se la corsa porta le bici.": "Check the timetable to see if the departure takes bikes.",
  // shell, map, filters
  "Cerca salita, passo o località": "Search a climb, pass or place", "Mappa delle salite": "Climbs map",
  "Filtri": "Filters", "Tutte": "All", "Dure 8+": "Hard 8+", "Scoperte": "Discovered", "Solo asfalto": "Paved only",
  "Pochi camion": "Few trucks", "Zona ▾": "Zone ▾", "Zona": "Zone", "Tutte le zone": "All zones",
  "Le salite vicino a un confine possono stare nella zona del Paese accanto.": "Climbs near a border may sit in the neighbouring country's zone.",
  "Difficoltà": "Difficulty", "Legenda difficoltà": "Difficulty legend", "Avvicina": "Zoom in", "Allontana": "Zoom out",
  "Mostra e segui la mia posizione": "Show and follow my position", "Nascondi la mia posizione": "Hide my position", "Posizione non consentita: attivala nelle impostazioni del browser": "Location not allowed: turn it on in your browser settings", "Cerco il segnale GPS…": "Looking for GPS signal…", "Posizione non disponibile su questo dispositivo": "Location not available on this device", "Vicino a me": "Near me", "Vicino a me: acqua, bar, salite": "Near me: water, bars, climbs", "Bar e cibo": "Bars and food", "Salite": "Climbs", "Cosa cerchi": "What are you looking for", "Cerco intorno a te…": "Looking around you…", "Niente qui intorno.": "Nothing around here.", "Qui non abbiamo ancora acqua e bar: li aggiungiamo zona per zona.": "No water and bars here yet: we add them area by area.", "Guidami": "Guide me", "Percorso": "Route", "Distanze in linea d'aria. «Naviga» ti guida svolta per svolta sulla strada in bici; «Percorso» la mette nel Giro, pronta per il ciclocomputer.": "Straight-line distances. \"Navigate\" guides you turn by turn on the bike road; \"Route\" puts it in the Ride, ready for your bike computer.", "Chiudi la guida": "Close the guide", "Sei arrivato": "You're there", "Versione classica": "Classic version", "la vecchia app, ancora disponibile per qualche settimana": "the old app, still available for a few weeks",
  "Zona della mappa": "Map area", "Dove cercare": "Where to look", "Cerca in questa zona": "Search this area", "Posizione non disponibile: intorno al centro della mappa": "Location not available: around the map centre",
  "In giornata?": "Day trip?", "Cerco il treno del ritorno…": "Looking for the train back…", "In giornata": "Day trip OK", "Rientro tardi": "Late home", "Non in giornata": "Not in a day", "Chiudi il giro alla stazione": "End the ride at the station", "Contati circa": "Counted about", "dall'ultima tappa alla stazione (stima).": "from the last stop to the station (estimate).", "Ritorno": "Back", "da": "from", "a casa alle": "home at", "Il primo treno utile parte alle": "The first train you can catch leaves at", "a casa dopo mezzanotte": "home after midnight", "Nessun treno con la bici dopo le": "No train with bikes after", "Parti prima, accorcia il giro o scegli un'altra stazione.": "Leave earlier, shorten the ride or pick another station.",
  "Nord in alto": "North up", "Rilievo 3D": "3D relief", "Centra sulla mia posizione": "Center on my position",
  "Acqua e bar": "Water and bars", "Acqua e bar sulla mappa": "Water and bars on the map", "Avvicinati per vedere acqua e bar": "Zoom in to see water and bars",
  "Località": "Places", "Sezioni": "Sections", "Mappa": "Map", "Oggi": "Today", "Giro": "Ride", "Diario": "Diary", "Classica": "Classic",
  "Nessuna salita qui": "No climbs here", "le più dure": "the hardest", "sposta o allarga la mappa": "move or zoom out the map",
  "Zoom indietro o cambia filtro.": "Zoom out or change filter.", "Finestra": "Window", "Chiudi": "Close", "Link copiato": "Link copied",
  "Paesi": "Countries",
  // countries (zone menu)
  "Italia": "Italy", "Austria": "Austria", "Svizzera": "Switzerland", "Francia": "France", "Germania": "Germany", "Spagna": "Spain",
  "Slovenia": "Slovenia", "Croazia": "Croatia", "Belgio": "Belgium", "Bosnia ed Erzegovina": "Bosnia and Herzegovina", "Cechia": "Czechia",
  "Grecia": "Greece", "Irlanda": "Ireland", "Marocco": "Morocco", "Montenegro, Albania, Macedonia": "Montenegro, Albania, Macedonia",
  "Norvegia": "Norway", "Stati Uniti": "United States", "Canada": "Canada", "Messico": "Mexico", "Perù": "Peru", "Cile": "Chile", "Brasile": "Brazil", "Paesi Bassi e Lussemburgo": "Netherlands and Luxembourg", "Polonia": "Poland", "Portogallo": "Portugal",
  "Regno Unito": "United Kingdom", "Romania": "Romania", "Serbia": "Serbia", "Slovacchia": "Slovakia", "Svezia": "Sweden", "Turchia": "Turkey",
  "Ungheria": "Hungary", "Bulgaria": "Bulgaria", "Andorra": "Andorra", "Estonia": "Estonia", "Finlandia": "Finland", "Lettonia": "Latvia", "Lituania": "Lithuania",
  // climb page
  "Carico la salita…": "Loading the climb…", "Salita non trovata.": "Climb not found.", "Torna alla mappa": "Back to the map",
  "Di questa salita non abbiamo ancora i versanti.": "We don't have the sides of this climb yet.", "Condividi": "Share",
  // the start page (24/12/2026)
  "Passa sul profilo col mouse: vedi quota e pendenza in ogni punto.": "Move the mouse over the profile: height and gradient at every point.",
  "Tutte le salite dalla A alla Z": "All climbs from A to Z (in Italian)", "Tutti i giri consigliati": "All recommended rides (in Italian)",
  "Buone per oggi": "Good for today",
  "Buone per domani": "Good for tomorrow",
  "Vicino a te": "Near you",
  "Vicino a te, con i gradi che trovi in cima.": "Near you, with the temperature at the top.",
  "Trova la salita o il giro per oggi, il meteo sul passo e dove riempire la borraccia. Gratis, senza registrarti.": "Find today's climb or ride, the weather on the pass and where to fill your bottle. Free, no sign-up.",
  "Prova con": "Try",
  "Trova salite vicino a me": "Find climbs near me",
  "Guardale sulla mappa": "See them on the map",
  "Apri la mappa": "Open the map",
  "I passi famosi": "The famous passes",
  "Giri di stagione": "Rides for this season",
  "Tutti i giri": "All rides",
  "Prossimi eventi": "Next events",
  "Tutti gli eventi": "All events",
  "Tutte le salite di oggi, ora per ora": "All of today's climbs, hour by hour",
  "Tutte le salite di domani, ora per ora": "All of tomorrow's climbs, hour by hour",
  "Chiuso d'inverno": "Closed in winter",
  "Entro 60 km non abbiamo ancora salite.": "We have no climbs within 60 km yet.",
  "Oggi il tempo non aiuta: queste sono le migliori.": "The weather doesn't help today: these are the best ones.",
  "Domani il tempo non aiuta: queste sono le migliori.": "The weather won't help tomorrow: these are the best ones.",
  "Posizione non disponibile: cerca un paese qui sopra": "Location not available: search a town above",
  "Home": "Home",
  "Chiudi il consiglio": "Close the tip",
  "Tocca un puntino: è una salita. Il colore dice quanto è dura, dal blu al viola.": "Tap a dot: it's a climb. The colour says how hard it is, from blue to purple.",
  "Scorri il dito sul profilo: vedi quota e pendenza in ogni punto.": "Slide your finger on the profile: height and gradient at every point.",
  // one search for everything (24/12/2026)
  "Salita, giro, evento o paese": "Climb, ride, event or town", "Cerca una salita, un giro, un evento o un paese": "Search a climb, a ride, an event or a town", "Forse cercavi": "Did you mean", "Giri": "Rides",
  // the climb as a page (24/12/2026)
  "Distanza": "Distance", "Dislivello": "Elevation gain", "Media": "Average", "Indietro": "Back", "Punto sulla mappa": "Point on the map", "Ti hanno mandato un punto": "Someone sent you a point", "Condividi questo punto": "Share this point", "Copia le coordinate": "Copy the coordinates", "Aggiungi al Giro": "Add to the ride", "Coordinate copiate": "Coordinates copied", "Copia il link": "Copy the link", "Scarica l'immagine": "Download the picture", "Chi apre il link vede questo punto. Noi non lo salviamo.": "Whoever opens the link sees this point. We don't store it.", "Anteprima del punto": "Preview of the point", "rilievo": "relief", "Dove sono adesso": "Where I am now", "Condividi dove sono": "Share where I am", "Posizione in tempo reale": "Live position", "Posizione in tempo reale attiva": "Live position on", "Chi apre il link ti segue sulla mappa mentre pedali": "Whoever opens the link follows you on the map while you ride", "Mandi un link: chi lo apre ti vede muovere sulla mappa. Lo fermi quando vuoi.": "You send a link: whoever opens it sees you moving on the map. Stop it whenever you like.", "Per quanto tempo": "For how long", "Il tuo nome (se vuoi)": "Your name (if you like)", "Crea il link": "Create the link", "Funziona finché LocaRide resta aperta. Con il telefono in tasca usa Radio Corsa: schermo nero, posizione accesa. La posizione è cifrata: la legge solo chi ha il link, noi no.": "It works as long as LocaRide stays open. With the phone in your pocket use Radio Corsa: black screen, position on. The position is encrypted: only who has the link can read it, we can't.", "Non riesco a crearlo ora: riprova tra poco": "I can't create it now: try again shortly", "Attiva fino alle": "On until", "Manda il link": "Send the link", "Ferma": "Stop", "Tieni aperta LocaRide: se la chiudi, gli altri vedono l'ultima posizione.": "Keep LocaRide open: if you close it, the others see your last position.", "Seguimi sulla mappa": "Follow me on the map", "Condivisione della posizione finita": "Position sharing is over", "Fatto: nessuno ti vede più": "Done: nobody sees you any more", "Fermata. Il link scade da solo": "Stopped. The link expires by itself", "Ti vedono fino alle": "They see you until", "Cerco la posizione…": "Looking for the position…", "Raggiungi": "Ride there", "Centra": "Centre", "adesso": "now", "un minuto fa": "a minute ago", "un'ora fa": "an hour ago", "In giro in bici": "Out on the bike", "Forse non c'è campo: questa è l'ultima posizione.": "Maybe there is no signal: this is the last position.", "Condivisa fino alle": "Shared until", "Condivisione finita": "Sharing is over", "Chi ti ha mandato il link non la condivide più.": "Whoever sent you the link isn't sharing any more.", "Link non valido": "Link not valid", "Fatti rimandare il link: forse è stato tagliato.": "Ask for the link again: it may have been cut.", "Non riesco a leggerla ora": "I can't read it now", "Riprovo da solo tra poco.": "I'll try again shortly.", "Apri la salita": "Open the climb", "Torna alla salita": "Back to the climb", "Apri la mappa 3D": "Open the 3D map", "La strada": "The road", "Acqua e bar lungo la strada": "Water and bars along the road", "Pendenza chilometro per chilometro": "Gradient km by km", "Che rapporto ti serve": "Which gear you need", "Quanto ci metti": "How long it takes", "Meteo sul passo, 7 giorni": "Weather on the pass, 7 days", "Meteo sul GPM, 7 giorni": "Weather at the summit, 7 days", "Meteo sul passo": "Weather on the pass", "Meteo sul GPM": "Weather at the summit", "(in programma)": "(planned)", "I giri che passano di qui": "Rides over this climb", "Strada, traffico e altro": "Road, traffic and more", "Voti e commenti": "Ratings and comments", "Manda a Garmin, Wahoo o Karoo": "Send to Garmin, Wahoo or Karoo", "Crea un post con questa salita": "Make a post with this climb", "Al giro": "Ride",
  "Non trovo niente con questo nome. Prova con il passo o con il paese più vicino.": "Nothing found with this name. Try the pass or the nearest town.",
  "Non riesco a copiare il link: prendilo dalla barra degli indirizzi": "I can't copy the link: take it from the address bar", "pendenza km per km, in %": "gradient km by km, in %", "Quota": "Altitude", "Carico il meteo…": "Loading the weather…", "A che ora arrivi in cima?": "When will you reach the top?", "min": "min", "Massima e minima in cima": "High and low at the top", "Domani si sale": "Good to climb tomorrow", "Tempo buono, strada da verificare": "Good weather, check the road", "Per ora da qui non si passa.": "The road is closed for now.", "In cima il tempo è buono tutto il giorno.": "Good weather at the top all day.",
  "Salita": "Climb", "stagionale": "seasonal", "Versante": "Side", "km": "km", "media": "avg", "metri": "metres", "max": "max",
  "IL VERDETTO DI OGGI": "TODAY'S VERDICT", "IL VERDETTO DI OGGI · IN CIMA": "TODAY'S VERDICT · AT THE TOP",
  "Carico il meteo in quota…": "Loading mountain weather…", "Meteo non disponibile in questo momento.": "Weather not available right now.",
  "Ideale": "Ideal", "Pioggia": "Rain", "Temporali": "Thunderstorms", "Vento": "Wind", "Freddo": "Cold",
  "Ideale tutto il giorno": "Ideal all day", "Vento forte": "Strong wind", "Freddo in quota": "Cold at altitude", "Variabile": "Changeable",
  "Meteo non disponibile": "Weather not available",
  "Niente temporali, vento e temperatura nella norma in quota.": "No storms, normal wind and temperature at the top.",
  "Guarda la fascia oraria qui sotto prima di partire.": "Check the hours below before you leave.",
  "Condizioni ora per ora dalle 7 alle 19": "Hour by hour, 7 am to 7 pm",
  "Road book": "Road book", "KM": "KM", "PENDENZA": "GRADIENT", "QUOTA": "ALTITUDE",
  "Acqua e ristori sulla salita": "Water and food on the climb", "Cerco fontane e bar lungo la strada…": "Looking for fountains and bars along the road…",
  "Dati non ancora disponibili in questa zona.": "No data for this area yet.",
  "Nessun punto acqua mappato entro 100 m: parti con le borracce piene.": "No water point mapped within 100 m: leave with full bottles.",
  "nessun bar lungo la salita": "no bar along the climb", " · nessun bar lungo la salita": " · no bar along the climb", "Acqua potabile": "Drinking water", "Rubinetto": "Tap", "Sorgente": "Spring",
  "Fontana": "Fountain", "Bar": "Bar", "Ristorante": "Restaurant", "Gelateria": "Ice cream", "Forno": "Bakery", "Alimentari": "Grocery",
  "Meteo 7 giorni in cima": "7-day weather at the top", "Meteo non disponibile ora.": "Weather not available now.", "VESTIARIO": "WHAT TO WEAR", "Niente temporali, vento e temperatura buoni in quota.": "No storms, good wind and temperature at the top.", "Estivo: maglia e pantaloncini, gilet antivento per la discesa.": "Summer kit: jersey and shorts, a windproof gilet for the descent.", "Manicotti, gambali e gilet antivento per la discesa.": "Arm and leg warmers, a windproof gilet for the descent.", "Maglia termica a maniche lunghe, gambali, guanti lunghi e giacca antivento per scendere. In cima cambia la maglia sudata con una asciutta.": "Long-sleeve thermal jersey, leg warmers, full-finger gloves and a windproof jacket for the descent. At the top, swap your sweaty base layer for a dry one.", "Da inverno: calzamaglia, giacca termica, guanti invernali, copriscarpe e scaldacollo. Porta una maglia asciutta e cambiati in cima prima di scendere: sudato, in discesa si gela.": "Winter kit: tights, thermal jacket, winter gloves, overshoes and a neck warmer. Bring a dry base layer and change at the top before descending: sweaty, you freeze on the way down.", "Gelo in discesa: possibile ghiaccio sulla strada in ombra. Valuta un giro più basso; se sali, abbigliamento invernale completo e maglia asciutta di ricambio.": "Freezing on the descent: ice possible on shaded roads. Consider a lower ride; if you go up, full winter kit and a spare dry base layer.", "Fonte meteo: MET Norway (Yr)": "Weather source: MET Norway (Yr)", "Carico…": "Loading…",
  "Sereno": "Clear", "Nuvoloso": "Cloudy", "Nebbia": "Fog", "Pioviggine": "Drizzle", "Neve": "Snow", "Rovesci": "Showers",
  "Esposizione": "Exposure", "Fondo": "Surface", "Km più duro": "Hardest km", "Da sapere": "Good to know",
  "Asfalto": "Paved", "Sterrato/gravel": "Gravel", "Nord": "North", "Sud": "South", "Est": "East", "Ovest": "West",
  "Nord-Est": "North-East", "Nord-Ovest": "North-West", "Sud-Est": "South-East", "Sud-Ovest": "South-West",
  "Traffico feriale / weekend": "Traffic weekdays / weekend", "Camion": "Trucks", "Niente camion": "No trucks", "Camion rari": "Few trucks",
  "Possibili camion": "Trucks possible", "Camion frequenti": "Frequent trucks", "basso": "low", "medio": "medium", "alto": "high",
  "chiuso d'inverno": "closed for the winter", "Chiuso per l'inverno": "Closed for the winter", "Di solito chiuso in questo periodo": "Usually closed at this time of year", "Possibile chiusura invernale": "Possible winter closure", "Chiusura invernale": "Winter closure", "Le date cambiano con la neve: verifica prima di partire": "Dates change with the snow: check before you go", "verificato il": "checked on", "Chiusi per l'inverno, non in lista:": "Closed for the winter, not listed:", "Attenzione: passi chiusi d'inverno sul percorso": "Warning: passes closed in winter on the route",
  "Più ciclabili": "More bike lanes", "Gallerie e ciclabili": "Tunnels and bike lanes", "Nessuna galleria sul percorso.": "No tunnels on the route.", "In galleria: luci accese davanti e dietro, anche di giorno, e qualcosa di chiaro o riflettente.": "In tunnels: front and rear lights on, even by day, and something bright or reflective.", "«Più ciclabili» cerca piste e strade tranquille, a costo di qualche km in più.": "\"More bike lanes\" looks for bike paths and quiet roads, at the cost of a few extra km.",
  "Neve in quota": "Snow at the top", "Chiusura invernale?": "Winter closure?", "Chiuso": "Closed", "Forse chiuso": "Maybe closed", "La tua bici": "Your bike", "Cambio": "Groupset", "Denti corona": "Chainring teeth", "2 corone": "2 rings", "1 corona": "1 ring", "fino a": "down to", "Da quale versante?": "Which side?", "Ti porto all'inizio del versante scelto e poi su per la sua strada fino in cima.": "I take you to the bottom of the side you choose, then up its road to the top.", "inizio a": "starts", "da te": "from you", "il più vicino": "the nearest", "quello che stai guardando": "the one you are viewing", "Rapporti consigliati": "Recommended gears", "Sviluppo minimo": "Min. development", "Rapporto": "Gear", "qualsiasi": "any", "rampa più dura": "steepest ramp", "km più duro": "hardest km", "a": "at", "più agile di": "easier than", "anche": "even", "Strada": "Road", "Gravel": "Gravel", "Bici": "Bike", "Marca": "Brand", "Doppia": "Double", "Monocorona": "Single ring", "Guarnitura": "Crankset", "Corona": "Chainring", "denti": "teeth", "Il primo numero è la corona piccola, il secondo il pignone più grande della cassetta.": "The first number is the small chainring, the second the biggest cog of the cassette.", "Corone": "Chainrings", "pignoni": "cogs", "Sviluppo = metri percorsi a ogni giro di pedali.": "Development = metres travelled per pedal turn.", "Ruota": "Wheel", "bici di": "bike", "corridore di": "rider", "fondo sterrato": "unpaved surface", "È il rapporto più duro che basta: uno più agile non guasta, e sulle rampe brevi ci si può alzare sui pedali.": "It is the hardest gear that is enough: an easier one does no harm, and on short ramps you can stand on the pedals.", "Da pedalare": "To ride", "Strade senza auto": "Car-free roads", "Le salite da pedalare": "The climbs to ride", "Vedi nell'elenco": "See it in the list", "Eventi": "Events", "Tutti": "All", "Strade chiuse": "Roads closed", "Corse": "Races", "Filtro": "Filter", "In ordine di data, dal prossimo in calendario. Tocca una salita per aprirla.": "By date, the nearest first. Tap a climb to open it.", "Randonnée": "Randonnée", "Strade chiuse ai veicoli": "Roads closed to traffic", "Strada chiusa ai veicoli": "Road closed to traffic", "Gare professionistiche": "Pro races", "Gara professionistica": "Pro race", "Altri eventi": "Other events", "Evento": "Event", "Solo entro 150 km da me": "Only within 150 km of me", "Carico gli eventi…": "Loading events…", "Nessun evento entro 150 km da te.": "No events within 150 km of you.", "Nessun evento in programma.": "No events coming up.", "fino al": "until", "Sito ufficiale": "Official site", "Fonte": "Source", "Difficoltà minima": "Minimum difficulty", "Granfondo, bike day e strade chiuse: apri Eventi": "Gran fondos, bike days and closed roads: open Events", "Nessuna salita con questa difficoltà entro 120 km: allarga l'intervallo di difficoltà o sposta la mappa e riapri Oggi.": "No climbs of this difficulty within 120 km: widen the difficulty range or move the map and open Today again.", "Difficoltà massima": "Maximum difficulty", "Nevica in cima: strada probabilmente innevata o chiusa. Verifica prima di partire.": "Snowing at the top: the road is probably snowy or closed. Check before you go.", "C'è neve in cima: strada probabilmente innevata o chiusa. Verifica prima di partire.": "There is snow at the top: the road is probably snowy or closed. Check before you go.",
  "Fine": "End", "Voce": "Voice", "poi": "then", "Navigazione avviata": "Navigation started", "Percorso non trovato: riprova tra poco": "Route not found: try again shortly", "Questo versante non ha il tracciato": "This side has no track",
  "Acqua": "Water", "Dove sono gli amici: chi si è fermato, chi è fuori traccia, chi è in cima e chi manca": "Where your friends are: who has stopped, who is off the route, who is at the top and who is still to come", "Anche le svolte, per non perdersi": "The turns too, so you don't get lost", "Dove sono tutti": "Where everybody is", "Ogni 20 minuti": "Every 20 minutes", "Solo le novità": "Only news", "Sei fuori traccia": "You're off the route", "Telefono in tasca? La Radio Gruppetto ti dice a voce dove sono gli altri, chi si è fermato e chi è fuori traccia.": "Phone in your pocket? Radio Gruppetto tells you where the others are, who has stopped and who is off the route.",
  "Profilo pubblico": "Public profile", "Aperto: lo vede chi ha il link o conosce il nome": "Open: anyone with the link or the name can see it", "Guardalo": "See it", "Cosa mostro": "What I show", "Adesso è privato: questa pagina la vedi solo tu. Se lo apri, scegli voce per voce cosa mostrare.": "It's private now: only you see this page. If you open it, you choose what to show, item by item.", "Apri il profilo pubblico": "Open a public profile", "Nome utente": "Username", "es. mario.rossi": "e.g. mario.rossi", "Dove pedali (se vuoi)": "Where you ride (if you like)", "es. Valle Brembana": "e.g. Valle Brembana", "Salite che ho aggiunto alla mappa": "Climbs I added to the map", "quelle accettate, e il mio livello": "the accepted ones, and my level", "Salite che ho fatto": "Climbs I've done", "solo i nomi: niente date né tempi": "names only: no dates, no times", "non ne hai ancora": "none yet", "La mia bici": "My bike", "prima mettila nel profilo": "add it to your profile first", "Quali giri": "Which rides", "Il pezzo intorno alla partenza e all'arrivo viene tolto: non si vede dove abiti.": "The stretch around the start and the finish is cut off: nobody sees where you live.", "Non si vedono mai: email, tempi, date, watt per chilo e posizione.": "Never shown: email, times, dates, watts per kilo and position.", "Ho almeno 14 anni": "I'm at least 14", "Apri il profilo": "Open the profile", "Torna privato": "Make it private again", "Conferma: cancella la pagina pubblica": "Confirm: delete the public page", "Il profilo è di nuovo privato": "Your profile is private again", "Il profilo è aperto": "Your profile is open", "Da 3 a 20 caratteri: lettere, numeri, punto, trattino.": "3 to 20 characters: letters, numbers, dot, dash.", "Questo nome non si può usare.": "This name can't be used.", "Il profilo pubblico è solo per chi ha almeno 14 anni.": "A public profile is only for people aged 14 or over.", "Salvo…": "Saving…", "Questo nome è già preso: provane un altro.": "This name is taken: try another.", "Prima conferma la tua email: apri il messaggio che ti abbiamo mandato.": "Confirm your email first: open the message we sent you.", "Non ancora attivo: manca una regola sul server. Riprova tra poco.": "Not active yet: a server rule is missing. Try again soon.", "Qui non c'è nessuno": "Nobody here", "Il nome è sbagliato, o chi lo usa ha scelto di restare privato.": "The name is wrong, or its owner chose to stay private.", "Torna alla home": "Back to home", "Segnala": "Report", "Salite fatte": "Climbs done", "La bici": "The bike", "Aggiunte alla mappa": "Added to the map", "Per ora mostra solo il nome.": "For now it only shows the name.", "Questo giro non c'è più": "This ride is gone", "salita aggiunta": "climb added", "salite aggiunte": "climbs added", "Segnala il profilo": "Report this profile", "Es.: nome offensivo, si finge un'altra persona.": "E.g. offensive name, pretending to be someone else.",
  // the whole group on the map of the navigator (31/12/2026)
  "Tutto il gruppo": "Whole group", "Segui me": "Follow me", "Cosa mostra la mappa": "What the map shows", "davanti": "ahead", "dietro": "behind", "con te": "with you", "Quale radio vuoi?": "Which radio do you want?", "Schermo nero, telefono in tasca": "Black screen, phone in the pocket", "Radio Gruppetto lascia la mappa accesa, se non spunti lo schermo nero. Con le altre due lo schermo diventa nero: tieni premuto il lucchetto per uscire.": "Radio Gruppetto keeps the map on, unless you tick the black screen. With the other two the screen goes black: hold the lock to get out.",
  "Inizia il gruppo": "Start the bunch ride", "Ho il link di un gruppo": "I have a group link", "Hai ricevuto il link di un gruppo?": "Got a group link?", "Incollalo qui": "Paste it here", "Oppure fanne uno tu:": "Or start your own:", "Sei già in un gruppo: per farne un altro, prima lascialo": "You're already in a group: leave it first to start another", "La partenza è a": "The start is", "Il percorso è a": "The route is", "Cerco la strada per la partenza…": "Finding the way to the start…", "Ti riporto sul percorso…": "Taking you back to the route…", "verso la partenza": "on the way to the start", "Oppure entra da qui:": "Or join from here:", "Aprilo in Safari": "Open it in Safari", "Sei dentro un'altra app: qui la posizione può non funzionare. Tocca il menu della finestra e scegli «Apri in Safari».": "You're inside another app: your position may not work here. Tap this window's menu and choose “Open in Safari”.", "Aprilo in Chrome": "Open it in Chrome", "Sei dentro un'altra app: qui la posizione può non funzionare.": "You're inside another app: your position may not work here.", "Apri in Chrome": "Open in Chrome", "Hai già l'app": "You have the app", "Se il tasto non la apre, tocca l'icona di LocaRide: ti porta dritto in questo gruppo.": "If the button doesn't open it, tap the LocaRide icon: it takes you straight to this group.", "Apri nell'app": "Open in the app", "Meglio con l'app": "Better with the app", "Installala, aprila, poi Giro, «Ho il link di un gruppo» e incolla.": "Install it, open it, then Ride, “I have a group link”, and paste.", "Installa l'app": "Install the app", "Entra con l'app": "Join with the app", "Gratis, un minuto, senza store. Poi tocca l'icona di LocaRide: ti porta dritto in questo gruppo.": "Free, one minute, no store. Then tap the LocaRide icon: it takes you straight to this group.",
  "È uscita una nuova versione di LocaRide": "A new version of LocaRide is out", "Aggiorna": "Update", "Voce e GPS attivi": "Voice and GPS on", "Non premere il tasto di accensione: il navigatore si fermerebbe": "Don't press the power button: navigation would stop", "Tieni premuto per sbloccare": "Press and hold to unlock", "Telefono in tasca": "Phone in pocket", "Telefono in tasca: quanta voce vuoi?": "Phone in your pocket: how much voice?", "Poi lo schermo diventa nero: tieni premuto il lucchetto per uscire.": "Then the screen goes black: press and hold the lock to get out.", "Nomi delle vie non disponibili: ti guido con fontane e bar": "Street names unavailable: I\u2019ll guide you by fountains and bars", "Solo le svolte, come la radiolina dei pro, e ogni tanto la conferma che sei sul percorso giusto": "Turns only, like the pros\u2019 race radio, and now and then a word that you\u2019re on the right route", "Le svolte con il nome della via o del sentiero e un punto di riferimento (fontana, bar), i km che mancano e la conferma che sei sul percorso giusto": "Turns with the street or trail name and a landmark (fountain, bar), the km to go, and a word that you\u2019re on the right route", "Conferma «sei sul percorso giusto»": "\u201cYou\u2019re on the right route\u201d", "Auto: si adatta": "Auto: adapts", "Ogni 3 minuti": "Every 3 minutes", "Ogni 5 minuti": "Every 5 minutes", "Ogni 10 minuti": "Every 10 minutes", "Mai": "Never", "Ricentra": "Re-centre", "Naviga fin qui": "Navigate here", "Naviga fino alla salita": "Navigate to the climb", "Naviga": "Navigate", "arrivo": "arrival", "Ricalcolo il percorso…": "Recalculating the route…", "Fuori percorso: torna sulla linea": "Off route: get back on the line", "Continua dritto": "Go straight on", "Gira a sinistra": "Turn left", "Gira leggermente a sinistra": "Turn slightly left", "Gira decisamente a sinistra": "Turn sharp left", "Gira a destra": "Turn right", "Gira leggermente a destra": "Turn slightly right", "Gira decisamente a destra": "Turn sharp right", "Tieni la sinistra": "Keep left", "Tieni la destra": "Keep right", "Fai inversione a U": "Make a U-turn", "Alla rotonda": "At the roundabout", "Esci a sinistra": "Exit left", "Esci a destra": "Exit right", "Segnale GPS debole: riprendo appena torna": "Weak GPS signal: back as soon as it returns", "Posizione non disponibile: attiva il GPS": "Location not available: turn on GPS",
  "Bike Day: strada solo per bici": "Bike Day: road for bikes only", "Strade chiuse ed eventi": "Road closures and events", "Strada chiusa": "Road closed", "Solo bici": "Bikes only", "Granfondo": "Gran fondo", "Corsa": "Race", "fonte": "source", "Nessuna chiusura o evento nei prossimi 60 giorni.": "No closures or events in the next 60 days.", "Attenzione: strade chiuse o eventi nel giorno scelto": "Heads up: closures or events on the chosen day", "Strada chiusa al traffico al passaggio della corsa: orari nelle ordinanze dei comuni.": "Road closed to traffic while the race passes: times in the local council orders.", "Strade chiuse al traffico al passaggio della corsa: orari nelle ordinanze dei comuni.": "Roads closed to traffic while the race passes: times in the local council orders.", "News e stato della strada": "News and road status",
  "Valutazioni della community": "Community ratings", "Non disponibili ora.": "Not available now.",
  "Ancora nessun voto: il primo è tuo.": "No votes yet: be the first.", "Emozione": "Thrill", "Paesaggio": "Scenery", "Traffico": "Traffic",
  "Il tuo voto": "Your vote", "Il tuo voto (puoi cambiarlo)": "Your vote (you can change it)", "Commento": "Comment", "Invia voto": "Send vote",
  "Grazie, voto salvato.": "Thanks, vote saved.", "Dai un voto da 1 a 5 a tutte e quattro le voci.": "Rate all four items from 1 to 5.",
  "Accedi per votare": "Sign in to vote", "Conferma la tua email per votare": "Confirm your email to vote",
  "Segnala un errore": "Report a mistake", "Segnala un errore su questa salita": "Report a mistake on this climb", "Segnala informazione": "Report information",
  "Cosa non va": "What's wrong", "Il tracciato è sbagliato": "The track is wrong", "Manca un versante": "A side is missing",
  "Strada chiusa o rovinata": "Road closed or damaged", "Numeri sbagliati (km, quota, pendenza)": "Wrong numbers (km, altitude, gradient)", "Altro": "Other",
  "Dettagli": "Details", "Invia segnalazione": "Send report", "Accedi per segnalare": "Sign in to report",
  "Es.: da Mazzo la salita parte dal paese e sale diretta, qui passa da Grosio.": "E.g. from Mazzo the climb starts in the village and goes straight up, here it goes through Grosio.",
  "Scrivi cosa non va (almeno qualche parola).": "Write what's wrong (a few words at least).",
  "Segmenti Strava": "Strava segments", "Cerca segmenti": "Find segments", "Tornanti e tempi di salita": "Hairpins and climbing times",
  "Tornanti": "Hairpins", "I tuoi W/kg": "Your W/kg", "Tu": "You", "Versanti a confronto": "Sides compared",
  "Avvia modalità salita": "Start climb mode", "GPX": "GPX", "+ Giro": "+ Ride",
  // account
  "Accedi": "Sign in", "Accedi con Google": "Sign in with Google", "oppure con la tua email": "or with your email", "Email": "Email", "Password": "Password",
  "Password dimenticata?": "Forgot password?", "Password dimenticata": "Forgot password", "Crea un account": "Create an account", "Torna all'accesso": "Back to sign in",
  "Nome (facoltativo)": "Name (optional)", "Crea account": "Create account", "Invia link": "Send link",
  "Hai già l'account nell'app classica? È lo stesso: se sei collegato lì, lo sei anche qui.": "Already have an account in the classic app? It's the same one: signed in there, signed in here.",
  "Account creato: conferma la mail dal link che ti abbiamo mandato, poi potrai votare.": "Account created: confirm your email from the link we sent, then you can vote.",
  "Ti abbiamo mandato un link per scegliere una nuova password.": "We sent you a link to choose a new password.",
  "Indirizzo email non valido.": "Invalid email address.", "Nessun account con questa email.": "No account with this email.", "Password sbagliata.": "Wrong password.",
  "Email o password sbagliate.": "Wrong email or password.", "Esiste già un account con questa email: accedi.": "An account with this email already exists: sign in.",
  "Password troppo corta: almeno 6 caratteri.": "Password too short: at least 6 characters.", "Troppi tentativi: riprova tra qualche minuto.": "Too many attempts: try again in a few minutes.",
  "Finestra di accesso chiusa.": "Sign-in window closed.", "Accesso non riuscito.": "Sign-in failed.", "Accesso non disponibile": "Sign-in not available",
  "Controllo l'accesso…": "Checking sign-in…", "Esci": "Sign out",
  // ride mode
  "Modalità salita": "Climb mode", "Alla cima": "To the top", "Dislivello che manca": "Climbing left", "Prossimo km": "Next km", "Cima": "Top",
  "Cerco la tua posizione…": "Finding your position…", "Posizione non disponibile: attiva il GPS o usa il cursore qui sotto.": "Position not available: turn on GPS or use the slider below.",
  "Prova senza GPS: sposta il cursore lungo la salita": "Try without GPS: move the slider along the climb",
  // oggi
  "Oggi si sale": "Ride today", "Cerco le salite intorno a te…": "Looking for climbs around you…", "Entro 60 km da te": "Within 60 km of you",
  "Intorno al centro della mappa": "Around the map centre", "Le salite più belle vicino a te, ordinate in base al meteo sul GPM: temporali, pioggia, vento e freddo.": "The best climbs near you, sorted by weather at the top: storms, rain, wind and cold.",
  "Nessuna salita dura entro 120 km: sposta la mappa su una zona di montagna e riapri Oggi.": "No hard climb within 120 km: move the map to a mountain area and reopen Today.",
  "Meteo non disponibile ora. Riprova tra poco.": "Weather not available now. Try again shortly.", "Domani": "Tomorrow", "Dopodomani": "Day after tomorrow",
  // diario
  "Le tue salite": "Your climbs", "Carica i tuoi giri": "Upload your rides", "Non riesco a leggere le tue salite ora.": "Can't read your climbs right now.",
  "Qui compaiono le salite che hai fatto davvero, con i tempi registrati dal tuo dispositivo.": "Here you see the climbs you really rode, with the times recorded by your device.",
  "Ancora nessuna. Carica i tuoi giri: un GPX o FIT, oppure lo zip dell'export completo di Strava o Garmin Connect.": "None yet. Upload your rides: a GPX or FIT, or the zip of your full Strava or Garmin Connect export.",
  "salite": "climbs", "passaggi": "efforts", "m la più alta": "m the highest", "Dove": "Where",
  // giro (route builder)
  "Il tuo giro": "Your ride", "nessuna tappa": "no stops", "Partenza": "Start", "Arrivo": "Finish", "Sposta su": "Move up", "Sposta giù": "Move down",
  "Togli tappa": "Remove stop", "Tipo di strada": "Road type", "Anche sterrato": "Gravel ok", "Più corto": "Shortest",
  "Calcolo salite, quote e fondo…": "Working out climbs, heights and surface…", "km circa": "km approx.", "Calcolo il percorso…": "Calculating the route…", "Percorso non trovato: sposta una tappa su una strada.": "No route found: move a stop onto a road.",
  "Passaggio": "Via point", "Trascina la linea per passare da un'altra strada.": "Drag the line to take another road.",
  "Tieni premuto sulla linea e trascina per passare da un'altra strada.": "Hold the line and drag it to take another road.", "Trascina per cambiare il percorso": "Drag to change the route",
  "Più giorni": "Several days", "Bici e bagagli": "Bike and luggage", "Allenamento": "Fitness", "Cerco i paesi dove fermarsi…": "Looking for towns to stop in…",
  "Bici leggera": "Light bike", "Bikepacking": "Bikepacking", "Cicloturismo con borse": "Touring with panniers", "Viaggio con tenda": "Camping tour",
  "Tranquillo": "Easy-going", "Allenato": "Trained", "Sportivo": "Athletic",
  "borsello e poco altro": "a small bag and little else", "borse da telaio e sella": "frame and saddle bags", "portapacchi e borse laterali": "rack and panniers", "campeggio e cucina": "tent and stove",
  "poche uscite, ritmo da gita": "few rides, leisure pace", "esco ogni settimana": "I ride every week", "gran fondo, salite lunghe": "gran fondos, long climbs",
  "GPX del giorno": "Day GPX",
  "Attività": "Activity", "Bici da strada": "Road bike", "Gravel / MTB": "Gravel / MTB", "Escursione": "Hike", "Cammino": "Long walk", "Corsa / trail": "Run / trail",
  "Sterrato e strade bianche": "Gravel and dirt roads", "Sentieri": "Trails", "Sentieri e strade": "Trails and roads", "Strade": "Roads",
  "di corsa": "running", "a piedi": "on foot", "Zaino": "Backpack", "Zainetto": "Daypack", "Zaino da rifugi": "Hut-to-hut pack", "Zaino con tenda": "Pack with tent",
  "giornata, rientro ogni sera": "day trips, home every night", "sacco lenzuolo, ricambi": "sleeping liner, spare clothes", "tenda, fornellino, cibo": "tent, stove, food",
  "passeggiate, ritmo lento": "walks, slow pace", "escursioni frequenti": "frequent hikes", "trail, lunghe giornate": "trail runs, long days",
  "Road book di tutti i giorni": "Road book for every day",
  "Aggiungi almeno un'altra tappa.": "Add at least one more stop.",
  "Tocca la mappa per mettere la partenza, poi le tappe. Puoi toccare anche una salita, o usare «Al giro» nella sua scheda.": "Tap the map to set the start, then the stops. You can also tap a climb, or use «+ Ride» on its page.",
  "in sella": "riding", "quota max": "top", "Profilo del giro": "Ride profile", "Salite sul percorso": "Climbs on the route",
  "Meteo lungo il giro": "Weather along the ride", "Giorno": "Day", "Ora": "Time", "Temp.": "Temp.", "fuori previsione": "beyond the forecast",
  "Punto più alto": "Highest point", "Acqua lungo il giro": "Water along the ride", "Cerco fontane vicino alla strada…": "Looking for fountains near the road…",
  "Nel GPX con punti utili trovi questi punti e le cime delle salite.": "The GPX with useful points has these and the climb summits.",
  "GPX con punti utili": "GPX with useful points", "Svuota": "Clear", "Percorso di riserva (OSRM): senza quote né fondo.": "Fallback route (OSRM): no elevation or surface.",
  "asfalto": "paved", "sterrato": "gravel", "naturale": "natural", "altro": "other", "Massimo 30 tappe": "30 stops at most",
  "Manda al dispositivo": "Send to device", "Il tuo dispositivo": "Your device", "Dispositivo": "Device", "Condividi con un'app": "Share with an app",
  "Scarica il GPX": "Download the GPX", "Strava o Komoot": "Strava or Komoot",
  "Asfalto, poi sterrato": "Paved, then gravel", "Tratto finale sterrato": "Unpaved final stretch", "Ultimi km senza asfalto:": "Unpaved km at the end:", "Per ora meglio la gravel o gomme larghe.": "For now a gravel bike or wide tyres are better.", "Prima del Giro d'Italia il fondo sarà stabilizzato e battuto: lavori attesi ad aprile 2027.": "Before the Giro d'Italia the surface will be stabilised and compacted: works expected in April 2027.",
  "Strada chiusa su questo versante": "Road closed on this side", "Motivo: rischio di caduta massi.": "Reason: risk of rockfall.", "Per OpenStreetMap la strada è chiusa.": "OpenStreetMap marks the road as closed.", "Prima riapertura prevista:": "First reopening expected:", "Verifica prima di partire, o chiedi a chi è del posto.": "Check before you go, or ask a local.", "chiusa": "closed",
  "Dati da verificare": "Data to be checked", "Segnala com'è davvero": "Tell us what it's really like",
  "Garmin non accetta file inviati da un sito: scarica il GPX, poi su Garmin Connect (meglio dal computer) apri Allenamento e pianificazione → Percorsi → Importa e scegli il file; infine «Invia al dispositivo». Più comodo: collega Garmin a Komoot o Strava, i percorsi arrivano da soli.": "Garmin does not accept files sent by a website: download the GPX, then on Garmin Connect (best from a computer) open Training & Planning → Courses → Import and pick the file; then «Send to device». Easier: link Garmin to Komoot or Strava and routes arrive by themselves.",
  "Dal telefono: «Condividi con un'app» e scegli Wahoo ELEMNT; il percorso arriva al ciclocomputer alla prossima sincronizzazione. In alternativa scarica il GPX e aprilo con l'app ELEMNT.": "From the phone: «Share with an app» and pick Wahoo ELEMNT; the route reaches the bike computer at the next sync. Or download the GPX and open it with the ELEMNT app.",
  "Scarica il GPX e caricalo nella dashboard Hammerhead (Percorsi → Importa): il Karoo lo scarica da solo.": "Download the GPX and upload it to the Hammerhead dashboard (Routes → Import): the Karoo downloads it by itself.",
  "Scarica il GPX e importalo su Komoot: se il ciclocomputer è collegato a Komoot, il percorso arriva da solo.": "Download the GPX and import it into Komoot: if your bike computer is linked to Komoot, the route arrives by itself.",
  "Scarica il GPX e importalo come percorso su Strava: se il ciclocomputer è collegato a Strava, il percorso arriva da solo.": "Download the GPX and import it as a route on Strava: if your bike computer is linked to Strava, the route arrives by itself.",
  "Bryton, Coros, Sigma, Apple Watch...: «Condividi con un'app» e scegli l'app del tuo dispositivo, oppure scarica il GPX e aprilo con lei.": "Bryton, Coros, Sigma, Apple Watch...: «Share with an app» and pick your device's app, or download the GPX and open it with it.",
  "GPX scaricato": "GPX downloaded", "Apri Garmin Connect": "Open Garmin Connect", "Apri la dashboard": "Open the dashboard", "Apri Komoot": "Open Komoot", "Apri Strava": "Open Strava",
  // profile (app.mjs renderDiario)
  "Profilo": "Profile", "Il tuo profilo": "Your profile", "Accedi o crea un account": "Sign in or create an account", "Esci": "Sign out",
  "Con un account ritrovi le salite che hai fatto davvero con i tuoi tempi, salvi i giri, voti le salite e ne proponi di nuove. Gratis.": "With an account you get back the climbs you really rode with your times, save rides, rate climbs and suggest new ones. Free.",
  "Impostazioni": "Settings", "Lingua": "Language", "Watt per kg": "Watts per kg", "per i tempi stimati in salita": "for the estimated climbing times", "Salvato": "Saved",
  // share the ride (app.mjs shareGiroDialog)
  "Condividi il giro": "Share the ride", "Link del giro": "Link to the ride", "Chi lo apre vede lo stesso percorso in LocaRide": "Whoever opens it sees the same route in LocaRide",
  "Immagine": "Image", "Per Instagram, WhatsApp, Strava: tracciato, profilo e numeri": "For Instagram, WhatsApp, Strava: route, profile and numbers",
  "Road book da stampare": "Printable road book", "Una pagina A4 con profilo, salite, orari, acqua e meteo. Anche in PDF": "One A4 page with profile, climbs, times, water and weather. PDF too",
  "Piano": "Flat", "Discesa": "Descent", "Discese impegnative": "Demanding descents",
  "I freni scaldano: frena a tratti, non tenerli sempre tirati, e rallenta prima delle curve.": "Brakes heat up: brake in bursts, don't drag them, and slow down before the bends.",
  "Stima automatica da dati OSM e del terreno: non vede ghiaia, lavori o asfalto bagnato. Non sostituisce la segnaletica né la prudenza.": "Automatic estimate from OSM and terrain data: it can't see gravel, roadworks or wet tarmac. It doesn't replace road signs or caution.",
  "Preparo l'immagine…": "Preparing the image…", "Scarica": "Download", "Road book scaricato: aprilo e stampa": "Road book downloaded: open it and print", "Preparo il road book…": "Preparing the road book…", "Pronto: mappa, salite numerate, profilo, orari e meteo lungo il giro. Da stampare o salvare in PDF.": "Ready: map, numbered climbs, profile, times and weather along the ride. Print it or save it as PDF.", "Apri": "Open",
  // main roads overlay (app.mjs setTraffic)
  "Privacy": "Privacy", "Protetto da reCAPTCHA: valgono la": "Protected by reCAPTCHA: the Google", "e i": "and", "Termini": "Terms", "di Google.": "apply.", "niente pubblicità, visite contate senza cookie": "no ads, visits counted without cookies", "informativa privacy": "privacy notice", "Codice sorgente": "Source code", "licenza AGPL-3.0": "AGPL-3.0 licence",
  // Giro: treno + bici (app.mjs trainHtml)
  "Con i treni che troviamo arrivi più tardi che in bici da casa.": "With the trains we find you get there later than riding from home.", "Orari ufficiali": "Official timetable", "Treni ogni ora, con la bici a bordo, ma non sono nei nostri orari: guarda quelli ufficiali.": "A train every hour, bikes on board, but not in our timetables: check the official ones.", "L'ora di partenza di oggi è già passata: treni da adesso. Per domani cambia il giorno.": "Today's start time has passed: trains from now. For tomorrow, change the day.", "L'ultimo treno è già partito: il primo è il giorno dopo alle": "The last train has gone: the first one is the next day at", "Condividi dove sono adesso": "Share where I am now",
  "principali": "main", "secondarie": "secondary", "Ciclabili": "Cycleways", "solo bici": "bikes only", "coi pedoni o sterrate": "shared with walkers or unpaved", "Legenda delle ciclabili": "Cycleways legend", "Autostrade, strade principali e secondarie in evidenza col loro numero, su ogni mappa: di solito più auto e camion. È la classe della strada, non un conteggio del traffico.": "Motorways, main and secondary roads highlighted with their number on any map: usually more cars and trucks. It is the road class, not a traffic count.", "Sulla mappa le ciclabili sono magenta. Tratteggiate: coi pedoni o sterrate, si va più piano.": "Cycleways are magenta on the map. Dashed: shared with walkers or unpaved, so slower.",
  "Segui il Gruppetto": "Follow the Gruppetto", "Siete in più di uno? Segui il Gruppetto": "More than one of you? Follow the Gruppetto", "Tutti sulla stessa mappa, ognuno col suo passo: vedi chi è avanti, chi è dietro e a che ora arriva in cima. Fino a 10 persone, basta il link.": "Everyone on the same map, each at their own pace: see who is ahead, who is behind and when they reach the top. Up to 10 people, all you need is the link.", "Nome del giro": "Ride name", "Quando si parte": "When you start",
  // un GPX aperto come giro (lib/gpxin.mjs)
  "Che attività è?": "What activity is it?", "Serve per i tempi e per la mappa. La cambi quando vuoi.": "It sets the times and the map. Change it whenever you like.", "Il file non è arrivato: aprilo da qui con «Apri un GPX»": "The file did not arrive: open it from here with «Open a GPX»",
  "Apri un GPX": "Open a GPX", "Apri il GPX": "Open the GPX", "da un GPX": "from a GPX", "Aprire il GPX?": "Open the GPX?", "Prende il posto del giro che stavi disegnando.": "It replaces the ride you were drawing.", "Quale apro?": "Which one?", "In questo file c'è più di una traccia.": "This file holds more than one track.", "La traccia è quella del tuo file, non la ricalcolo.": "This is the track from your file, not recalculated.", "Modifica il percorso": "Edit the route", "Modificare il percorso?": "Edit the route?", "Lo ricalcolo sulle strade con tappe che puoi spostare: in qualche punto può cambiare rispetto al tuo file.": "I recalculate it on roads, with stops you can move: here and there it may differ from your file.", "Tieni la traccia del file": "Keep the file's track", "È aperto un GPX: per aggiungere tappe tocca «Modifica il percorso»": "A GPX is open: to add stops tap «Edit the route»", "Chiudo la traccia aperta dal GPX. Il file resta sul tuo dispositivo.": "This closes the track opened from the GPX. The file stays on your device.", "Il file non ha le quote: le leggo dal terreno…": "The file has no elevation: reading it from the terrain…", "Il file non ha le quote: dislivello e profilo sono indicativi, letti dal terreno.": "The file has no elevation: climbing and profile are approximate, read from the terrain.", "Il file non ha le quote e ora non riesco a leggerle dal terreno: mostro solo la linea.": "The file has no elevation and I can't read it from the terrain right now: showing the line only.", "Chi lo apre vede il percorso ricalcolato sulle strade: può cambiare in qualche punto": "Whoever opens it sees the route recalculated on roads: it may differ here and there", "File GPX": "GPX file", "La traccia identica alla tua": "The exact same track as yours",
  "Ora di partenza": "Start time", "Quanto resta aperto dalla partenza": "How long it stays open from the start", "Traccia": "Route", "Carica un GPX": "Upload a GPX", "Crea il gruppo": "Create the group",
  "Chi ha il link vede dove siete, quindi mandalo solo a chi viene. La posizione si accende da un'ora prima della partenza, è cifrata e alla fine sparisce tutto.": "Anyone with the link sees where you are, so send it only to those who are coming. Positions turn on from one hour before the start, are encrypted, and everything disappears at the end.", "dal Giro aperto": "from the open Ride", "dal tuo GPX": "from your GPX", "Nessuna: vi vedete sulla mappa, senza orari di arrivo.": "None: you see each other on the map, without arrival times.", "Leggo la traccia…": "Reading the route…",
  "Qui non trovo una traccia: prova con un altro GPX.": "I can't find a route in here: try another GPX.", "Creo il gruppo…": "Creating the group…", "Il gruppetto": "The gruppetto", "Invita il gruppetto": "Invite the gruppetto", "Chi apre il link scrive il suo nome ed entra. Niente da installare, niente account.": "Whoever opens the link types their name and joins. Nothing to install, no account.",
  "Cerco il gruppetto…": "Looking for the gruppetto…", "Non riesco a leggerlo ora": "I can't read it right now", "Gruppo finito": "Group over", "È scaduto o è stato chiuso. Fatene un altro dal Giro.": "It has expired or was closed. Make another one from the Ride.", "Senza nome": "No name",
  "arrivato": "arrived", "in cima": "at the top", "fuori traccia": "off the route", "Si parte": "You start", "in diretta, fino alle": "live, until",
  "Invita": "Invite", "Punto di ritrovo": "Meeting point", "Ritrovo": "Meeting point", "tu": "you", "Il link è pronto. La posizione si accende da un'ora prima della partenza: riaprilo allora.": "The link is ready. Positions turn on from one hour before the start: open it again then.",
  "Per ora ci sei solo tu: manda il link agli altri.": "You are the only one so far: send the link to the others.", "Ancora nessuno in strada.": "Nobody on the road yet.", "Traccia nel Giro": "Route in the Ride", "Annulla il gruppo": "Cancel the group", "Il tuo nome": "Your name",
  "Entra": "Join", "Entrando, chi ha il link vede dove sei finché non esci. Oppure resta qui a guardare.": "Once you join, anyone with the link sees where you are until you leave. Or stay here and just watch.", "Annullo il gruppo?": "Cancel the group?", "Il link smette di funzionare per tutti.": "The link stops working for everyone.", "Tienilo": "Keep it",
  "Esci dal gruppetto": "Leave the gruppetto", "Esco solo io": "Only I leave", "Chiudi il gruppo per tutti": "Close the group for everyone", "Non riesco ora: riprova tra poco": "Not now: try again in a moment", "Chiuso per tutti: nessuno vede più nessuno.": "Closed for everyone: nobody sees anybody any more.",
  "Scrivi il tuo nome, così gli altri sanno chi sei.": "Type your name, so the others know who you are.", "Il gruppetto è al completo: potete essere in dieci": "The gruppetto is full: ten people at most", "Non riesco a entrare ora: riprova tra poco": "I can't join right now: try again in a moment", "Il gruppetto è finito": "The gruppetto is over", "È scaduto: la posizione non si vede più.": "It has expired: your position is no longer visible.",
  "È stato chiuso: la posizione non si vede più.": "It was closed: your position is no longer visible.", "Sei fuori. L'ultima posizione sparisce alla fine del giro": "You are out. Your last position disappears when the ride ends", "Gruppetto": "Gruppetto", "Tutti sulla mappa con questa traccia: chi arriva in cima e quando": "Everyone on the map with this route: who reaches the top and when", "oggi": "today",
  "domani": "tomorrow", "6 ore": "6 hours", "12 ore": "12 hours",
  "Lascia": "Leave",
  "Aperto fino alle": "Open until",
  "Per oggi è tardi: ti mostro i treni di domani.": "It's too late for today: here are tomorrow's trains.", "Parti da casa alle": "Leave home at", "in bici fino a": "by bike to", "Bus Perego (Tirano-Bormio).": "Perego bus (Tirano-Bormio).", "Porta le bici: il posto si prenota alle biglietterie di Tirano e Bormio. Portabici da maggio a ottobre. Non è nei nostri orari: guarda quelli ufficiali.": "It carries bikes: book the space at the ticket offices in Tirano and Bormio. Bike racks from May to October. It is not in our timetables: check the official ones.",
  "Come ci arrivi": "How you get there", "Tagli la pianura in treno e parti in bici più vicino alle salite.": "Skip the flat part by train and start riding closer to the climbs.", "Cerca un treno": "Find a train", "Cerco stazioni e treni…": "Looking for stations and trains…", "Riprova": "Try again", "Tutto in bici": "All by bike", "da casa": "from home", "In bici dalla stazione: all'arrivo verso le": "By bike from the station: at the finish around", "Treno + bici": "Train + bike", "Altri orari e ritorno": "Other times and return", "Andata": "Outbound", "Ritorno da": "Return from", "Cerco i treni del ritorno…": "Looking for trains back…", "Nessun treno con la bici dopo l'arrivo: valuta di tornare in bici o un'altra stazione.": "No train with bikes after you arrive: ride back or try another station.", "Dopo l'ultima tappa del giro; la strada fino alla stazione non è contata.": "After the last stop of the ride; the way back to the station is not counted.", "Nessuna stazione utile vicino alla prima tappa.": "No useful station near the first stop.", "Bici a bordo": "Bike on board", "Bici: da verificare": "Bike: check the timetable", "Bici con prenotazione": "Bike with reservation", "Bici non ammessa": "No bikes", "Orari:": "Timetables:", "Regole bici degli operatori: verifica sempre sull'orario ufficiale.": "Bike rules from the operators: always check the official timetable.",
  "Con l'account salviamo solo ciò che serve alle funzioni che usi:": "With an account we only store what the features you use need:",
  "Strade trafficate": "Busy roads", "Legenda delle strade": "Roads legend", "Strade": "Roads", "autostrade": "motorways", "statali": "main roads", "provinciali": "secondary",
  "Autostrade, statali e provinciali principali in evidenza, su ogni mappa: di solito più auto e camion. È la classe della strada, non un conteggio del traffico.": "Motorways, main and secondary roads highlighted on any map: usually more cars and trucks. It is the road class, not a traffic count.",
  // sun and shade (app.mjs fillShade)
  "Sole e ombra": "Sun and shade", "Ombra mese per mese": "Shade month by month", "Pieno sole": "Full sun", "Poca ombra": "Little shade", "Ombra a tratti": "Shade in places", "Molta ombra": "Lots of shade", "Quasi sempre ombra": "Shade almost all the way",
  "Ombra media sul tracciato nelle ore di luce: rilievi intorno, bosco (con le foglie della stagione) ed esposizione del versante.": "Average shade on the road during daylight: surrounding terrain, forest (with the season's leaves) and the slope's aspect.",
  // install (app.mjs: card, Diario, dialog)
  "LocaRide sul telefono": "LocaRide on your phone", "App LocaRide": "LocaRide app", "Dalla Home, a tutto schermo": "From your home screen, full screen",
  "Installa": "Install", "Come fare": "How to", "Non ora": "Not now", "Installa LocaRide": "Install LocaRide", "Come installarla": "How to install it",
  "App sul telefono": "App on your phone", "Icona nella schermata Home, a tutto schermo, più veloce ad aprirsi.": "An icon on your home screen, full screen, quicker to open.",
  "Tocca": "Tap", "Condividi, nella barra del browser": "Share, in the browser bar", "Scorri e scegli": "Scroll and choose",
  "Aggiungi alla schermata Home": "Add to Home Screen", "Conferma con": "Confirm with", "Aggiungi": "Add",
  "Apri il menu del browser": "Open the browser menu", "Scegli": "Choose", "Installa app": "Install app", "(o «Aggiungi a schermata Home»)": "(or «Add to Home screen»)",
  "Se nel menu c'è «Apri app», LocaRide è già installata: aprila dall'icona.": "If the menu says «Open app», LocaRide is already installed: open it from its icon.",
  "Si apre dall'icona, a tutto schermo, e ricorda le ultime salite anche con poco campo.": "It opens from its icon, full screen, and keeps your latest climbs even with poor signal.",
  "Installata: la trovi nella schermata Home": "Installed: you'll find it on your home screen",
  "I miei giri": "My rides", "Salva": "Save", "Salva il giro": "Save the ride", "Nome": "Name", "Annulla": "Cancel", "Apri": "Open", "Elimina": "Delete", "Conferma": "Confirm",
  "Giro salvato nel Diario": "Ride saved in the Diary", "Non riesco a leggere i tuoi giri ora.": "Can't read your rides right now.", "Non eliminato": "Not deleted",
  "Nessun giro salvato. Costruiscilo nella scheda Giro e premi «Salva».": "No saved rides. Build one in the Ride tab and press «Save».", "Traccia non valida": "Invalid track",
  "Mappe": "Maps", "Notte+": "Night+", "Chiara": "Light", "Ciclabile": "Cycling", "Topografica": "Topographic", "Satellite": "Satellite",
  "di partenza": "default", "di giorno": "daytime", "per il Giro": "for rides", "terreno": "terrain", "dall'alto": "from above",
  "Nel Giro la mappa passa da sola a Ciclabile; uscendo torna la tua.": "In the Ride tab the map switches to Cycling by itself; leaving it brings yours back.",
  "Proponi salita": "Suggest a climb", "Proponi una salita": "Suggest a climb", "Proposte su invito": "Invite-only", "Ho capito": "Got it",
  "In beta le proposte sono aperte ai tester autorizzati. Scrivici se vuoi partecipare: l'account ce l'hai già, serve solo l'abilitazione.": "During beta, suggestions are open to approved testers. Get in touch if you want in: you have the account, you just need to be enabled.",
  "Il tracciato è il Giro che hai disegnato, dalla base alla cima. Pendenze e quote le ricalcoliamo noi.": "The track is the ride you drew, from the base to the top. We recompute gradients and elevations.",
  "Nome della salita": "Climb name", "Da dove si sale": "Which side", "Note per chi controlla (facoltative)": "Notes for the reviewer (optional)", "Invia proposta": "Send suggestion",
  "Manca il nome della salita.": "The climb name is missing.", "Proposta inviata · la trovi nel Diario": "Suggestion sent · you'll find it in the Diary",
  "Le mie proposte": "My suggestions", "Non riesco a leggere le tue proposte ora.": "Can't read your suggestions right now.", "Pubblicata": "Published", "Non accolta": "Declined", "In revisione": "Under review",
  "Ritira": "Withdraw", "Non ritirata": "Not withdrawn", "Livello in regione": "Level in your region", "Livello globale": "Global level", "Ciclista": "Rider", "Esploratore": "Explorer", "Cartografo": "Cartographer", "Leggenda LocaRide": "LocaRide Legend", "Crea post": "Create post", "Post 4:5": "Post 4:5", "Storia 9:16": "Story 9:16", "Formato": "Format", "Preparo l'immagine… (qualche secondo: carico la vista 3D)": "Preparing the picture… (a few seconds: loading the 3D view)", "Anteprima del post": "Post preview", "Sfondo": "Background", "Vista 3D": "3D view", "La tua foto": "Your photo", "Sposta la foto": "Move the photo", "La foto resta sul tuo telefono: l'immagine si crea qui, non viene caricata da nessuna parte.": "The photo stays on your phone: the picture is made here, nothing is uploaded.", "Non riesco ad aprire questa foto": "I can't open this photo", "Livello massimo. Grazie.": "Top level. Thank you.", "Le proposte sono su invito durante la beta.": "Suggestions are invite-only during the beta.",
  "Nessuna proposta ancora. Disegna nel Giro una salita che manca (dalla base alla cima) e premi «Proponi salita».": "No suggestions yet. Draw a missing climb in the Ride tab (base to top) and press «Suggest a climb».",
  "Vedi": "Show", "Approva": "Approve", "Rifiuta": "Reject", "Conferma rifiuto": "Confirm rejection", "Approvata": "Approved", "Rifiutata": "Rejected", "Non salvata": "Not saved", "Coda vuota.": "Queue is empty.",
  "Foresto": "Out-of-Towner", "Turista del pedale": "Pedal Tourist", "Cane Sciolto": "Stray Dog", "Servono le quote: ricalcola il percorso": "Elevations needed: recompute the route",
  "Il mio giro · LocaRide": "My ride · LocaRide",
  "Stima: VAM da W/kg (formula di Ferrari) e velocità tratto per tratto sul profilo. Vento, peso e stanchezza non contano.": "Estimate: VAM from W/kg (Ferrari's formula) and speed stretch by stretch on the profile. Wind, weight and fatigue are not counted.",
  // Giri consigliati (28/11/2026)
  "Giri consigliati": "Suggested rides",
  "Stagione": "Season",
  "Livello": "Level",
  "Inverno": "Winter",
  "Primavera": "Spring",
  "Estate": "Summer",
  "Autunno": "Autumn",
  "Facile": "Easy",
  "Medio": "Medium",
  "Impegnativo": "Hard",
  "Epico": "Epic",
  "facile": "easy",
  "impegnativo": "hard",
  "epico": "epic",
  "Carico i giri…": "Loading rides…",
  "I giri consigliati sono in preparazione: torna tra poco.": "Suggested rides are being prepared: come back soon.",
  "Nessun giro per questa stagione e questo livello. Prova un altro filtro.": "No rides for this season and level. Try another filter.",
  "Mostra altri giri": "Show more rides",
  "Apri nel Giro": "Open in Ride",
  "Non sai dove andare? Giri consigliati per la stagione": "Not sure where to ride? Suggested rides for the season",
  "da qui": "away",
  "dislivello": "climbing",
  "Periodo migliore": "Best time",
  "tutto l'anno": "all year",
  "in inverno solo in parte": "winter only partly", "in primavera solo in parte": "spring only partly",
  "in estate solo in parte": "summer only partly", "in autunno solo in parte": "autumn only partly",
  "Mostro solo la linea: una tappa non si raggiunge in bici, quindi niente dislivello né fondo. Spostala su una strada vicina.": "Showing the line only: one stop can't be reached by bike, so no climbing or surface. Move it onto a nearby road.",
  "Giri già tracciati e adatti alla stagione. Aprine uno nel Giro: trovi road book, rapporti, acqua e meteo.": "Rides already traced and right for the season. Open one in Ride for the road book, gears, water and weather.",
  "Dal più vicino a te.": "Nearest to you first.",
  "Dal più vicino al centro della mappa.": "Nearest to the map centre first.",
  "Posizione non disponibile: dal più vicino al centro della mappa.": "Location not available: nearest to the map centre first.",
  "Trascina una tappa (in lista o sulla mappa) per spostarla, la linea per passare da un'altra strada.": "Drag a stop (in the list or on the map) to move it, the line to take another road.",
  "Trascina una tappa dalla maniglia o sulla mappa per spostarla. Tieni premuto sulla linea e trascina per passare da un'altra strada.": "Drag a stop by its handle or on the map to move it. Press and hold the line, then drag, to take another road.",
  "Opzioni": "Options",
  "Scarica GPX": "Download GPX",
  "Road book da stampare": "Printable road book",
  "Proponi una salita": "Suggest a climb",
  "Ne avevi uno a metà": "You had one half done", "Riprendi il giro": "Resume the ride", "Comincia un giro nuovo": "Start a new ride",
  "Hai un giro a metà": "You have a ride half done", "È di un altro giorno. Aggiungo la salita a quello o ne comincio uno nuovo?": "It is from another day. Add the climb to it or start a new one?", "Aggiungi a quello": "Add to that one",
  "Giri bene": "You spin well", "Dura, ma ci stai": "Hard, but you can do it", "Molto dura con questi rapporti": "Very hard with these gears", "Con un rapporto più agile qui ti diverti di più.": "With an easier gear you'd enjoy this one more.",
  "Con i tuoi rapporti": "With your gears", "Rapporti": "Gears", "Che rapporto serve, da 2 a 5 W/kg": "The gear you need, from 2 to 5 W/kg", "I tuoi watt per chilo": "Your watts per kilo", "3 W/kg è un esempio: sposta il cursore sui tuoi.": "3 W/kg is an example: move the slider to yours.", "Cambia bici": "Change bike", "Metti la tua bici": "Add your bike", "Pedalate al minuto, chilometro per chilometro": "Cadence, km by km", "60 o più, giri bene": "60 or more, you spin well", "da 48 a 59, dura": "48 to 59, hard", "sotto 48, molto dura": "below 48, very hard", "Metri a ogni pedalata. Tocca un rapporto per provarlo su questa salita.": "Metres for each turn of the pedals. Tap a gear to try it on this climb.", "al minuto": "rpm", "la tua": "yours", "strada 50/34": "road 50/34", "compact 50/34": "compact 50/34", "monocorona": "single ring", "Gravel, 2 corone": "Gravel, 2 rings", "Tipo": "Type", "Cassetta": "Cassette", "Denti delle corone": "Chainring teeth", "Primo e ultimo pignone": "First and last cog", "Scrivi la corona così: 42. La cassetta così: 11-29.": "Type the ring like this: 42. The cassette like this: 11-29.", "Scrivi le corone così: 48/32. La cassetta così: 11-29.": "Type the rings like this: 48/32. The cassette like this: 11-29.", "a ogni pedalata col rapporto più agile,": "for each turn of the pedals in the easiest gear,", "Tutti i pignoni": "All the cogs", "Salva la bici": "Save the bike", "Bici salvata": "Bike saved",
  "I tuoi giri": "Your rides", "salita fatta": "climb done", "salite fatte": "climbs done", "volte in cima": "times at the top", "la più alta": "the highest", "Quali file vanno bene": "Which files work", "Dicci corone e cassetta: ti diciamo come vai su ogni salita.": "Tell us your chainrings and cassette: we tell you how you ride every climb.", "Questo è un esempio: 50/34 con cassetta 11-30.": "This is an example: 50/34 with an 11-30 cassette.", "corona": "ring", "Metri a ogni pedalata, corona per corona": "Metres for each turn of the pedals, ring by ring", "Dove ti porta": "Where it takes you", "Pedalate al minuto nel chilometro più duro, col": "Cadence on the hardest kilometre, in", "giri bene": "you spin well", "dura, ci stai": "hard, you can", "molto dura": "very hard", "Il tuo livello in": "Your level in", "Il livello sale con le salite che aggiungi, regione per regione.": "Your level grows with the climbs you add, region by region.", "Nel mondo:": "In the world:", "1 volta": "once",
  "Svuota il giro": "Clear the ride", "Svuotare il giro?": "Clear the ride?", "Tieni il giro": "Keep the ride",
  "Se vuoi rifarlo un altro giorno, salvalo prima.": "To ride it another day, save it first.",
  "Sfida della settimana": "Challenge of the week",
  "Il club LocaRide su Strava": "The LocaRide club on Strava",
  "Ogni lunedì una sfida su tre livelli: conta arrivare in cima, non il tempo.": "A new three-level challenge every Monday: reaching the top counts, not the time.",
  "Entra nel club su Strava": "Join the club on Strava",
  "Giri con questa salita": "Rides with this climb",
  "fuori stagione": "out of season",
  "Si aprono nel Giro, con road book, acqua e meteo.": "They open in Ride, with road book, water and weather.",
  "Non sei in zona? Scegli una salita dello stesso livello vicino a te, qui in Oggi.": "Not in the area? Pick a climb of the same level near you, here in Today.",
  "Fatto un giro? Postalo nel": "Done a ride? Post it in the",
  "club LocaRide su Strava": "LocaRide club on Strava",
  ": ogni lunedì c'è una sfida nuova.": ": a new challenge every Monday."
};

/* dynamic labels: [pattern, replacement] - checked in order, on the whole (trimmed) text */
export const RULES = [
  [/^(\d+) secondi fa$/, "$1 seconds ago"], [/^(\d+) minuti fa$/, "$1 minutes ago"], [/^(\d+) ore fa$/, "$1 hours ago"], [/^(\d+) or[ae]$/, (m, n) => n + (n === "1" ? " hour" : " hours")],
  [/^Mostra tutti i (\d+) giri$/, "Show all $1 rides"],
  [/^(?:(.+): )?tre salite, tre livelli\. Scegli la tua e arriva in cima entro (\S+) (\d\d\/\d\d): conta salire, non il tempo\. Posta l'uscita nel club con una foto dalla cima\.$/, "$1: three climbs, three levels. Pick yours and reach the top by $3: getting up there counts, not the time. Post the ride in the club with a photo from the top."],
  [/^Nel chilometro più duro, al (\S+)%, col (\S+) fai (\d+) pedalate al minuto\.$/, (m, g, r, n) => `On the hardest kilometre, at ${g.replace(",", ".")}%, your ${r} turns at ${n} rpm.`],
  [/^Il tratto sotto le (\d+) è lungo (\S+) km: se ci arrivi fresco e spingi di più, sali a circa (\d+)\.$/, (m, a, k, n) => `The stretch below ${a} rpm is ${k.replace(",", ".")} km long: get there fresh, push harder and you reach about ${n}.`],
  [/^Sotto le (\d+) ci resti per (\S+) km: parti piano e tieni da parte le gambe\.$/, (m, a, k) => `You stay below ${a} rpm for ${k.replace(",", ".")} km: start easy and save your legs.`],
  [/^Con (\S+) W\/kg ci si riesce, risparmiandosi prima del km (\S+)\.$/, (m, w, k) => `At ${w.replace(",", ".")} W/kg it can be done, if you save yourself before km ${k.replace(",", ".")}.`],
  [/^Con (\S+) W\/kg ci si riesce, ma il pezzo duro arriva subito\.$/, (m, w) => `At ${w.replace(",", ".")} W/kg it can be done, but the hard part comes right away.`],
  [/^(\d+) volte$/, "$1 times"], [/^Tutte e (\d+)$/, "All $1"],
  [/^cassetta (\S+)$/, "cassette $1"],
  [/^Togli tutte le (\d+) tappe\.$/, "This removes all $1 stops."],
  [/^Togli tutte le (\d+) tappe: ([\d,]+) km, \+(\d+) m\.$/, "This removes all $1 stops: $2 km, +$3 m."],
  [/^Tappa (\d+) spostata sulla strada più vicina \((\d+) m\): il punto era in una zona pedonale o privata\.$/, "Stop $1 moved to the nearest road ($2 m): the point was in a pedestrian or private area."],
  [/^Tappe (.+) e (\d+) spostate sulla strada più vicina \((\d+) m\): i punti erano in una zona pedonale o privata\.$/, "Stops $1 and $2 moved to the nearest road ($3 m): the points were in a pedestrian or private area."],
  [/^Preparo il road book di (\d+) giorni…$/, "Preparing the road book for $1 days…"],
  [/^Pronto: (\d+) giorni, una pagina di riepilogo e per ogni giorno mappa, salite, profilo e orari\. Da stampare o salvare in PDF\.$/, "Ready: $1 days, a summary page and for every day the map, climbs, profile and times. Print it or save it as PDF."],
  [/^(\d+) kg sulle spalle · circa (.+) ore di cammino al giorno, soste escluse\.$/, "$1 kg on your back · about $2 hours walking a day, stops excluded."],
  [/^Si fa in un giorno: circa (.+) di cammino con questo assetto\.$/, "One day is enough: about $1 on foot with this set-up."],
  [/^Giorno (\d+)$/, "Day $1"],
  [/^GPX del giorno (\d+)$/, "Day $1 GPX"],
  [/^Si fa in un giorno: circa (.+) in sella con questo assetto\.$/, "One day is enough: about $1 riding with this set-up."],
  [/^(\d+) kg di bici e bagagli · circa (.+) ore in sella al giorno, soste escluse\.$/, "$1 kg of bike and luggage · about $2 hours riding a day, stops excluded."],
  [/^([\d.,]+) salite qui$/, "$1 climbs here"],
  [/^Difficoltà (\d+)\/10$/, "Difficulty $1/10"],
  [/^(-?[\d.,]+)% al km ([\d.,]+)$/, "$1% at km $2"],
  [/^Mostra tutti \((\d+)\)$/, "Show all ($1)"],
  [/^a (\d+) km$/, "$1 km away"],
  [/^difficoltà (\d+) su 10$/, "difficulty $1 out of 10"],
  [/^In cima il tempo è buono dalle (\d+) in poi\.$/, "Good weather at the top from $1:00 on."],
  [/^In cima il tempo è buono fino alle (\d+)\.$/, "Good weather at the top until $1:00."],
  [/^In cima il tempo è buono dalle (\d+) alle (\d+)\.$/, "Good weather at the top from $1:00 to $2:00."],
  [/^vento (-?\d+) km\/h$/, "wind $1 km/h"],
  [/^pioggia (\d+|–)%$/, "rain $1%"],
  [/^difficoltà (\d+|–)\/10$/, "difficulty $1/10"],
  [/^(Entro 60 km da te|Intorno al centro della mappa|Posizione non disponibile: intorno al centro della mappa), ordinate in base al meteo sul GPM\.$/, (m, w) => (w === "Entro 60 km da te" ? "Within 60 km of you" : w === "Intorno al centro della mappa" ? "Around the map centre" : "Location not available: around the map centre") + ", sorted by weather at the top."],
  [/^Meteo sulla Cima Coppi del (\d{4})$/, "Weather on the $1 Cima Coppi"], [/^Meteo sulla Cima Coppi del (\d{4}), 7 giorni$/, "Weather on the $1 Cima Coppi, 7 days"],
  [/^cat\. (.+)$/, "cat. $1"],
  [/^Da (.+)$/, "From $1"],
  [/^Versante (\d+)$/, "Side $1"],
  [/^Tappa (\d+)$/, "Stop $1"],
  [/^(\d+) tapp[ae]$/, (m, n) => n + (n === "1" ? " stop" : " stops")],
  [/^Nel giro · (\d+) tapp[ae]$/, (m, n) => `Added to the ride · ${n} ${n === "1" ? "stop" : "stops"}`],
  [/^Ideale (\d+)–(\d+)$/, "Ideal $1–$2"],
  [/^Finestra breve (\d+)–(\d+)$/, "Short window $1–$2"],
  [/^Temporali dalle (\d+)$/, "Storms from $1:00"],
  [/^Parti entro le (\d+):00$/, "Leave by $1:00"],
  [/^Dalle (\d+) sale il rischio temporali\.$/, "Storm risk rises from $1:00."],
  [/^km (\S+)$/, "km $1"],
  [/^(\S+) m dalla strada$/, "$1 m from the road"],
  [/^Passo a (\d+) m$/, "Pass at $1 m"], [/^Colle a (\d+) m$/, "Col at $1 m"], [/^Salita a (\d+) m$/, "Climb at $1 m"],
  [/^punto acqua entro 100 m$/, "water point within 100 m"],
  [/^punti acqua entro 100 m$/, "water points within 100 m"],
  [/^bar o ristoro lungo la salita$/, "bar or food stop along the climb"],
  [/^bar o ristoro lungo la salita \(più (\d+) in partenza\)$/, "bar or food stop along the climb (plus $1 at the start)"],
  [/^bar o ristori lungo la salita$/, "bars or food along the climb"],
  [/^bar o ristori lungo la salita \(più (\d+) in partenza\)$/, "bars or food along the climb (plus $1 at the start)"],
  [/^\(più (\d+) in partenza\)$/, "(plus $1 at the start)"],
  [/^Tempo stimato a (\S+) W\/kg(.*)$/, (m, w, rest) => `Estimated time at ${w} W/kg${rest.replace("(impostalo nel profilo)", "(set it in your profile)").replace("soste escluse.", "stops excluded.")}`],
  [/^(\d+) (voti|voto)$/, (m, n) => n + (n === "1" ? " vote" : " votes")],
  [/^Non sei su questa salita: sei a (.+) km dalla strada\.$/, "You're not on this climb: you're $1 km from the road."],
  [/^Voto non salvato: (.*)$/, "Vote not saved: $1"],
  [/^Non inviata: (.*)$/, "Not sent: $1"],
  [/^tratto più lungo senza:$/, "longest stretch without:"],
  [/^Ancora ([\d.]+) salit[ae] accettat[ae] per diventare (.+)$/, (m, n, l) => `${n} more accepted climb${n === "1" ? "" : "s"} to become ${l}`],
  [/^Da rivedere \((\d+)\)$/, "To review ($1)"],
  [/^Tracciato troppo corto: servono almeno (.+) km e (.+) m di dislivello\.$/, "Track too short: at least $1 km and $2 m of gain."],
  [/^(\d+) (giri salvati|giro salvato)$/, (m, n) => n + (n === "1" ? " saved ride" : " saved rides")],
  [/^(.+) · lo ritrovi nel Diario\.$/, "$1 · you'll find it in the Diary."],
  [/^Non salvato: (.*)$/, "Not saved: $1"],
  [/^([12]) · (Scarica il GPX)$/, (m, n) => n + " · Download the GPX"],
  [/^2 · Apri (.+)$/, (m, x) => "2 · Open " + x.replace(/^la dashboard$/, "the dashboard")],
  [/^(.+): il file va direttamente all'app che scegli\.$/, "$1: the file goes straight to the app you pick."],
  [/^(.+): nessun sito può inviare il file da solo a questo servizio: servono questi due passaggi\.$/, "$1: no website can send the file to this service by itself: these two steps are needed."],
  [/^Pendenze non credibili per una strada asfaltata \((.+)\): probabile errore .*$/, (m, x) => `Gradients not credible for a paved road (${x.replace("media", "avg").replace(" su ", " over ")}): most likely a terrain-model error (tunnel, bridge) or a stretch that is not a paved road. That is why it is not among the hardest climbs.`],
  [/^In cima (-?\d+)° · in discesa percepiti (-?\d+)°$/, "At the top $1° · descent feels like $2°"],
  [/^Ancora ([\d.]+) salit[ae] accettat[ae] in (.+) per diventare (.+)$/, (m, n, x, l) => `${n} more accepted climb${n === "1" ? "" : "s"} in ${x} to become ${l}`],
  [/^(.+): la salita in 3D con i numeri, pronta per Instagram, WhatsApp o Strava\.$/, "$1: the climb in 3D with its numbers, ready for Instagram, WhatsApp or Strava."],
  // sun and shade (app.mjs fillShade): the month is already in the page language (monthsFor)
  [/^di ombra a (\S+)$/, "shade in $1"],
  [/^bosco (\d+)%$/, "forest $1%"],
  [/^rilievi (\d+)%$/, "terrain $1%"],
  [/^sole diretto (.+) h$/, "direct sun $1 h"],
  // navigator (lib/nav.mjs maneuvers)
  [/^Alla rotonda prendi la (\d+)ª uscita$/, (m, n) => `At the roundabout take the ${n}${n === "1" ? "st" : n === "2" ? "nd" : n === "3" ? "rd" : "th"} exit`]
];

/* month abbreviations by page language (Sole e ombra) */
export const MONTHS_BY_LANG = {
  it: ["Gen", "Feb", "Mar", "Apr", "Mag", "Giu", "Lug", "Ago", "Set", "Ott", "Nov", "Dic"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  es: ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"]
};
export function monthsFor(lang) { return MONTHS_BY_LANG[lang] || MONTHS_BY_LANG.it; }

const TABLES = { en: [DICT, RULES], es: [DICT_ES, RULES_ES] };
function one(s, lang) {
  const [dict, rules] = TABLES[lang] || TABLES.en;
  if (Object.prototype.hasOwnProperty.call(dict, s)) return dict[s];
  for (const [re, rep] of rules) if (re.test(s)) return s.replace(re, rep);
  return null;
}
/* pure: Italian label -> English (or Spanish with lang "es"), or the input unchanged. Keeps surrounding
   spaces; a " · "-joined label is translated piece by piece when the whole is not known. */
export function translate(s, lang = "en") {
  if (typeof s !== "string") return s;
  // "· 17 m dalla strada", "punti acqua entro 100 m ·": the separator belongs to the layout, not the label
  const m = /^(\s*(?:·\s+)?)([\s\S]*?)((?:\s+·)?\s*)$/.exec(s), core = m[2];
  if (!core) return s;
  let t = one(core, lang);
  if (t == null && core.includes(" · ")) {
    const parts = core.split(" · "), out = parts.map((p) => one(p, lang) ?? p);
    if (out.some((p, i) => p !== parts[i])) t = out.join(" · ");
  }
  return t == null ? s : m[1] + t + m[3];
}

/* ---------------------------------------------------------------- DOM side */
export function getLang() {
  try { const v = localStorage.getItem(LANG_KEY); if (LANGS.includes(v)) return v; } catch { /* private mode */ }
  const nav = navigator.language || "it";
  return /^it\b/i.test(nav) ? "it" : /^es\b/i.test(nav) ? "es" : "en";
}
export function setLang(l) { try { localStorage.setItem(LANG_KEY, l); } catch { /* private mode */ } }

const SKIP = new Set(["SCRIPT", "STYLE", "TEXTAREA", "INPUT", "SELECT"]);
function skipEl(el) { return !el || SKIP.has(el.tagName) || el.closest("[data-noi18n], .nm, h1, .maplibregl-canvas-container"); }
let CUR = "en";
export function translateTree(root, lang = CUR) {
  if (!root) return;
  if (root.nodeType === 3) { if (!skipEl(root.parentElement)) { const t = translate(root.nodeValue, lang); if (t !== root.nodeValue) root.nodeValue = t; } return; }
  if (root.nodeType !== 1 || skipEl(root)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (skipEl(n.parentElement)) continue;
    const t = translate(n.nodeValue, lang); if (t !== n.nodeValue) n.nodeValue = t;
  }
  for (const el of [root, ...root.querySelectorAll("[placeholder],[aria-label],[title]")]) {
    for (const a of ["placeholder", "aria-label", "title"]) {
      const v = el.getAttribute && el.getAttribute(a);
      if (v) { const t = translate(v, lang); if (t !== v) el.setAttribute(a, t); }
    }
  }
}
let obs = null;
export function startI18n(lang) {
  document.documentElement.lang = lang;
  if (lang === "it") return;
  CUR = lang;
  translateTree(document.body);
  obs = new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) translateTree(n); });
  obs.observe(document.body, { childList: true, subtree: true });
}
