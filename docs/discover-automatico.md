# Salite dalla rete stradale: pubblicazione automatica

Dal 29/10/2026 la ricerca delle salite senza nodo "passo" (`osm-discover.yml`) pubblica da sola
quello che trova. Nessun passaggio a mano.

## Il giro
1. `build_osm_passes.mjs --discover <regione>` trova le cime della rete stradale →
   `data/discover_<regione>.json` (tutte, l'app non lo carica).
2. `promote_discover.mjs --region <regione>` applica la regola di
   `data/discover_<regione>_review.json` → `data/osm_passes_disc_<regione>.json`.
   Se il file `_review` non esiste viene creato con la regola verificata in Emilia-Romagna:
   si pubblicano i gruppi **nuova** e **doppione**, restano fuori **piccola** e **sterrata**.
3. `build_regions_manifest.mjs` + `build_osm_index.mjs` rigenerano `osm_regions.json` e
   `osm_index.json` dal disco: la regione è online al commit successivo.

## Togliere (o forzare) una salita
- Apri `https://locaride.app/?discover=<regione>`, giudica, premi **Copia esito**.
- Gli id da togliere vanno in `"no"` del file `_review`, quelli da tenere comunque in `"ok"`.
- Il giro successivo li riapplica. Se una cima si sposta di poco e cambia id, la decisione la
  segue (entro 300 m): per questo il file salva anche la posizione (`noAt`, `okAt`).

## Dove guardare
- **Actions → OSM discover**: il riepilogo di ogni regione mostra pubblicate e scartate per gruppo.
- Il sito: le salite nuove compaiono sulla mappa dopo il commit del bot (cache del browser
  fino a ~10 minuti).

## Le zone del mondo (catalogo unico)
- `scripts/lib/zones.json` e' l'elenco unico delle zone: lo usano `osm-expand.yml` (passi OSM),
  `osm-rotate.yml` (il giro dei passi) e la ricerca salite. Ogni zona ha i suoi estratti
  Geofabrik, il ritaglio, il file di uscita e il tipo di terreno (`alps`, `hills`, `flat`, `border`).
- La ricerca salite gira sulle zone con `"discover": true`: soglie Alpi o colline secondo il terreno;
  zone piatte e fasce di confine (`confine-*`, doppioni delle zone vicine) sono saltate.
  Le zone grandi si cercano solo nella fascia di montagna (`discoverBbox`, fuori le grandi citta' per
  la memoria) o in parti (`discoverParts`: turkey-est, japan-kanto).
- Lancio a mano: Actions -> OSM discover -> Run workflow -> menu **zona** (`italia`, `mondo` = tutte le
  zone fuori dall'Italia, oppure una zona). Il campo di testo sotto accetta piu' id separati da
  virgola e vince sul menu (lo usa il giro automatico).
- Giro automatico: `osm-discover-rotate.yml` (01:17 e 19:17 UTC) lancia fino a 6 zone:
  prima quelle mai cercate, poi (solo Europa) quelle cercate piu' di 180 giorni fa (`scripts/discover_next.mjs`,
  stato = storia git; 30/12/2026). Se non c'e' niente da fare non lancia nulla. Una zona fallita negli ultimi 3 giorni va in fondo
  alla fila e una gia' in corso non si rilancia (21/11/2026: usa-kentucky e usa-maine fallivano a ogni
  giro e bloccavano tutto il resto).
- Nuova zona: aggiungila a `zones.json` e il suo id al menu di `osm-expand.yml` e di `osm-discover.yml`
  (`test/zones.test.mjs` controlla che coincidano).

## Colline basse (dal 31/12/2026)
Danimarca, Paesi Bassi con Lussemburgo e Belgio hanno `"low": "<data>"` nel catalogo: li' una cima basta che stia 50 m sopra
la strada attorno (altrove 120-150). La data fa ripartire da sola la ricerca di una zona gia' fatta con le soglie vecchie.
Danimarca e Paesi Bassi partono solo dalla rotazione: nel menu di `osm-discover.yml` non ci sono.
**La prima ricerca non pubblica salite nuove**: `publish` e' vuoto nei file `_review`. Dopo aver misurato
`data/discover_<zona>.json`, si pubblica con `"publish": ["nuova", "doppione", "piccola"]`.
Regno Unito, Germania e Francia pianeggiante si valutano solo dopo quella misura.

## Il giro di qualita' (dal 21/11/2026)
1. **Misura**: `discover-quality.yml` ogni lunedi' lancia `scripts/discover_quality.mjs`: salite note di
   `data/climbs_extra.json` senza salita pubblicata entro 1 km, versanti sospetti per regione
   (ripida, picco, piatta, salto, incoerente), regioni mai cercate.
   Dal 30/12/2026 anche le salite di Giro, Tour e Vuelta 2007-2026 non ancora nell'app, le piu' importanti prima
   (`scripts/ref/pro_climbs.json`): si aggiungono a mano, con il percorso vero.
   Dal 31/12/2026 anche lunghezza e pendenza contro i dati delle corse (`scripts/ref/official_climbs.json`, `scripts/lib/official.mjs`): solo un elenco da guardare, nessuna correzione automatica.
2. **Rapporto**: `docs/qualita-salite.md` (e `.json` per gli agenti).
3. **Correzione**: una PR sull'algoritmo partendo dalle regioni in cima alla tabella (Rick la unisce).
   Un cambio dell'algoritmo vuole il salto di `ALGO_VERSION` in `build_osm_passes.mjs`.
4. **Ricalcolo**: la rotazione ripassa tutto in ~2 settimane; il rapporto dopo dice se i segnali sono scesi.
