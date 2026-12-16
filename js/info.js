// Testi dei pulsanti ⓘ: descrizione dei campi, come compilarli e formule.

const GRASSETTO = 'I valori in grassetto sono calcolati dall\'app e non si modificano a mano.';

const SMART = `Consiglio: imposta obiettivi SMART.
• S – Specifico: un obiettivo chiaro ("fondo vacanze", non "risparmiare di più").
• M – Misurabile: un importo preciso in euro, così puoi seguirne l'avanzamento.
• A – Raggiungibile: alla tua portata con le entrate e le spese che hai.
• R – Realistico / Rilevante: importante per te e coerente con le altre priorità.
• T – Definito nel tempo: una scadenza precisa, che trasforma l'obiettivo in una quota mensile.`;

const FRASI_SMART = `Anche le frasi motivazionali funzionano meglio se sono SMART: specifiche (cosa fare), misurabili (con un importo o una percentuale), raggiungibili, rilevanti per te e legate al tempo (questo mese, entro la scadenza).
Esempi:
• "Sotto il target di oltre 200 €: questa settimana niente cene fuori."
• "Sopra il target: sposta 100 € nel salvadanaio Vacanze entro fine mese."`;

export const RISCHI_BACKUP = `I tuoi dati sono salvati solo in questo browser, su questo telefono: non esiste una copia online e nessuno può recuperarli per te.

Senza un backup recente puoi perderli se:
• cancelli la cronologia o i dati dei siti di Safari o Chrome;
• rimuovi l'icona dell'app dalla schermata Home (su iPhone questo cancella anche i dati);
• su iPhone usi l'app da Safari senza averla aggiunta alla schermata Home: Safari può cancellare i dati dei siti non aperti da 7 giorni;
• il telefono ha poco spazio libero e il browser libera memoria;
• il telefono si rompe, viene perso o lo cambi.

Il backup esportato è un file che salvi dove vuoi (File, iCloud Drive, Google Drive, e-mail). Puoi reimportarlo qui o nell'app Android.`;

export const INFO = {
  home: ['Home', `La Home mostra come stai andando nel mese corrente rispetto alla proiezione.

1. Aggiorna i "Dati correnti" guardando conto e carte.
2. Leggi la Disponibilità nella scheda "Target e saldo": se è positiva sei avanti rispetto al piano, se è negativa sei indietro.
All'apertura si vede solo la scheda Target e saldo: tocca il titolo delle altre schede per aprirle o chiuderle.
3. Se hai salvadanai con un obiettivo, ne vedi l'avanzamento.
4. In Crediti e Debiti segni i soldi che devi ricevere o pagare: entrano nel Saldo contabile di oggi.

A inizio mese, alla prima apertura dell'app, la Disponibilità del mese appena finito diventa definitiva come Extra mese precedente del mese nuovo e le voci periodiche e straordinarie del mese nuovo vengono aggiunte a Crediti (entrate) e Debiti (uscite), una per voce; ai Debiti si aggiunge anche il plafond di ogni carta di credito. I crediti e debiti che c'erano già restano come sono.

${GRASSETTO}`],

  targetMese: ['Target e saldo', `• Target saldo: il Saldo contabile previsto dalla proiezione per il mese corrente.
• Saldo contabile (di oggi) = Saldo corrente − Debiti totali + Crediti totali.
• Spese carte attuali = Disponibilità carte (plafond) − Residuo carte.
• Saldo disponibile = Saldo contabile di oggi − Spese carte attuali.
• Disponibilità = Saldo disponibile − Target saldo.

Disponibilità positiva: hai più soldi di quanto previsto. Negativa: sei sotto il piano.
La frase sotto cambia in base alla Disponibilità; le frasi e le soglie si impostano nella scheda Obiettivi.

La Disponibilità entra subito nella Proiezione del mese prossimo, come Extra mese precedente, e si aggiorna ogni volta che cambi i dati: così la proiezione riparte sempre dai soldi che hai davvero. A inizio mese il valore diventa definitivo.
Conta solo quello che hai inserito: se aspetti ancora lo stipendio, o devi ancora pagare qualcosa questo mese, segnalo in Crediti o Debiti.

${GRASSETTO}`],

  datiCorrenti: ['Dati correnti', `Da aggiornare a mano, idealmente una volta a settimana e sempre a fine mese.
• Saldo corrente: il saldo del conto oggi.
• Residuo carte: quanto puoi ancora spendere sulle carte di credito questo mese.

Le carte di credito e il loro plafond si impostano in Impostazioni (sezione Carte di credito); qui il plafond è la somma di tutte le carte. I soldi che devi ricevere o pagare si inseriscono nelle sezioni Crediti e Debiti.`],

  crediti: ['Crediti', `Soldi che devi ricevere e che non sono ancora sul conto: un rimborso, uno stipendio già certo, un prestito fatto a qualcuno.
• Tocca "+ Aggiungi credito" per una nuova voce: scrivi l'importo e, a lato, un breve commento per ricordarti di cosa si tratta.
• Il cestino elimina la voce. Quando il credito arriva sul conto, eliminalo e aggiorna il Saldo corrente.
• Crediti totali = somma di tutte le voci. Si aggiunge al Saldo contabile di oggi.
• A inizio mese le voci periodiche e straordinarie positive del mese vengono aggiunte qui in automatico, con il nome della voce come commento.

${GRASSETTO}`],

  debiti: ['Debiti', `Soldi che devi ancora pagare e che non sono ancora usciti dal conto: un addebito in arrivo, un bonifico da fare, un prestito da restituire.
• Tocca "+ Aggiungi debito" per una nuova voce: scrivi l'importo (positivo) e, a lato, un breve commento.
• Il cestino elimina la voce. Quando il debito esce dal conto, eliminalo e aggiorna il Saldo corrente.
• Debiti totali = somma di tutte le voci. Si toglie dal Saldo contabile di oggi.
• A inizio mese le voci periodiche e straordinarie negative del mese vengono aggiunte qui in automatico, con il nome della voce come commento, e così il plafond di ogni carta di credito (commento "Plafond" e nome della carta).
Le spese con le carte di credito non vanno qui: si contano con il Residuo carte.

${GRASSETTO}`],

  salvadanaiHome: ['Obiettivi dei salvadanai', `Per ogni salvadanaio con un obiettivo vedi:
• Avanzamento = Saldo del salvadanaio ÷ Obiettivo × 100.
• Mancano = Obiettivo − Saldo.
• Da mettere da parte ogni mese = Mancano ÷ mesi rimasti fino alla scadenza.

Obiettivo e scadenza si impostano nella scheda Salvadanai, toccando la matita; le frasi nella scheda Obiettivi.

${SMART}`],

  proiezione: ['Proiezione', `Mostra mese per mese come evolve il tuo saldo. Scorri a destra o a sinistra per cambiare anno.

Ogni mese mostra in evidenza il Saldo contabile previsto; tocca il mese per aprire tutti i dettagli. Quando apri la scheda i mesi sono tutti chiusi.

Nei dettagli di ogni mese il pulsante "Parametri del mese" apre i campi da compilare:
• Entrate nette e Spese fisse: valgono anche per i mesi seguenti; l'app ti chiede fin dove applicare la modifica.
  Nelle Spese fisse non includere le rate di mutui e finanziamenti: hanno il loro campo e l'app le toglie da sola.
• Rata di ogni finanziamento: vale anche per i mesi seguenti, finché c'è un residuo da pagare.

Formule:
• Utile = Entrate nette − Spese fisse − Rate dei finanziamenti.
• Periodico = somma delle voci periodiche attive nel mese.
Le entrate e uscite una tantum si inseriscono come voci straordinarie nella scheda Voci.
Nella scheda di un mese tocca "Voci straordinarie" o "Periodico" per vedere le singole voci che compongono il totale.

• Extra mese precedente = Disponibilità del mese prima. Nel mese dopo quello corrente è la Disponibilità che vedi adesso in Home e cambia insieme a lei; a inizio mese diventa definitiva.
• Voci straordinarie = somma delle voci straordinarie attive nel mese.
• Saldo contabile = Saldo contabile del mese prima + Utile + Extra mese precedente + Voci straordinarie + Periodico (− residuo pagato, nel mese in cui hai attivato l'estinzione di un finanziamento).
• Residuo di ogni finanziamento = Residuo del mese prima − sua Rata; Residuo finanziamenti = somma dei residui.
• Totale salvadanai = somma dei saldi dei salvadanai.
• Saldo al netto dei salvadanai = Saldo contabile − Totale salvadanai.
• Saldo al netto dei finanziamenti = Saldo contabile − Residuo finanziamenti.
• Saldo netto totale = Saldo contabile − Totale salvadanai − Residuo finanziamenti.

Minimo e massimo: nel grafico "Andamento" il punto arancione "Min" segna il mese con il Saldo contabile più basso di tutta la proiezione, quello blu "Max" il più alto. Gli stessi mesi hanno un'etichetta colorata nell'elenco e compaiono nella scheda "Minimo e massimo della proiezione", con le frasi impostate nella scheda Obiettivi; toccali per andare al mese.

Grafici: "Andamento" mostra il Saldo contabile su tutto il periodo. I punti verdi numerati indicano da quando puoi estinguere ogni finanziamento senza che il saldo vada mai in negativo: si parte da quello con il residuo più basso, poi il successivo tenendo conto dei soldi già usati. Pagato il residuo, le rate dei mesi dopo restano sul conto.
Il pulsante "Estingui" accanto a ogni finanziamento ricalcola tutta la proiezione (anche il Target della Home) come se pagassi il residuo in quel mese: il Saldo contabile scende del residuo e dal mese dopo l'utile sale, perché non c'è più la rata. La linea tratteggiata mostra il saldo senza estinzioni. Tocca "✓ Estinto" per tornare indietro.
Se estingui nel mese corrente, finché non hai pagato segna il residuo in Debiti: altrimenti i soldi risultano ancora disponibili e dal mese prossimo il saldo risale.
"Extra e voci straordinarie" mostra mese per mese l'Extra mese precedente e le voci straordinarie.

${GRASSETTO}`],

  meseApplica: ['Applicare ai mesi successivi', `• Solo a questo mese: il mese dopo torna al valore che aveva prima.
• Fino alla prossima modifica: il nuovo valore vale anche per i mesi seguenti, finché non trova un mese in cui avevi già previsto un cambio.
• A tutti i mesi successivi: il nuovo valore vale fino alla fine della proiezione e cancella i cambi già previsti.`],

  voci: ['Voci', `Le spese ed entrate che non arrivano ogni mese.

• Periodiche: si ripetono negli anni (assicurazione, bollo, tredicesima). In una voce nuova i mesi scelti valgono per l'anno mostrato e per tutti gli anni successivi. In una voce già esistente ogni modifica (mesi, nome, importo, tipo) e l'eliminazione valgono solo per l'anno mostrato: negli altri anni la voce resta com'era. "Tutti i mesi" li attiva in un colpo. Le spese che escono ogni mese (bollette, spesa, affitto) non vanno qui ma nelle Spese fisse, dai Parametri del mese; le rate di mutui e finanziamenti vanno in Impostazioni → Finanziamenti.
• Straordinarie: una tantum (un acquisto, un rimborso). Appartengono a un solo anno e non si ripetono.

L'importo si scrive sempre positivo: scegli Uscita (predefinita) o Entrata.
Per cambiare l'ordine tieni premuta la maniglia ≡ a sinistra del nome e trascina la voce.
Tocca il nome di una voce per modificarla, cambiarne il tipo (periodica / straordinaria), spostare una straordinaria in un altro anno o eliminarla.

Formule:
• Totale periodico del mese = somma degli importi delle voci periodiche attive in quel mese.
• Totale straordinarie del mese = somma degli importi delle voci straordinarie attive in quel mese.
Entrambi entrano nel Saldo contabile.

${GRASSETTO}`],

  salvadanai: ['Salvadanai', `Soldi che tieni sul conto ma che sono già destinati a qualcosa (vacanze, emergenze, figli).

• Tocca un mese per inserire il saldo del salvadanaio: vale anche per i mesi seguenti finché non lo cambi. I mesi con il bordo colorato sono quelli in cui hai inserito un valore.
• Tocca il nome per aprire o chiudere la scheda del salvadanaio (all'apertura sono tutte chiuse).
• Tocca la matita per rinominare, eliminare o impostare obiettivo e scadenza. Le frasi motivazionali si impostano nella scheda Obiettivi.

Formule:
• Saldo netto salvadanaio = Saldo contabile − salvadanai precedenti nell'elenco − questo salvadanaio.
• Saldo al netto dei salvadanai = Saldo contabile − somma dei salvadanai.
• Saldo netto totale = Saldo contabile − somma dei salvadanai − Residuo finanziamenti.
• Avanzamento = Saldo ÷ Obiettivo × 100; Quota mensile = (Obiettivo − Saldo) ÷ mesi alla scadenza.

${SMART}

${GRASSETTO}`],

  obiettivoSalvadanaio: ['Obiettivo del salvadanaio', `• Obiettivo: l'importo da raggiungere (0 = nessun obiettivo).
• Scadenza: mese e anno entro cui raggiungerlo. Serve a calcolare quanto mettere da parte ogni mese.
Le frasi motivazionali del salvadanaio si impostano nella scheda Obiettivi.

${SMART}`],

  obiettivi: ['Obiettivi', `Qui imposti tutte le frasi motivazionali dell'app:
• Frasi della Home: compaiono sotto la Disponibilità del mese.
• Frasi dei salvadanai: compaiono sotto l'avanzamento di ogni salvadanaio con un obiettivo.
• Frasi del minimo e del massimo della proiezione: compaiono nella scheda Proiezione, accanto al Saldo contabile più basso e più alto di tutto il periodo.

Tocca il titolo di una sezione (o il nome di un salvadanaio) per aprirla o chiuderla. Sopra ogni elenco vedi la frase che compare adesso. Le modifiche si salvano subito; "Frasi predefinite" ripristina quelle iniziali.

${FRASI_SMART}`],

  frasiSalvadanai: ['Frasi dei salvadanai', `Ogni salvadanaio ha le sue frasi. La soglia è la percentuale dell'obiettivo raggiunta: compare la frase della soglia più alta raggiunta o superata dall'avanzamento; sotto la soglia più bassa non compare nessuna frase.
Le frasi compaiono solo per i salvadanai con un obiettivo (si imposta nella scheda Salvadanai, toccando la matita).

${FRASI_SMART}`],

  frasiMinMax: ['Frasi del minimo e del massimo', `Il minimo è il Saldo contabile più basso di tutta la proiezione, il massimo il più alto. Ogni frase ha una soglia in euro, con le stesse regole delle frasi della Home:
• Soglia negativa: è superata quando il valore è minore della soglia.
• Soglia positiva o zero: è superata quando il valore la raggiunge o è maggiore.
Se più soglie sono superate compare la frase di quella più lontana da zero.
Esempio per il minimo: soglie −1.000, −1, 0, 1.000 → con un minimo di −1.500 compare la frase di −1.000; con −300 quella di −1; con 400 quella di 0; con 1.200 quella di 1.000.

${FRASI_SMART}`],

  minMax: ['Minimo e massimo della proiezione', `• Minimo: il mese in cui il Saldo contabile previsto è più basso, in tutto il periodo della proiezione. È il momento più delicato: se è negativo, in quel mese rischi di andare in rosso.
• Massimo: il mese in cui il Saldo contabile previsto è più alto.
A parità di valore vale il primo mese. Se hai attivato l'estinzione di un finanziamento, si usa il saldo con le estinzioni.
Tocca il minimo o il massimo per aprire quel mese. Le frasi si impostano nella scheda Obiettivi.`],

  impostazioni: ['Impostazioni', `Impostazioni generali dell'app: voci periodiche e straordinarie (pulsante "Gestisci le voci"), periodo della proiezione, valori di partenza (in un'unica sezione), carte di credito, finanziamenti, backup, esportazione in Excel, link per condividere l'app e reset.
In fondo trovi il numero di versione.`],

  finanziamenti: ['Finanziamenti', `Mutui, prestiti e acquisti a rate, ognuno con:
• Nome.
• Residuo iniziale: quanto restava da pagare alla fine del mese prima dell'inizio della proiezione.
• Rata mensile: quanto paghi ogni mese. Si può cambiare da un mese in poi con "Parametri del mese" in Proiezione.

La rata viene tolta dall'utile di ogni mese, e quindi dal Saldo contabile, finché c'è un residuo. Non includerla nelle Spese fisse, altrimenti verrebbe contata due volte.
• Utile = Entrate nette − Spese fisse − Rate.
• Residuo = Residuo del mese prima − Rata (mai sotto zero).
• Residuo finanziamenti = somma dei residui; entra nel Saldo al netto dei finanziamenti e nel Saldo netto totale.

Nel grafico "Andamento" della Proiezione vedi da quale mese puoi estinguere ogni finanziamento senza andare in negativo, dal residuo più basso al più alto; con il pulsante "Estingui" la proiezione viene ricalcolata con l'estinzione in quel mese.`],

  datiGenerali: ['Periodo e valori di partenza', `Periodo della proiezione
• Mese e anno di inizio: il primo mese calcolato.
• Ultimo anno: la proiezione arriva a dicembre di quell'anno.
Allungare il periodo non cancella nulla; accorciarlo nasconde i mesi esclusi senza cancellarne i dati.

Valori di partenza (alla fine del mese prima dell'inizio della proiezione)
• Saldo contabile iniziale: il saldo da cui parte il calcolo.
Esempio: se la proiezione inizia a gennaio, inserisci il saldo al 31 dicembre. Il debito residuo di prestiti e finanziamenti si inserisce nella sezione Finanziamenti, uno per uno.
Le carte di credito hanno una sezione a parte.`],

  carte: ['Carte di credito', `Una riga per ogni carta di credito: nome e plafond (il limite mensile).
• "+ Aggiungi carta" aggiunge una carta; il cestino la elimina.
• Plafond totale = somma dei plafond di tutte le carte. Serve a calcolare le Spese carte attuali = Plafond totale − Residuo carte.
• A inizio mese, alla prima apertura dell'app, il plafond di ogni carta viene aggiunto ai Debiti della Home, con il nome della carta come commento.
Le carte di debito e le prepagate non vanno qui: quelle spese escono subito dal conto.`],
  frasiHome: ['Frasi della Home', `Ogni frase ha una soglia in euro.
• Soglia negativa: è superata quando la Disponibilità è minore della soglia.
• Soglia positiva o zero: è superata quando la Disponibilità la raggiunge o è maggiore.
Se più soglie sono superate compare la frase di quella più lontana da zero. Se nessuna soglia è superata, o la frase è vuota, non compare nulla.
Esempio: soglie −1.000, −200, 0, 500 → con −1.500 compare la frase di −1.000; con −500 quella di −200; con −100 nessuna frase; con 300 quella di 0; con 500 o più quella di 500.

${FRASI_SMART}

${SMART}`],

  backup: ['Backup ed esportazione', `${RISCHI_BACKUP}

Backup automatico: a ogni apertura l'app salva tutti i dati, sovrascrivendo sempre la stessa copia.
• Su computer (Chrome ed Edge) tocca "Scegli il file" una volta sola: da lì in poi l'app aggiorna quel file. Se il browser chiede il permesso di modificarlo, scegli di consentirlo a ogni visita.
• Dove il browser non permette di scrivere un file da solo (iPhone, Firefox), o finché non scegli il file, la copia resta dentro l'app: serve se sbagli qualcosa o cancelli i dati dall'app, ma si perde insieme all'app. Per questo conviene esportare ogni tanto un backup a mano.
• "Ripristina" riporta i dati all'ultimo backup automatico, cioè all'ultima apertura.
• Se l'app è vuota il backup automatico non parte, così non cancella quello buono.

• Esporta backup: salva tutti i dati in un file .json, scegliendo nome e posizione.
• Importa backup: sostituisce i dati attuali con quelli del file (anche un backup fatto con l'app Android).
• Esporta in Excel: crea un foglio di calcolo (.xlsx) con Home, Proiezione mese per mese, Voci, Salvadanai e Impostazioni. Si apre con Excel, Numbers o Google Fogli. È solo una copia da consultare: non si può reimportare.
• Compilazione guidata: ti fa le domande passo passo per creare di nuovo il Portafoglio. Se ci sono già dati, le risposte sono precompilate con quelli: cambi solo quello che serve. Alla fine sostituisce i dati attuali; se esci prima, non cambia nulla.
• A ogni esportazione scegli dove salvare il file: sul computer con la finestra "Salva con nome" (parte da Download), su telefono dal menu Condividi (Salva su File, Drive, e-mail…).`],

  condividi: ["Condividi l'app", `L'indirizzo della web app, da mandare a chi vuole usarla.
• Condividi link: apre il menu Condividi del telefono (WhatsApp, e-mail, Messaggi…). Se il browser non lo permette, il link viene copiato.
• Copia link: copia l'indirizzo, da incollare dove vuoi.
Chi apre il link trova l'app vuota, con la compilazione guidata: i tuoi dati non vengono condivisi, restano solo su questo dispositivo.`],

  reset: ['Reset', 'Cancella tutti i dati: voci, salvadanai, valori mensili e dati correnti. Subito dopo parte la compilazione guidata per ricominciare. Resta solo l\'ultimo backup automatico, con i dati di quando hai aperto l\'app: si ripristina da Backup ed esportazione finché non inserisci nuovi dati. Se vuoi conservare quelli attuali esporta prima un backup.'],
};
