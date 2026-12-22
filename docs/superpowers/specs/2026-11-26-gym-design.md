# Gym — piano di design

Data: 26/11/2026 · Stato: rivisto, in attesa di approvazione

## 1. Intento

Pierluca si allena con una scheda su carta (PDF della palestra) e oggi segna i carichi a mano nelle colonne delle settimane. Vuole un'app sull'iPhone che:

- segua la scheda attiva, giorno per giorno;
- gli faccia segnare kg e ripetizioni di ogni serie **in pochi tocchi, con una mano, sudato, tra una serie e l'altra**;
- gli mostri accanto a ogni serie cosa ha fatto l'ultima volta e gli riproponga lo stesso peso (ad aumentare decide l'utente);
- mostri i progressi (grafico settimanale, record, storico);
- **non perda mai lo storico**;
- abbia un aspetto che faccia dire "wow" a chi la vede in palestra.

Ogni ~2 mesi la scheda cambia: Pierluca manda il PDF a Claude in chat, Claude lo traduce in `scheda.json` e lo pubblica; l'app propone "Nuova scheda disponibile".

## 2. Obiettivi, non-obiettivi, anti-obiettivi

**Obiettivi**
- PWA installabile sulla Home di iPhone, a schermo intero, funzionante offline.
- Inserimento serie velocissimo: kg precompilati, +/− del salto di peso, tastierino numerico al tocco sul valore, ✓ grande per il pollice.
- Storico per esercizio che sopravvive ai cambi di scheda.
- Backup/ripristino JSON completo.
- Aggiornamento scheda senza toccare file sul telefono.

**Non-obiettivi**
- Nessun timer di recupero (deciso dall'utente). I recuperi del PDF vengono ignorati.
- Nessun account, nessuna sincronizzazione cloud, nessun backend.
- Nessuna funzione social, nessun catalogo esercizi con video/istruzioni.
- Nessuna app per Android/desktop curata (deve solo non rompersi).

**Anti-obiettivi** (fallimento anche se "funziona")
- Inserire una serie richiede più di 2–3 tocchi nel caso normale.
- Perdita di dati per un'azione accidentale (import, cancellazione, chiusura app a metà allenamento).
- Aspetto da template: font di sistema/Inter, viola, card arrotondate tutte uguali.

## 3. Vincoli (iPhone / Safari)

- **Vibrazione non disponibile** sulle web app iOS → nessuna opzione vibrazione. Feedback solo visivo.
- **Schermo sempre acceso**: Screen Wake Lock API, funziona su iOS recenti (Home-screen app da iOS 18.4); se non supportata, l'opzione si nasconde.
- **I dati vivono nell'app installata** (origine + icona Home). Cancellare l'icona o cambiare indirizzo del sito = dati persi → backup ben visibile, avviso se il backup ha più di 14 giorni, `navigator.storage.persist()` al primo avvio.
- Export: `navigator.share({ files })` (foglio di condivisione → "Salva su File"/iCloud); fallback download `<a download>`.
- Import: `<input type="file" accept="application/json,.json">`.
- Safe area: `viewport-fit=cover`, padding con `env(safe-area-inset-*)`; meta `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style=black-translucent`, `apple-touch-icon` 180×180.
- Numeri all'italiana: virgola decimale in visualizzazione e in input (accettare sia `,` sia `.`).
- Font: niente richieste a Google Fonts a runtime; Archivo variabile **self-hosted** (woff2, sottoinsieme latino, licenza OFL).

## 4. Approcci considerati

| | Approccio | Pro | Contro |
|---|---|---|---|
| **A (scelto)** | HTML/CSS/JS puri, moduli ES, nessuna build. IndexedDB, service worker e grafici SVG scritti a mano. | Nessuna dipendenza che invecchia; i file scritti = file pubblicati; aggiornare la scheda = modificare `scheda.json` e pubblicare; app leggerissima. | Più codice scritto a mano per stato e UI. |
| B | Framework (Svelte/Preact) + Vite + plugin PWA + Dexie | Codice più strutturato se cresce molto | Passaggio di build, dipendenze da aggiornare, sproporzionato per 5 schermate |
| C | File HTML unico | Comodo per demo | Ingestibile con dati, archivio, ripresa, aggiornamenti |

Scelta: **A**, decisa da Claude (l'utente ha delegato le scelte tecniche). Pubblicazione su **GitHub Pages**.

## 5. Decisioni prese con l'utente

1. **Precompilazione con il peso dell'ultima volta**: si ripropone sempre lo stesso carico registrato nell'ultimo allenamento, serie per serie; se vuole salire lo aumenta l'utente *(cambiato il 2026-12-12: prima proponeva +salto)*.
2. **Una scheda attiva + archivio**. Creare/attivare una nuova scheda archivia la precedente (consultabile e riattivabile).
3. **Lo storico appartiene all'esercizio, non alla scheda**: l'identità è il nome normalizzato. Scrivendo un nome l'app suggerisce gli esercizi già fatti per evitare doppioni.
4. **Allenamento**: un esercizio per schermata in ordine, barra in alto per saltare a qualsiasi esercizio, aggiunta di un esercizio "solo per oggi", aggiunta/rimozione serie "solo per oggi", ripresa automatica se l'app viene chiusa a metà.
5. **Esercizi "dxsx" (monolaterali)**: un solo valore per serie (il lato peggiore); l'esercizio mostra la nota "per lato".
6. **Nessun timer**.
7. **Aggiornamento scheda via PDF → Claude → `scheda.json` pubblicato**. Piano B: file `.json` importato da Impostazioni → "Importa scheda" (non tocca lo storico).
8. **Direzione visiva approvata**: proposta in `design/` (pedana da gara).

## 6. Direzione visiva

Riferimento vivo: `design/app.css`, `design/plates.js`, schermate in `design/`.

**Concetto**: la pedana da gara dentro il telefono. Pavimento in gomma a scaglie, testo color magnesite, il colore compare **solo dove significa un peso** (codice dischi IWF). Il carico si vede sempre come attrezzo caricato. Le luci dei giudici celebrano ogni serie.

**Palette (token CSS)**
| Token | Hex | Uso |
|---|---|---|
| `--gomma` | #1D1F23 | sfondo, con texture a scaglie |
| `--gomma-2` | #262930 | superfici rialzate |
| `--acciaio` | #3A3F48 | bordi, divisori |
| `--ferro` | #8C929C | testo secondario |
| `--magnesite` | #F1F2EE | testo, azione primaria |
| `--d25` | #D9262E | disco 25 / 2,5; peggioramento |
| `--d20` | #1F58CC | disco 20 |
| `--d15` | #F3BF1B | disco 15; tab attiva; avvisi; cronometro |
| `--d10` | #1E9B53 | disco 10; miglioramento |
| `--d5`  | #F1F2EE | disco 5 |
| `--d125`| #B9BEC6 | disco 1,25, metallo |

**Tipografia**: un'unica famiglia, **Archivo** variabile (assi `wdth` 62–125, `wght` 100–900).
- Numeri e titoli: espanso 125%, peso 900, interlinea stretta (kg in allenamento ~64 px, record ~96 px).
- Testo: 100%, 500. Etichette: condensato 70–80%, 600, in minuscolo/frase (mai MAIUSCOLO spaziato).
- `font-variant-numeric: tabular-nums` ovunque.

**Visualizzatore del carico** (l'elemento memorabile), per attrezzo:
| Attrezzo | Visualizzazione |
|---|---|
| Bilanciere (20 kg, impostabile) | bilanciere con dischi colorati per lato + "Per lato 25 + 5 + 1,25" |
| Bilanciere EZ (10 kg, impostabile) | come sopra, asta sagomata |
| Manubri | coppia di manubri, kg **per manubrio** |
| Macchina / Cavo | pacco pesi verticale con il perno inserito alla piastra del kg scelto |
| Corpo libero | nessun attrezzo; ripetizioni in primo piano; kg = zavorra opzionale |

**Animazioni** (poche, guadagnate)
- **Luci dei giudici** su "Serie fatta": tre luci bianche a tutto schermo, comparsa sfalsata (0 / 90 / 180 ms), 1,3 s, poi la serie diventa "fatta" e si passa alla successiva. Toccando, si chiude subito.
- Al +/−: il valore fa un piccolo "bump", i dischi/piastre si ridisegnano.
- Grafico progressi: linea che si disegna all'apertura.
- `prefers-reduced-motion` → niente animazioni.

**Componenti**: pulsante primario magnesite (min 56–68 px), pulsante tondo +/− 64 px, stepper, controllo segmentato, riquadri serie (4 colonne), tab bar a 4 voci (Allena · Scheda · Progressi · Impostazioni) con icone disegnate a mano, interruttore, banner "Nuova scheda", foglio di conferma dal basso.

## 7. Schermate e flussi

**Allena (home)**
- Senza allenamento in corso: giorno proposto = quello successivo all'ultimo fatto nella rotazione (A→B→C→A) *(scelta di Claude)*; grande pulsante "Allena il giorno B"; gli altri giorni selezionabili. Mostra "Settimana 3 di 7" se la scheda ha una durata.
- Con allenamento in corso: si riapre direttamente l'allenamento.
- Banner "Nuova scheda disponibile: Nome" → Attiva / Più tardi.

**Allenamento**
- Promemoria iniziale "Mobilità" e finale "Defaticamento cardio" (righe spuntabili, nessun dato).
- Barra esercizi in alto (segmenti), cronometro della sessione, "Fine".
- Per l'esercizio corrente: nome, target ("3 × 8", "3 × max 10", "per lato"), record; pannello della serie corrente con kg (− valore +), visualizzatore, delta vs ultima volta, ripetizioni (− valore +), "Serie fatta"; sotto, i riquadri delle serie (fatta con luci / corrente / prevista).
- Tocco sul valore kg → input con `inputmode="decimal"` (tastierino), selezione completa del testo.
- Tocco su un riquadro serie già fatta → la si modifica.
- Ultima serie dell'esercizio fatta → passa automaticamente al prossimo esercizio non completato.
- "+ serie", "− serie", "+ esercizio per oggi" nel menu ⋯ dell'esercizio.
- "Fine": se restano serie non fatte, foglio di conferma; si salvano solo le serie fatte. Poi **riepilogo**: durata, serie fatte, record battuti, esercizi migliorati.

**Scheda**
- Scheda attiva: nome, giorni (lettera gigante in contorno + nome), esercizi con serie×rip. Giorni ed esercizi riordinabili (trascinamento dalla maniglia; in alternativa "Sposta su/giù" nel menu ⋯), duplicabili, eliminabili, rinominabili.
- "Archivio schede": elenco, apertura in sola lettura, "Riattiva".
- "Nuova scheda" vuota.

**Modifica esercizio**: nome (con suggerimenti dallo storico), attrezzo, serie, ripetizioni + tipo (fisse / max), per lato sì/no, salto di peso (1 · 1,25 · 2 · 2,5 · 5), note; Duplica, Elimina, Salva.

**Progressi**
- Elenco esercizi con storico (ultimo carico, freccia di tendenza), ricerca.
- Dettaglio: record personale (visualizzatore + luci), massimale stimato, variazione nelle ultime 4 settimane, grafico settimanale con selettore Carico massimo / Volume / Massimale stimato (per corpo libero: Ripetizioni massime / Volume), storico sessioni con tutte le serie. Eliminazione di un allenamento dallo storico con conferma *(scelta di Claude)*.

**Impostazioni**: blocco backup (giorni dall'ultimo backup, conteggi, Esporta, Importa backup), Importa scheda, peso bilanciere, peso EZ, salto di peso predefinito, schermo sempre acceso, Cancella tutti i dati (doppia conferma), versione.

## 8. Dati

IndexedDB `gym`, versione 1. Wrapper minimale a promesse scritto a mano.

**Store `schede`** (chiave composta `[id, versione]`)
```json
{
  "id": "scheda-7-1",
  "nome": "Scheda 7.1",
  "versione": 1,
  "settimane": 7,
  "stato": "attiva | archiviata",
  "attivataIl": "2026-11-26",
  "promemoria": { "inizio": "Mobilità", "fine": "Defaticamento cardio" },
  "giorni": [
    {
      "id": "w1", "lettera": "A", "nome": "Gambe e tricipiti",
      "esercizi": [
        { "id": "e1", "nome": "Leg press", "attrezzo": "macchina",
          "serie": 3, "ripetizioni": 8, "tipoRip": "fisse",
          "perLato": true, "salto": 5, "note": "" }
      ]
    }
  ]
}
```
`attrezzo` ∈ `bilanciere | ez | manubri | macchina | cavo | corpo`. `tipoRip` ∈ `fisse | max`.

*Versioni (scelta di Claude)*: ogni coppia `id`+`versione` è una scheda distinta. Una nuova versione pubblicata è una scheda nuova: attivandola, la versione precedente va in archivio con le eventuali modifiche fatte sul telefono. Ogni PDF nuovo riceve comunque un `id` nuovo; `versione` serve solo per correzioni della stessa scheda.

**Store `allenamenti`** (chiave `id`, indici `inizio`, `stato`)
```json
{
  "id": "2026-11-26T18:02:11Z",
  "stato": "in_corso | finito",
  "inizio": "…", "fine": "…",
  "schedaId": "scheda-7-1", "giornoId": "w1", "giornoNome": "A · Gambe e tricipiti",
  "esercizioCorrente": 2,
  "esercizi": [
    { "chiave": "leg press", "nome": "Leg press", "attrezzo": "macchina",
      "target": { "serie": 3, "ripetizioni": 8, "tipoRip": "fisse" },
      "perLato": true, "soloOggi": false,
      "serie": [ { "kg": 120, "rip": 8, "fatta": true, "ora": "…" } ] }
  ]
}
```
Gli allenamenti copiano nome/attrezzo/target: lo storico non dipende dalle modifiche alla scheda. Ogni modifica durante l'allenamento si salva subito (ripresa garantita).

**Store `impostazioni`** (chiave unica `"app"`): pesoBilanciere 20, pesoEZ 10, saltoPredefinito 2,5, schermoAcceso false, ultimoBackup, schedeIgnorate [id+versione].

**Chiave esercizio**: nome in minuscolo, senza accenti e spazi doppi, `trim`. Rinominare un esercizio nella scheda chiede se applicare il nuovo nome anche allo storico.

**Regole di calcolo**
- *Ultima volta*: l'allenamento `finito` più recente che contiene la stessa chiave.
- *Per la prossima volta*: in allenamento ogni esercizio ha due spunte che si escludono (`prossima`: "meglio" = Puoi fare di meglio, "resta" = Tieniti su questo peso) e una nota libera (`appunto`). Al successivo allenamento con lo stesso esercizio compaiono in alto; valgono solo quelle dell'ultima sessione e non cambiano i kg proposti.
- *Proposta*: kg di ogni serie = kg della **stessa serie** dell'ultima volta (o dell'ultima serie disponibile), senza aumenti automatici. Ripetizioni proposte = target. Nessuno storico → kg vuoto e focus sul tastierino alla prima serie. Corpo libero: si propone il target di ripetizioni; kg 0.
- *Record*: kg più alto con almeno 1 ripetizione; a parità, più ripetizioni. Corpo libero: più ripetizioni (con zavorra più alta a parità).
- *Massimale stimato*: Epley `kg × (1 + rip/30)`, migliore serie.
- *Grafico settimanale*: settimane ISO; Carico massimo = kg max della settimana; Volume = Σ kg×rip; Massimale = max Epley.
- *Dischi*: (totale − peso asta)/2 per lato, greedy su 25/20/15/10/5/2,5/1,25; resto non caricabile → mostrato come "+0,5 non caricabile".
- *Pacco pesi*: piastre da 5 kg visualizzate (indicative), perno sulla piastra ≥ kg.

**Backup** (`gym-backup-AAAA-MM-GG.json`)
```json
{ "app": "gym", "formato": 1, "esportatoIl": "…",
  "impostazioni": {…}, "schede": […], "allenamenti": […] }
```
Import: validazione formato → anteprima (n. schede, allenamenti, intervallo date) → "Sostituisci tutto" con conferma. Prima di sostituire si fa una copia automatica dei dati correnti in memoria del browser (`localStorage` non basta per le dimensioni: si tiene come ultimo backup in uno store `ripristino`) per poter annullare.

**`scheda.json` pubblicato** (formato = oggetto scheda sopra, senza `stato`/`attivataIl`). L'app lo legge all'avvio (rete prima, cache poi); se `id`+`versione` non coincidono con la scheda attiva né con quelle ignorate → banner. "Attiva" archivia la precedente.

## 9. Offline e installazione

- `manifest.webmanifest`: nome "Gym" (nome sotto l'icona, scelto dall'utente), `display: standalone`, `background_color` e `theme_color` #1D1F23, `lang: it`, icone 192, 512, 512 maskable.
- Icona (richiesta dall'utente, da disegnare): disco bumper visto di fronte su fondo gomma, nello stile della proposta, leggibile a 60 px; varianti 180 (apple-touch-icon), 192, 512, 512 maskable. Si mostra all'utente prima di chiudere.
- `sw.js`: precache della shell (HTML, CSS, JS, font, icone) con cache versionata; `scheda.json` rete-prima con fallback cache; pulizia vecchie cache all'attivazione. Aggiornamento app: nuovo service worker attivato al riavvio successivo.

## 10. Struttura file (proposta)

```
/index.html            shell + tab bar
/css/app.css           token, texture, componenti
/js/app.js             router a schermate (hash), avvio
/js/db.js              IndexedDB
/js/logica.js          proposte, record, aggregazioni, dischi (puro, testato)
/js/backup.js          export/import
/js/schermate/*.js     allena, allenamento, scheda, esercizio, progressi, impostazioni
/js/viz/*.js           bilanciere, manubri, pacco pesi, grafico
/fonts/archivo.woff2
/icons/…
/scheda.json           scheda attiva pubblicata
/manifest.webmanifest
/sw.js
/test/*.test.js        node:test sulla logica pura
```

## 11. Prima scheda: 7.1 (dal PDF)

Fonte: `C:\Users\Pierluca\Desktop\scheda 7.1 grasso pierluca - Foglio1.pdf`. Tre giorni, 3 serie per esercizio, promemoria Mobilità / Defaticamento cardio, 7 settimane. Nomi giorno: A · Gambe e tricipiti (w1), B · Petto, bicipiti e spalle (w2), C · Dorso, spalle e addome (w3) *(scelta di Claude)*. Attrezzi e salti dedotti da Claude dal nome (es. "chest press" → macchina, salto 5; "alzate laterali manubri" → manubri, salto 1; "push up presa stretta" → corpo, 3×max 10; "trazioni" → corpo, 3×max 6). "mono"/"dxsx" → perLato. Gli esercizi "mono" restano distinti dalla versione a due arti (es. "Leg press mono" ≠ "Leg press"): carichi non confrontabili *(scelta di Claude)*. Correzioni di battitura ("maubri" → "manubri"). L'asterisco su "leg press mono" va ignorato (deciso dall'utente).

**Storico iniziale**: si parte da zero, senza importare i carichi scritti a mano (deciso dall'utente). La scheda 7.1 serve come prima scheda e come dato di prova; l'utente prevede di mandare il PDF di una scheda nuova a breve.

## 12. Verifica (Fase 5)

- Test automatici della logica (proposte, record, settimane, dischi, validazione backup).
- Flusso completo nel browser a misura iPhone: crea/modifica scheda, allenamento 1, allenamento 2 con carichi diversi, controlla proposta e grafico, esporta e reimporta backup, nuova scheda da `scheda.json`.
- Offline: service worker attivo, ricarica senza rete.
- Installabilità: manifest, icone, meta Apple.

## 13. Pubblicazione

- Repository `https://github.com/plg2001/Gym-App`, GitHub Pages su `https://plg2001.github.io/Gym-App/` (il percorso distingue maiuscole e minuscole). **L'indirizzo va fissato prima della prima installazione** e non cambiato più (i dati sono legati all'indirizzo).
- Pubblicazione da questo PC con git (credenziali salvate da Git Credential Manager al primo push). Aggiornare la scheda = Claude modifica `scheda.json`, commit, push. Se in futuro non fosse possibile, piano B "Importa scheda".

## 14. Lasciato al costruttore

- Dettagli grafici di manubri, asta EZ e pacco pesi, nello stile di `design/plates.js`.
- Gestione del trascinamento (pointer events) e soglie.
- Testi di errori e stati vuoti, nella voce dell'app (frasi brevi, attive, senza scuse).
- Disposizione precisa della schermata Allena e del riepilogo di fine allenamento, coerente con `design/`.
