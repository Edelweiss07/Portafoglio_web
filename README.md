# Portafoglio – web app

Versione web (PWA) dell'app di contabilità Portafoglio: funziona su **iPhone**, **Android** e computer,
si installa sulla schermata Home come un'app e funziona anche senza internet.

Ha le stesse funzioni dell'app Android 1.5.1 (Home con target e Disponibilità, Proiezione mese per mese,
Voci periodiche e straordinarie, Salvadanai con obiettivi, frasi motivazionali, pulsanti ⓘ), più:

- **Compilazione guidata**: al primo avvio (e dopo "Cancella tutti i dati") l'app fa le domande passo
  passo per riempire Home, Voci e Salvadanai, con esempi e suggerimenti. Si può rifare da
  Impostazioni → Compilazione guidata: se ci sono già dati, le risposte sono **precompilate** con quelli
  (voci, salvadanai, frasi e valori inseriti mese per mese restano). Non ci sono più dati di esempio.
- **Backup automatico a ogni apertura**, sempre sulla stessa copia (vedi [Backup](#backup)); quello manuale resta
  con nome e posizione a scelta.
- **Esportazione in Excel** (.xlsx) con 5 fogli: Home, Proiezione, Voci, Salvadanai, Impostazioni.
- **Minimo e massimo della proiezione**: nella scheda Proiezione il mese con il Saldo contabile più basso
  e quello con il più alto di tutto il periodo sono segnati sul grafico (Min / Max), hanno un'etichetta
  nell'elenco dei mesi e una scheda dedicata con la frase motivazionale; toccandoli si apre quel mese.
- **Dettaglio delle voci del mese**: nella scheda di un mese della Proiezione, toccando "Voci straordinarie"
  o "Periodico" si apre una finestra con le singole voci straordinarie o periodiche del mese e il totale.
- **Home compatta**: all'apertura si vede solo la scheda Target e saldo (con i calcoli del saldo); le altre schede si aprono e chiudono toccandone il titolo.
- **Più carte di credito**: in Impostazioni → Carte di credito, ognuna con nome e plafond.
- **Scheda Obiettivi**: un unico posto per le frasi motivazionali della Home, dei salvadanai e del
  minimo e massimo della proiezione, con l'anteprima della frase che compare adesso.
- **Scelta di dove salvare** a ogni esportazione (backup ed Excel): su computer la finestra "Salva con nome",
  che parte da Download (Chrome ed Edge); su telefono il menu Condividi (Salva su File, Drive, e-mail…).
  Se il browser non permette nessuna delle due, il file va nella cartella Download.

I dati restano **solo sul dispositivo** (memoria del browser). Il formato di backup è lo stesso dell'app
Android: un backup esportato da una delle due si importa nell'altra (le frasi del minimo e del massimo
esistono solo nella web app: importando un backup che non le ha si parte da quelle predefinite). Crediti e Debiti
vanno nel backup come elenchi e, per l'app Android, anche come totali "Non accreditato" / "Non addebitato";
importando un backup che ha solo quei totali diventano una voce di Crediti / Debiti. Buoni pasto e welfare
non esistono più nella web app e vengono ignorati. I finanziamenti multipli sono
salvati come elenco; nel file ci sono anche residuo e rata totali, così l'app Android calcola lo stesso residuo.
Nell'app Android le Spese fisse comprendono le rate: nel file `spese` è la somma delle due cose (così il saldo torna
anche lì) e il valore della web app è in `speseSenzaRate`. Importando un backup Android o di una versione fino alla
1.5 le rate vengono tolte dalle Spese fisse e l'app chiede conferma.
Fino alla 1.6, e nell'app Android, la Disponibilità di un mese chiuso era sommata all'Extra dello stesso mese: nel file
`extra` segue ancora quella regola e il valore della web app è in `extraPrecedente`. I dati vecchi vengono convertiti da
soli: i mesi chiusi mostrano il saldo previsto prima del riporto, dal mese corrente in poi i saldi salvati restano uguali.

## Pubblicarla con GitHub Pages (account gratuito)

Con l'account gratuito GitHub Pages funziona solo con repository **pubblici**. Va bene: qui c'è solo il
codice dell'app con dati di esempio generici, mai i tuoi dati.
Usa un repository **nuovo e separato** da quello dell'app Android (che resta privato con la sua chiave).

1. Su GitHub crea un nuovo repository **pubblico**, per esempio `portafoglio`.
2. **Add file → Upload files** e trascina il **contenuto** di questa cartella
   (`index.html` deve stare nella radice del repository, non dentro una sottocartella). Poi **Commit changes**.
3. Vai in **Settings → Pages**. In "Build and deployment" scegli **Source: Deploy from a branch**,
   **Branch: main** e cartella **/ (root)**, poi **Save**.
4. Dopo uno o due minuti in cima alla pagina compare l'indirizzo, del tipo
   `https://TUO-UTENTE.github.io/portafoglio/`.

## Installarla sul telefono

- **iPhone**: apri l'indirizzo con **Safari** (non con altri browser) → pulsante **Condividi** →
  **Aggiungi alla schermata Home**. Usala sempre dall'icona: così iOS non cancella i dati dopo 7 giorni.
- **Android**: apri l'indirizzo con **Chrome** → menu **⋮** → **Installa app** (o "Aggiungi a schermata Home").

Per portare i tuoi dati dall'app Android: nell'app Android **Opzioni → Esporta backup**, poi nella web app
**Impostazioni → Importa backup** e scegli il file.

## Aggiornamenti

Carica i file nuovi nello stesso repository (sostituendo quelli vecchi). Ogni versione nuova ha un valore
diverso di `VERSIONE` in `sw.js`: alla prima apertura con internet l'app scarica i file nuovi e si ricarica
da sola. I dati salvati sul telefono non vengono toccati.

## Backup

I dati sono nella memoria del browser: si perdono se cancelli i dati di Safari/Chrome, se rimuovi l'icona
dalla schermata Home (su iPhone) o se cambi telefono. A ogni apertura l'app fa un backup automatico, sovrascrivendo sempre lo stesso:

- **Chrome ed Edge su computer**: in Impostazioni → Backup scegli una volta il file; poi viene aggiornato da solo.
  Il browser può chiedere il permesso: va consentito "a ogni visita".
- **Altrove** (iPhone, Firefox) il browser non permette a un sito di scrivere un file da solo: la copia resta dentro
  l'app (IndexedDB), si ripristina da Impostazioni, ma si perde insieme ai dati del browser. Esporta ogni tanto a mano.

Il backup manuale (Esporta backup) chiede sempre nome e posizione. Salvalo in un posto sicuro (File, iCloud Drive,
Google Drive, e-mail). Se l'app è vuota il backup automatico non parte, per non cancellare quello buono.

## Regole di calcolo

- Utile = Entrate nette − Spese fisse − Rate dei finanziamenti pagate nel mese
  (nelle Spese fisse non vanno incluse le rate di mutui e finanziamenti)
- Periodico = somma delle voci periodiche attive nel mese
- Saldo contabile = Saldo contabile del mese prima + Utile + Extra mese precedente + Voci straordinarie + Periodico − Estinzioni
  (solo per i finanziamenti con "Estingui" attivo: residuo pagato nel mese scelto, poi niente più rate)
- Residuo di ogni finanziamento = Residuo del mese prima − sua Rata; Residuo finanziamenti = somma dei residui
  (finito il residuo la rata non si paga più e l'utile sale)
- Estinzione: per ogni finanziamento, dal residuo più basso al più alto, il primo mese da cui pagando il
  residuo il Saldo contabile (tolti i finanziamenti già estinti) resta ≥ 0 fino alla fine della proiezione
- Minimo / massimo = Saldo contabile più basso / più alto di tutta la proiezione (a parità, il primo mese)
- Frasi: soglia negativa superata se il valore è minore; soglia positiva o zero se il valore è uguale o maggiore;
  vale la soglia superata più lontana da zero
- Saldo al netto dei salvadanai = Saldo contabile − somma dei salvadanai
- Saldo al netto dei finanziamenti = Saldo contabile − Residuo finanziamenti
- Saldo netto totale = Saldo contabile − somma dei salvadanai − Residuo finanziamenti
- Saldo contabile di oggi (Home) = Saldo corrente − Debiti totali + Crediti totali
- Crediti e Debiti sono elenchi di voci in Home (importo + breve commento); i totali sono la somma delle voci
- Plafond = somma dei plafond delle carte di credito (Impostazioni → Carte di credito)
- Spese carte attuali = Plafond − Residuo carte
- Saldo disponibile = Saldo contabile di oggi − Spese carte attuali
- Disponibilità = Saldo disponibile − Target saldo (Saldo contabile previsto per il mese corrente)
- Extra mese precedente = Disponibilità del mese prima. Nel mese dopo quello corrente è la Disponibilità di adesso,
  ricalcolata a ogni modifica; nel primo mese della proiezione non c'è (è già nel saldo iniziale)
- A inizio mese, alla prima apertura, l'Extra mese precedente del mese nuovo diventa definitivo;
  poi ogni voce periodica o straordinaria attiva nel mese nuovo viene aggiunta come voce di Crediti (importo positivo)
  o di Debiti (importo negativo, segnato in positivo), con il nome della voce come commento, e il plafond di ogni
  carta di credito viene aggiunto ai Debiti. I crediti e debiti già presenti non vengono toccati.
- Voci periodiche: in una voce nuova i mesi scelti valgono anche per gli anni successivi; in una voce già esistente
  modifiche ed eliminazione valgono solo per l'anno mostrato (la voce si divide: negli altri anni resta com'era).

## Struttura

```
index.html            pagina dell'app
manifest.webmanifest  nome, icone e colori per l'installazione
sw.js                 funzionamento offline e aggiornamenti
css/stile.css         grafica (tema chiaro e scuro)
js/model.js           motore di calcolo (stesse regole dell'app Android)
js/app.js             schermate e dialoghi
js/ui.js, js/grafici.js, js/info.js   componenti, grafici, testi dei pulsanti ⓘ
js/xlsx.js, js/esporta.js             esportazione in Excel
js/salvataggio.js     salvataggio dei file esportati (chiede dove salvare)
js/backupauto.js      backup automatico a ogni apertura
js/guidata.js         compilazione guidata
icone/                icone dell'app
test/model.test.mjs   test del motore (node --test test/model.test.mjs)
```
