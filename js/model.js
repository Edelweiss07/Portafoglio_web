// Motore di calcolo del Portafoglio (port dell'app Android, stesse regole e stesso formato dati).
// Lo stato è un oggetto JSON identico al file di backup (versione 5), così il backup è
// compatibile con l'app Android in entrambe le direzioni.

export const VERSIONE_DATI = 5;

// ---------- Mesi ----------

export const chiave = (y, m) => `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}`;
export const parseChiave = (k) => {
  const [y, m] = k.split('-').map(Number);
  return { y, m };
};
export const indice = (ym) => ym.y * 12 + (ym.m - 1);
export const daIndice = (i) => ({ y: Math.floor(i / 12), m: (i % 12) + 1 });
export const succ = (ym) => daIndice(indice(ym) + 1);
export const stessoMese = (a, b) => a.y === b.y && a.m === b.m;
export const oggiYM = (d = new Date()) => ({ y: d.getFullYear(), m: d.getMonth() + 1 });

const clona = (o) => JSON.parse(JSON.stringify(o));

// ---------- Frasi predefinite ----------

export const FRASI_PREDEFINITE = [
  { soglia: -1000, testo: 'Attenzione: sei parecchio sotto il target. Rimanda le spese non necessarie.' },
  { soglia: -200, testo: "Sei un po' sotto il target: con qualche piccola rinuncia lo recuperi." },
  { soglia: 0, testo: 'Sei in linea con il target. Continua così!' },
  { soglia: 500, testo: 'Ottimo lavoro: sei sopra il target. Puoi mettere qualcosa nei salvadanai.' },
];

export const FRASI_SALVADANAIO_PREDEFINITE = [
  { soglia: 0, testo: 'Ogni obiettivo parte da un primo passo: inizia a mettere da parte qualcosa.' },
  { soglia: 25, testo: 'Buon inizio! Un quarto della strada è già fatto.' },
  { soglia: 50, testo: 'Sei a metà strada: continua così.' },
  { soglia: 75, testo: 'Ci sei quasi, manca poco!' },
  { soglia: 100, testo: 'Obiettivo raggiunto! Complimenti.' },
];

/** Frasi sul punto più basso della proiezione: la soglia è il Saldo contabile minimo (€). */
export const FRASI_MINIMO_PREDEFINITE = [
  { soglia: -1000, testo: 'Nel mese più difficile vai sotto di oltre 1.000 €: rivedi le spese o sposta una voce straordinaria.' },
  { soglia: -1, testo: 'Nel mese più difficile il saldo va in negativo: prepara un piccolo cuscinetto per quel momento.' },
  { soglia: 0, testo: 'Il saldo non va mai sotto zero: ottima pianificazione!' },
  { soglia: 1000, testo: 'Anche nel mese più difficile hai almeno 1.000 € di margine. Continua così.' },
];

/** Frasi sul punto più alto della proiezione: la soglia è il Saldo contabile massimo (€). */
export const FRASI_MASSIMO_PREDEFINITE = [
  { soglia: -1, testo: 'Il saldo resta sempre in negativo: serve rivedere entrate e spese fisse.' },
  { soglia: 0, testo: 'Ogni euro risparmiato fa salire questo picco: un passo alla volta.' },
  { soglia: 5000, testo: 'Nel momento migliore superi i 5.000 €: decidi già quanto destinare ai salvadanai.' },
  { soglia: 10000, testo: 'Il saldo arriva oltre 10.000 €: un ottimo traguardo da proteggere.' },
];

// ---------- Stati iniziali ----------

export function vuoto(oggi) {
  return {
    versione: VERSIONE_DATI,
    impostazioni: {
      inizioAnno: oggi.y, inizioMese: oggi.m, fineAnno: oggi.y + 3,
      saldoIniziale: 0, plafondCarte: 1600, carte: [{ id: 'k1', nome: 'Carta di credito', plafond: 1600 }],
      frasi: clona(FRASI_PREDEFINITE),
      frasiMinimo: clona(FRASI_MINIMO_PREDEFINITE), frasiMassimo: clona(FRASI_MASSIMO_PREDEFINITE),
    },
    saldoCorrente: { saldo: 0, residuoCarte: 0, crediti: [], debiti: [] },
    voci: [],
    finanziamenti: [],
    salvadanai: [],
    mesi: {},
    // le Spese fisse non comprendono le rate dei finanziamenti (vedi separaRate)
    rateInUtile: true,
    // mesi[k].extra è la Disponibilità del mese prima di k (vedi spostaExtra)
    extraMesePrecedente: true,
    ultimoMeseAperto: chiave(oggi.y, oggi.m),
  };
}

/** true se non c'è nessun dato inserito (primo avvio o dopo "Cancella tutti i dati"). */
export function eVuoto(s) {
  if (!s) return true;
  const c = s.saldoCorrente;
  return !s.voci.length && !s.salvadanai.length && !(s.finanziamenti || []).length && !Object.keys(s.mesi).length &&
    !s.impostazioni.saldoIniziale &&
    Object.values(c).every((v) => (Array.isArray(v) ? !v.length : !v));
}

/**
 * Crea lo stato dalle risposte della compilazione guidata.
 * Gli importi delle voci sono positivi; "entrata" ne decide il segno.
 * Campi facoltativi (presenti quando la compilazione parte da dati esistenti, vedi aCompilazione):
 *  - voci e salvadanai: id (conservato), altriMesi (altri mesi oltre a "mese"), frasi, senzaScadenza;
 *  - finanziamenti: [{ id?, nome, residuo, rata }]; senza elenco valgono residuo e rata (uno solo);
 *  - frasi, frasiMinimo, frasiMassimo: frasi della Home e del minimo / massimo della proiezione;
 *  - mesiPrecedenti: valori inseriti mese per mese, conservati per i mesi successivi all'inizio.
 */
export function daCompilazione(r, oggi) {
  const inizio = r.inizio;
  const fineAnno = inizio.y + Math.max(1, Math.round(r.anni || 3));
  const s = vuoto(oggi);
  s.impostazioni = {
    ...s.impostazioni,
    inizioAnno: inizio.y, inizioMese: inizio.m, fineAnno,
    saldoIniziale: r.saldoIniziale || 0,
  };
  s.impostazioni = { ...s.impostazioni, ...conCarte(carteDaTotale(r.plafond, r.carte)) };
  if (Array.isArray(r.frasi)) s.impostazioni.frasi = clona(r.frasi);
  if (Array.isArray(r.frasiMinimo)) s.impostazioni.frasiMinimo = clona(r.frasiMinimo);
  if (Array.isArray(r.frasiMassimo)) s.impostazioni.frasiMassimo = clona(r.frasiMassimo);
  s.saldoCorrente = {
    saldo: r.corrente?.saldo || 0, residuoCarte: r.corrente?.residuoCarte || 0,
    crediti: elencoDaTotale(r.corrente?.crediti, r.corrente?.creditiElenco, 'Credito'),
    debiti: elencoDaTotale(r.corrente?.debiti, r.corrente?.debitiElenco, 'Debito'),
  };
  // id: quelli esistenti restano, i nuovi non devono coincidere con nessuno di loro
  const elencoFin = Array.isArray(r.finanziamenti) ? r.finanziamenti
    : (r.residuo || r.rata ? [{ nome: 'Finanziamento', residuo: r.residuo || 0, rata: r.rata || 0 }] : []);
  const usati = new Set([...(r.periodiche || []), ...(r.straordinarie || []), ...(r.salvadanai || []), ...elencoFin]
    .map((x) => x.id).filter(Boolean));
  let n = 0;
  const nuovoId = (p) => {
    let id;
    do id = `${p}${n++}`; while (usati.has(id));
    usati.add(id);
    return id;
  };
  const mesiAnno = (v) => [...new Set([v.mese, ...(v.altriMesi || [])])]
    .filter((m) => m >= 1 && m <= 12).sort((a, b) => a - b);
  const segno = (v) => (v.entrata ? 1 : -1) * Math.abs(v.importo || 0);
  for (const v of r.periodiche || []) {
    if (!v.nome?.trim() || !v.importo) continue;
    const mesi = [];
    const anni = Array.isArray(v.anni) ? v.anni : null;
    for (let y = inizio.y; y <= fineAnno; y++) {
      if (anni && !anni.includes(y)) continue;
      for (const m of mesiAnno(v)) if (indice({ y, m }) >= indice(inizio)) mesi.push(chiave(y, m));
    }
    const voce = { id: v.id || nuovoId('p'), nome: v.nome.trim(), importo: segno(v), tipo: 'PERIODICO', mesi };
    if (anni) voce.anni = [...anni];
    s.voci.push(voce);
  }
  for (const v of r.straordinarie || []) {
    if (!v.nome?.trim() || !v.importo) continue;
    s.voci.push({
      id: v.id || nuovoId('e'), nome: v.nome.trim(), importo: segno(v), tipo: 'EXTRA',
      mesi: mesiAnno(v).map((m) => chiave(v.anno, m)), anno: v.anno,
    });
  }
  const primo = { extra: 0 };
  if (r.entrate) primo.entrate = r.entrate;
  if (r.spese) primo.spese = r.spese;
  for (const f of elencoFin) {
    if (!(f.residuo > 0) && !f.rata && !f.nome?.trim()) continue;
    s.finanziamenti.push({
      id: f.id || nuovoId('f'), nome: f.nome?.trim() || 'Finanziamento',
      residuo: Math.abs(f.residuo || 0), rata: Math.abs(f.rata || 0),
      ...(f.estinzione ? { estinzione: f.estinzione } : {}),
    });
  }
  const salv = {};
  (r.salvadanai || []).filter((x) => x.nome?.trim()).forEach((x) => {
    const id = x.id || nuovoId('s');
    const sv = { id, nome: x.nome.trim(), frasi: clona(Array.isArray(x.frasi) ? x.frasi : FRASI_SALVADANAIO_PREDEFINITE) };
    if (x.obiettivo > 0) sv.obiettivo = x.obiettivo;
    if (!x.senzaScadenza && x.scadenzaMese >= 1 && x.scadenzaMese <= 12 && x.scadenzaAnno >= 2000) {
      sv.scadenza = chiave(x.scadenzaAnno, x.scadenzaMese);
    }
    s.salvadanai.push(sv);
    salv[id] = x.saldo || 0;
  });
  if (Object.keys(salv).length) primo.salvadanai = salv;
  const k = chiave(inizio.y, inizio.m);
  // valori inseriti mese per mese: restano quelli dei mesi dopo l'inizio e l'Extra del primo mese
  if (r.mesiPrecedenti) {
    const ids = new Set(s.salvadanai.map((x) => x.id));
    const idsFin = new Set(s.finanziamenti.map((x) => x.id));
    for (const [km, m] of Object.entries(r.mesiPrecedenti)) {
      if (!/^\d{4}-\d{2}$/.test(km) || km < k) continue;
      if (km === k) {
        primo.extra = m.extra || 0;
        continue;
      }
      const copia = clona(m);
      if (copia.salvadanai) {
        copia.salvadanai = Object.fromEntries(Object.entries(copia.salvadanai).filter(([id]) => ids.has(id)));
        if (!Object.keys(copia.salvadanai).length) delete copia.salvadanai;
      }
      if (copia.rate) {
        copia.rate = Object.fromEntries(Object.entries(copia.rate).filter(([id]) => idsFin.has(id)));
        if (!Object.keys(copia.rate).length) delete copia.rate;
      }
      conMese(s, km, copia);
    }
  }
  conMese(s, k, primo);
  return s;
}

/**
 * Il contrario di daCompilazione: dalle impostazioni e dai dati attuali ricava le risposte
 * della compilazione guidata, per precompilarla. Voci e salvadanai mantengono id e dettagli,
 * così rifare la compilazione senza cambiare nulla restituisce gli stessi calcoli.
 */
export function aCompilazione(s, oggi) {
  const imp = s.impostazioni;
  const inizio = { y: imp.inizioAnno, m: imp.inizioMese };
  const primo = proiezione(s)[0];
  // mesi dell'anno in cui la voce è attiva, dal più frequente
  const mesiDellAnno = (v) => {
    const conta = new Map();
    for (const k of v.mesi) {
      const { m } = parseChiave(k);
      conta.set(m, (conta.get(m) || 0) + 1);
    }
    return [...conta.keys()].sort((a, b) => conta.get(b) - conta.get(a) || a - b);
  };
  const daVoce = (v) => {
    const [mese = inizio.m, ...altri] = mesiDellAnno(v);
    return {
      id: v.id, nome: v.nome, importo: Math.abs(v.importo), entrata: v.importo > 0,
      mese, altriMesi: altri.sort((a, b) => a - b), personale: true, nota: '',
    };
  };
  const periodiche = s.voci.filter((v) => v.tipo === 'PERIODICO')
    .map((v) => ({ ...daVoce(v), scelta: v.mesi.length > 0 && v.importo !== 0, ...(v.anni ? { anni: [...v.anni] } : {}) }));
  const straordinarie = s.voci.filter((v) => v.tipo === 'EXTRA' && v.importo !== 0).map((v) => ({
    ...daVoce(v), anno: v.anno ?? (v.mesi[0] ? parseChiave(v.mesi[0]).y : inizio.y),
  }));
  const salvadanai = s.salvadanai.map((sv) => {
    const sc = sv.scadenza && /^\d{4}-\d{2}$/.test(sv.scadenza) ? parseChiave(sv.scadenza) : null;
    return {
      id: sv.id, nome: sv.nome, nota: '', scelta: true, personale: true,
      saldo: primo?.salvadanai[sv.id] ?? 0, obiettivo: sv.obiettivo || 0,
      scadenzaMese: sc?.m ?? 12, scadenzaAnno: sc?.y ?? oggi.y + 1, senzaScadenza: !sc,
      frasi: clona(sv.frasi || FRASI_SALVADANAIO_PREDEFINITE),
    };
  });
  const finanziamenti = (s.finanziamenti || []).map((f) => ({
    id: f.id, nome: f.nome, residuo: f.residuo, rata: primo?.finanziamenti[f.id]?.rataImpostata ?? f.rata,
    ...(f.estinzione ? { estinzione: f.estinzione } : {}),
  }));
  return {
    inizio, anni: Math.max(1, imp.fineAnno - imp.inizioAnno),
    saldoIniziale: imp.saldoIniziale, finanziamenti,
    entrate: primo?.entrate ?? 0, spese: primo?.spese ?? 0,
    corrente: {
      saldo: s.saldoCorrente.saldo, residuoCarte: s.saldoCorrente.residuoCarte,
      // nella compilazione guidata si scrive solo il totale; l'elenco resta se il totale non cambia
      crediti: totaleVoci(s.saldoCorrente.crediti), creditiElenco: clona(s.saldoCorrente.crediti || []),
      debiti: totaleVoci(s.saldoCorrente.debiti), debitiElenco: clona(s.saldoCorrente.debiti || []),
    },
    plafond: imp.plafondCarte, carte: clona(imp.carte || []),
    periodiche, straordinarie, salvadanai,
    frasi: clona(imp.frasi), frasiMinimo: clona(imp.frasiMinimo || FRASI_MINIMO_PREDEFINITE), frasiMassimo: clona(imp.frasiMassimo || FRASI_MASSIMO_PREDEFINITE),
    mesiPrecedenti: clona(s.mesi),
  };
}

// ---------- Mesi inseriti a mano ----------

const CAMPI_TRASCINATI = ['entrate', 'spese'];

export function meseVuoto(m) {
  if (!m) return true;
  return CAMPI_TRASCINATI.every((c) => m[c] == null) && !(m.extra) &&
    (!m.salvadanai || Object.keys(m.salvadanai).length === 0) &&
    (!m.rate || Object.keys(m.rate).length === 0);
}

function conMese(s, k, m) {
  if (meseVuoto(m)) delete s.mesi[k];
  else s.mesi[k] = m;
}

// ---------- Proiezione ----------

/**
 * Calcola mese per mese. Regole:
 *  Utile = Entrate nette − Spese fisse − Rate dei finanziamenti pagate nel mese
 *  Saldo contabile = precedente + Utile + Extra mese precedente + Voci straordinarie + Periodico
 *  Extra mese precedente = Disponibilità del mese prima: per i mesi chiusi è quella salvata in
 *   mesi[k].extra; per il mese dopo quello corrente (ultimoMeseAperto) è la Disponibilità di adesso,
 *   ricalcolata ogni volta. Nel primo mese non c'è: è già compresa nel saldo iniziale.
 *  Residuo di ogni finanziamento = precedente − sua Rata (mai sotto zero)
 *  Residuo finanziamenti = somma dei residui; Rata finanziamenti = somma delle rate pagate
 *  Saldo netto totale = Saldo contabile − salvadanai − residuo finanziamenti
 * Le Spese fisse non comprendono le rate: si contano a parte, finché c'è un residuo da pagare.
 * Finanziamento con estinzione ('AAAA-MM'): in quel mese, dopo la rata, si paga tutto il residuo
 * (tolto dal Saldo contabile); nei mesi dopo non ci sono più rate e l'utile sale.
 */
export function proiezione(s) {
  const imp = s.impostazioni;
  const inizio = { y: imp.inizioAnno, m: imp.inizioMese };
  const fine = { y: imp.fineAnno, m: 12 };
  const idSalv = s.salvadanai.map((x) => x.id);
  const fin = s.finanziamenti || [];
  const v = { entrate: 0, spese: 0 };
  const salv = {};
  const rate = Object.fromEntries(fin.map((f) => [f.id, f.rata || 0]));
  const residui = Object.fromEntries(fin.map((f) => [f.id, Math.max(0, f.residuo || 0)]));
  // residuo che ci sarebbe senza estinzione: serve a sapere fino a quando durano le rate (inCorso)
  const ombra = { ...residui };
  const estinto = {};
  const applica = (m) => {
    for (const c of CAMPI_TRASCINATI) if (m[c] != null) v[c] = m[c];
    if (m.salvadanai) for (const [id, x] of Object.entries(m.salvadanai)) salv[id] = x;
    if (m.rate) for (const [id, x] of Object.entries(m.rate)) if (id in rate) rate[id] = x;
  };
  // valori "a trascinamento" impostati prima dell'inizio
  Object.keys(s.mesi).filter((k) => indice(parseChiave(k)) < indice(inizio)).sort()
    .forEach((k) => applica(s.mesi[k]));

  const corrente = /^\d{4}-\d{2}$/.test(s.ultimoMeseAperto || '') ? indice(parseChiave(s.ultimoMeseAperto)) : null;
  const righe = [];
  let saldo = imp.saldoIniziale;
  for (let i = indice(inizio); i <= indice(fine); i++) {
    const ym = daIndice(i);
    const k = chiave(ym.y, ym.m);
    const m = s.mesi[k] || {};
    applica(m);
    let periodico = 0;
    let extraVoci = 0;
    for (const voce of s.voci) {
      if (!voce.mesi.includes(k)) continue;
      if (voce.tipo === 'PERIODICO') periodico += voce.importo;
      else if (voce.anno == null || voce.anno === ym.y) extraVoci += voce.importo;
    }
    let extraPrecedente = righe.length ? m.extra || 0 : 0;
    // qui saldo è ancora quello del mese prima, cioè il target del mese corrente
    if (righe.length && i - 1 === corrente) extraPrecedente += saldoDisponibile(s) - saldo;
    const finanziamenti = {};
    let rata = 0;
    let residuo = 0;
    let estinzione = 0;
    for (const f of fin) {
      const rataOmbra = Math.min(Math.max(0, rate[f.id]), ombra[f.id]);
      ombra[f.id] -= rataOmbra;
      const residuoPrima = residui[f.id];
      let pagata = 0;
      let saldato = 0;
      if (!estinto[f.id]) {
        pagata = rataOmbra;
        residui[f.id] -= pagata;
        if (f.estinzione === k && residui[f.id] > 0) {
          saldato = residui[f.id];
          residui[f.id] = 0;
          estinzione += saldato;
        }
        if (f.estinzione && f.estinzione <= k) estinto[f.id] = true;
      }
      finanziamenti[f.id] = { rataImpostata: rate[f.id], rata: pagata, residuo: residui[f.id], estinzione: saldato, residuoPrima, inCorso: rataOmbra > 0 };
      rata += pagata;
      residuo += residui[f.id];
    }
    const utile = v.entrate - v.spese - rata;
    saldo += utile + extraPrecedente + extraVoci + periodico - estinzione;
    const salvadanai = {};
    const nettiSalv = {};
    let progressivo = saldo;
    let totSalv = 0;
    for (const id of idSalv) {
      const x = salv[id] ?? 0;
      salvadanai[id] = x;
      totSalv += x;
      progressivo -= x;
      nettiSalv[id] = progressivo;
    }
    righe.push({
      ym, chiave: k,
      entrate: v.entrate, spese: v.spese, utile,
      extraPrecedente, extraVoci, extra: extraPrecedente + extraVoci, periodico,
      saldoContabile: saldo,
      rata, residuoFinanziamenti: residuo, finanziamenti, estinzione,
      saldoNettoFinanziamenti: saldo - residuo,
      salvadanai, saldoNettoSalvadanai: nettiSalv, totaleSalvadanai: totSalv,
      saldoAlNettoSalvadanai: saldo - totSalv,
      saldoNettoTotale: saldo - residuo - totSalv,
    });
  }
  return righe;
}

/**
 * Mesi in cui conviene estinguere i finanziamenti senza mandare in negativo il Saldo contabile.
 * I finanziamenti si estinguono uno alla volta, dal residuo più basso al più alto.
 * Estinguere a fine mese t costa il residuo di quel mese; dal mese dopo la rata non si paga più
 * (l'utile sale della rata), quindi per ogni mese u ≥ t il saldo diventa
 * Saldo contabile(u) − residuo(u). Si sceglie il primo mese t (dal mese corrente in poi) in cui il
 * saldo, tolti tutti i finanziamenti già estinti, resta ≥ 0 fino alla fine della proiezione.
 * Restituisce [{ id, nome, indice, chiave, ym, importo }] (indice = posizione in righe, null se non
 * si riesce prima della fine naturale o della proiezione; fineNaturale = indice del mese in cui finisce).
 */
export function estinzioni(s, righe, oggi) {
  // i punti si calcolano sempre sulla proiezione senza estinzioni attive
  if ((s.finanziamenti || []).some((f) => f.estinzione)) {
    s = senzaEstinzioni(s);
    righe = proiezione(s);
  }
  const fin = s.finanziamenti || [];
  if (!fin.length || !righe.length) return [];
  let da = righe.findIndex((r) => stessoMese(r.ym, oggi));
  if (da < 0) da = indice(oggi) < indice(righe[0].ym) ? 0 : righe.length;
  if (da >= righe.length) return [];
  const scenario = righe.map((r) => r.saldoContabile);
  const residuoDa = (f) => righe[da].finanziamenti[f.id]?.residuo ?? 0;
  const ordinati = fin.filter((f) => residuoDa(f) > 0).sort((a, b) => residuoDa(a) - residuoDa(b));
  const esito = [];
  for (const f of ordinati) {
    const res = righe.map((r) => r.finanziamenti[f.id]?.residuo ?? 0);
    const fineNaturale = res.findIndex((x, i) => i >= da && x <= 0);
    // minimo da qui alla fine di (scenario − residuo)
    const minSuffisso = new Array(righe.length + 1).fill(Infinity);
    for (let u = righe.length - 1; u >= 0; u--) minSuffisso[u] = Math.min(minSuffisso[u + 1], scenario[u] - res[u]);
    let t = -1;
    for (let i = da; i < righe.length; i++) {
      if (res[i] <= 0) break;
      if (minSuffisso[i] >= 0) { t = i; break; }
    }
    if (t < 0) {
      esito.push({ id: f.id, nome: f.nome, indice: null, fineNaturale: fineNaturale < 0 ? null : fineNaturale });
      continue;
    }
    for (let u = t; u < righe.length; u++) scenario[u] -= res[u];
    esito.push({
      id: f.id, nome: f.nome, indice: t, chiave: righe[t].chiave, ym: righe[t].ym, importo: res[t],
      fineNaturale: fineNaturale < 0 ? null : fineNaturale,
    });
    da = t;
  }
  return esito;
}

// ---------- Home ----------

// ---------- Carte di credito ----------

/** Somma dei plafond delle carte di credito. */
export function plafondTotale(carte) {
  return (carte || []).reduce((a, c) => a + (Number(c.plafond) || 0), 0);
}

/** Campi delle impostazioni per un elenco di carte: l'elenco e il plafond totale (quello letto dall'app Android). */
function conCarte(carte) {
  return { carte, plafondCarte: plafondTotale(carte) };
}

/** Elenco delle carte da un plafond totale: quello precedente se il totale è lo stesso, altrimenti una carta sola. */
function carteDaTotale(totale, carte) {
  const t = Number(totale) || 0;
  if (Array.isArray(carte) && Math.abs(plafondTotale(carte) - t) < 0.005) return clona(carte);
  return t ? [{ id: 'k1', nome: 'Carta di credito', plafond: t }] : [];
}

/** Una carta nuova, con un id diverso da quelli dell'elenco. */
export function nuovaCarta(carte) {
  const usati = new Set((carte || []).map((x) => x.id));
  let n = (carte || []).length + 1;
  while (usati.has(`k${n}`)) n++;
  return { id: `k${n}`, nome: `Carta ${n}`, plafond: 0 };
}

/** Stato con un nuovo elenco di carte (il plafond totale si aggiorna). */
export function impostaCarte(s, carte) {
  return { ...s, impostazioni: { ...s.impostazioni, ...conCarte(clona(carte)) } };
}

/**
 * Aggiunge ai Debiti il plafond di ogni carta di credito (plafond > 0), con il nome della carta
 * nel commento. Restituisce { stato, aggiunte }.
 */
export function plafondInDebiti(s) {
  const carte = (s.impostazioni.carte || []).filter((c) => c.plafond > 0);
  if (!carte.length) return { stato: s, aggiunte: 0 };
  const n = clona(s);
  const c = n.saldoCorrente;
  c.debiti = c.debiti || [];
  for (const k of carte) c.debiti.push({ ...nuovaVoceCD(c.debiti, 'd'), importo: k.plafond, nota: `Plafond ${k.nome}`.slice(0, 60) });
  return { stato: n, aggiunte: carte.length };
}

/** Somma degli importi di un elenco di Crediti o di Debiti. */
export function totaleVoci(elenco) {
  return (elenco || []).reduce((a, x) => a + (Number(x.importo) || 0), 0);
}

/** Un credito o debito vuoto, con un id diverso da quelli dell'elenco. */
export function nuovaVoceCD(elenco, prefisso) {
  const usati = new Set((elenco || []).map((x) => x.id));
  let n = (elenco || []).length + 1;
  while (usati.has(`${prefisso}${n}`)) n++;
  return { id: `${prefisso}${n}`, importo: 0, nota: '' };
}

/** Elenco dei crediti / debiti dalla compilazione guidata: l'elenco precedente se il totale è lo stesso, altrimenti una voce sola. */
function elencoDaTotale(totale, elenco, nota) {
  const t = Number(totale) || 0;
  if (Array.isArray(elenco) && Math.abs(totaleVoci(elenco) - t) < 0.005) return clona(elenco);
  return t ? [{ id: nota[0].toLowerCase() + '1', importo: t, nota }] : [];
}

/** Elenco di crediti o debiti da un backup: voci valide, importi numerici e note brevi. */
function normalizzaVociCD(elenco, prefisso) {
  const usati = new Set();
  return elenco.filter((x) => x && typeof x === 'object').map((x, i) => {
    let id = String(x.id || `${prefisso}${i + 1}`);
    while (usati.has(id)) id += '_';
    usati.add(id);
    return { id, importo: num(x.importo), nota: String(x.nota ?? '') };
  });
}

/** Saldo disponibile di adesso = Saldo corrente − Debiti + Crediti − Spese carte attuali. */
function saldoDisponibile(s) {
  const c = s.saldoCorrente;
  return c.saldo - totaleVoci(c.debiti) + totaleVoci(c.crediti) - (s.impostazioni.plafondCarte - c.residuoCarte);
}

export function riepilogo(s, mese, righe = proiezione(s)) {
  const c = s.saldoCorrente;
  const riga = righe.find((r) => stessoMese(r.ym, mese));
  const crediti = totaleVoci(c.crediti);
  const debiti = totaleVoci(c.debiti);
  const saldoNetto = c.saldo - debiti + crediti;
  const speseCarte = s.impostazioni.plafondCarte - c.residuoCarte;
  const target = riga ? riga.saldoContabile : null;
  const disponibile = saldoDisponibile(s);
  return {
    mese, crediti, debiti, saldoNetto, speseCarte, target, saldoDisponibile: disponibile,
    disponibilita: target == null ? null : disponibile - target,
  };
}

/**
 * Chiude il mese: la sua Disponibilità diventa definitiva come Extra mese precedente del mese dopo.
 * La proiezione non cambia, perché quel valore era già contato (vedi proiezione).
 */
export function chiudiMese(s, mese) {
  const d = riepilogo(s, mese).disponibilita;
  if (d == null) return s;
  const n = clona(s);
  const dopo = succ(mese);
  const k = chiave(dopo.y, dopo.m);
  const m = n.mesi[k] || { extra: 0 };
  m.extra = (m.extra || 0) + d;
  conMese(n, k, m);
  n.ultimoMeseAperto = k;
  return n;
}

/**
 * Voci periodiche e straordinarie attive nel mese (stessa regola della proiezione).
 * tipo: 'PERIODICO' | 'EXTRA' | null (tutte).
 */
export function vociDelMese(s, mese, tipo = null) {
  const k = chiave(mese.y, mese.m);
  return s.voci.filter((v) => v.mesi.includes(k) && (!tipo || v.tipo === tipo) &&
    (v.tipo === 'PERIODICO' || v.anno == null || v.anno === mese.y));
}

/**
 * Aggiunge ai Crediti (importo positivo) e ai Debiti (importo negativo) le voci periodiche e
 * straordinarie attive nel mese, una per voce, con il nome della voce come commento.
 * I crediti e debiti già presenti restano come sono. Restituisce { stato, aggiunte }.
 */
export function vociDelMeseInCD(s, mese) {
  const attive = vociDelMese(s, mese).filter((v) => v.importo);
  if (!attive.length) return { stato: s, aggiunte: 0 };
  const n = clona(s);
  const c = n.saldoCorrente;
  c.crediti = c.crediti || [];
  c.debiti = c.debiti || [];
  for (const v of attive) {
    const [elenco, prefisso] = v.importo > 0 ? [c.crediti, 'c'] : [c.debiti, 'd'];
    elenco.push({ ...nuovaVoceCD(elenco, prefisso), importo: Math.abs(v.importo), nota: v.nome });
  }
  return { stato: n, aggiunte: attive.length };
}

/**
 * All'apertura dell'app: se il mese è cambiato dall'ultima apertura, chiude l'ultimo mese aperto
 * e poi aggiunge ai Crediti e ai Debiti le voci periodiche e straordinarie del mese nuovo e ai
 * Debiti il plafond di ogni carta di credito (dopo la chiusura, così non cambiano la Disponibilità
 * del mese chiuso).
 * Restituisce { stato, chiusura } dove chiusura = { mese, importo, vociAggiunte, carteAggiunte } oppure null.
 */
export function aperturaApp(s, oggi) {
  const k = chiave(oggi.y, oggi.m);
  let ultimo = null;
  if (s.ultimoMeseAperto && /^\d{4}-\d{2}$/.test(s.ultimoMeseAperto)) ultimo = parseChiave(s.ultimoMeseAperto);
  if (!ultimo || indice(ultimo) >= indice(oggi)) {
    if (ultimo && stessoMese(ultimo, oggi)) return { stato: s, chiusura: null };
    return { stato: { ...s, ultimoMeseAperto: k }, chiusura: null };
  }
  const d = riepilogo(s, ultimo).disponibilita;
  const { stato: conVoci, aggiunte } = vociDelMeseInCD(chiudiMese(s, ultimo), oggi);
  const { stato: conCarteDebiti, aggiunte: carte } = plafondInDebiti(conVoci);
  const chiuso = { ...conCarteDebiti, ultimoMeseAperto: k };
  return {
    stato: chiuso,
    chiusura: d == null ? null : { mese: ultimo, importo: d, vociAggiunte: aggiunte, carteAggiunte: carte },
  };
}

/**
 * Una soglia negativa è superata quando il valore è minore della soglia; una soglia positiva (o zero)
 * quando il valore la raggiunge o la supera. Fra le soglie superate vale la più lontana da zero:
 * la più bassa fra le negative, la più alta fra le positive.
 * Se nessuna soglia è superata, o la frase scelta è vuota, non si mostra nessuna frase.
 */
export function frasePer(valore, frasi) {
  if (valore == null || !isFinite(valore)) return null;
  let scelta = null;
  for (const f of frasi || []) {
    if (f.soglia < 0) {
      if (valore < f.soglia && (scelta == null || f.soglia < scelta.soglia)) scelta = f;
    } else if (valore >= f.soglia && (scelta == null || (scelta.soglia >= 0 && f.soglia >= scelta.soglia))) {
      scelta = f;
    }
  }
  const testo = scelta?.testo?.trim();
  return testo ? scelta.testo : null;
}

/**
 * Punto più basso e più alto del Saldo contabile in tutta la proiezione.
 * A parità di valore vale il primo mese. Restituisce null se la proiezione è vuota.
 */
export function minimoMassimo(righe) {
  if (!righe?.length) return null;
  let iMin = 0;
  let iMax = 0;
  righe.forEach((r, i) => {
    if (r.saldoContabile < righe[iMin].saldoContabile) iMin = i;
    if (r.saldoContabile > righe[iMax].saldoContabile) iMax = i;
  });
  const punto = (i) => ({ indice: i, chiave: righe[i].chiave, ym: righe[i].ym, valore: righe[i].saldoContabile });
  return { minimo: punto(iMin), massimo: punto(iMax) };
}

/** Avanzamento di un salvadanaio verso l'obiettivo; null se non ha obiettivo. */
export function avanzamento(s, righe, id, oggi) {
  const sv = s.salvadanai.find((x) => x.id === id);
  if (!sv || !(sv.obiettivo > 0)) return null;
  const riga = righe.find((r) => stessoMese(r.ym, oggi)) ??
    [...righe].reverse().find((r) => indice(r.ym) <= indice(oggi)) ?? righe[0];
  const saldo = riga?.salvadanai[id] ?? 0;
  const percentuale = (saldo / sv.obiettivo) * 100;
  const mancante = Math.max(0, sv.obiettivo - saldo);
  let mesi = null;
  if (sv.scadenza && /^\d{4}-\d{2}$/.test(sv.scadenza)) {
    mesi = Math.max(0, indice(parseChiave(sv.scadenza)) - indice(oggi));
  }
  let quota = null;
  if (mancante === 0) quota = 0;
  else if (mesi) quota = mancante / mesi;
  return {
    saldo, obiettivo: sv.obiettivo, percentuale, mancante, mesiRimanenti: mesi, quotaMensile: quota,
    frase: frasePer(percentuale, sv.frasi),
  };
}

// ---------- Modifiche ----------

/**
 * Imposta entrate / spese di un mese.
 * applica: 'SOLO_MESE' | 'FINO_PROSSIMA' | 'TUTTI'
 */
export function impostaCampi(s, ym, valori, applica) {
  const prima = proiezione(s);
  const successivo = prima.find((r) => stessoMese(r.ym, succ(ym)));
  const n = clona(s);
  const k = chiave(ym.y, ym.m);
  for (const [campo, valore] of Object.entries(valori)) {
    if (applica === 'SOLO_MESE' && successivo) {
      const ks = successivo.chiave;
      const ms = n.mesi[ks] || { extra: 0 };
      if (ms[campo] == null) {
        ms[campo] = successivo[campo];
        conMese(n, ks, ms);
      }
    } else if (applica === 'TUTTI') {
      for (const kk of Object.keys(n.mesi)) {
        if (indice(parseChiave(kk)) > indice(ym)) {
          const mm = n.mesi[kk];
          delete mm[campo];
          conMese(n, kk, mm);
        }
      }
    }
    const m = n.mesi[k] || { extra: 0 };
    m[campo] = valore;
    conMese(n, k, m);
  }
  return n;
}

/**
 * Salva extra (se indicato) e rate del mese e poi i campi cambiati.
 * extra undefined: resta quello già salvato (la Disponibilità del mese prima).
 * rate: { idFinanziamento: rata }; una rata si salva nel mese solo se diversa da quella ereditata.
 */
export function salvaMese(s, ym, extra, rate, cambi, applica) {
  const righe = proiezione(s);
  const i = righe.findIndex((r) => stessoMese(r.ym, ym));
  const n = clona(s);
  const k = chiave(ym.y, ym.m);
  const m = n.mesi[k] || { extra: 0 };
  if (extra !== undefined) m.extra = extra;
  for (const [id, rata] of Object.entries(rate || {})) {
    const f = (s.finanziamenti || []).find((x) => x.id === id);
    if (!f) continue;
    // rata del mese prima (o quella di base per il primo mese), senza contare la modifica di questo mese
    const ereditata = i > 0 ? righe[i - 1].finanziamenti[id].rataImpostata : f.rata;
    m.rate = m.rate || {};
    if (rata === ereditata) delete m.rate[id];
    else m.rate[id] = rata;
    if (!Object.keys(m.rate).length) delete m.rate;
  }
  conMese(n, k, m);
  return Object.keys(cambi).length ? impostaCampi(n, ym, cambi, applica) : n;
}

/**
 * Attiva o disattiva un mese di una voce.
 * Senza fineAnno il cambio vale solo per l'anno ym.y (voci già esistenti).
 * Con fineAnno (voce periodica nuova) vale per l'anno ym.y e per tutti gli anni successivi
 * fino a fineAnno (gli anni precedenti restano com'erano).
 * Una periodica limitata ad alcuni anni (campo anni) non cambia negli altri.
 */
export function toggle(voce, ym, on, fineAnno) {
  if (voce.tipo === 'EXTRA' && voce.anno != null && voce.anno !== ym.y) return voce;
  if (!voceNellAnno(voce, ym.y)) return voce;
  const set = new Set(voce.mesi);
  const ultimo = voce.tipo === 'PERIODICO' && fineAnno > ym.y ? fineAnno : ym.y;
  for (let y = ym.y; y <= ultimo; y++) {
    if (!voceNellAnno(voce, y)) continue;
    const k = chiave(y, ym.m);
    if (on) set.add(k); else set.delete(k);
  }
  return { ...voce, mesi: [...set].sort() };
}

/** Attiva (o disattiva) tutti i 12 mesi dell'anno; per le periodiche anche negli anni successivi fino a fineAnno. */
export function tuttiIMesi(voce, anno, on, fineAnno) {
  let v = voce;
  for (let m = 1; m <= 12; m++) v = toggle(v, { y: anno, m }, on, fineAnno);
  return v;
}

/**
 * Cambia l'ultimo anno del periodo. Se il periodo si allunga, le voci periodiche
 * ripetono negli anni aggiunti i mesi attivi nel vecchio ultimo anno.
 */
export function cambiaFineAnno(s, nuovoFine) {
  const vecchio = s.impostazioni.fineAnno;
  const n = clona(s);
  n.impostazioni.fineAnno = nuovoFine;
  if (nuovoFine > vecchio) {
    n.voci = n.voci.map((v) => {
      if (v.tipo !== 'PERIODICO') return v;
      // una periodica limitata ad alcuni anni continua solo se comprende il vecchio ultimo anno
      if (v.anni && !v.anni.includes(vecchio)) return v;
      const schema = v.mesi.filter((k) => k.startsWith(prefisso(vecchio))).map((k) => k.slice(5));
      const nuovi = [];
      const anniNuovi = [];
      for (let y = vecchio + 1; y <= nuovoFine; y++) {
        anniNuovi.push(y);
        schema.forEach((mm) => nuovi.push(prefisso(y) + mm));
      }
      const nv = { ...v, mesi: [...new Set([...v.mesi, ...nuovi])].sort() };
      if (v.anni) nv.anni = [...new Set([...v.anni, ...anniNuovi])].sort((a, b) => a - b);
      return nv;
    });
  }
  return n;
}

const prefisso = (a) => `${String(a).padStart(4, '0')}-`;

export function copiaAnnoPrecedente(voce, anno) {
  if (voce.tipo !== 'PERIODICO') return voce;
  const resto = voce.mesi.filter((k) => !k.startsWith(prefisso(anno)));
  const copiati = voce.mesi.filter((k) => k.startsWith(prefisso(anno - 1))).map((k) => prefisso(anno) + k.slice(5));
  return { ...voce, mesi: [...new Set([...resto, ...copiati])].sort() };
}

export function cambiaTipo(voce, nuovo, anno) {
  if (voce.tipo === nuovo) return voce;
  if (nuovo === 'EXTRA') {
    const { anni: _scarta, ...resto } = voce;
    return { ...resto, tipo: 'EXTRA', anno, mesi: voce.mesi.filter((k) => k.startsWith(prefisso(anno))) };
  }
  const { anno: _scarta, ...resto } = voce;
  return { ...resto, tipo: 'PERIODICO' };
}

export function cambiaAnno(voce, nuovoAnno) {
  if (voce.tipo !== 'EXTRA') return voce;
  return { ...voce, anno: nuovoAnno, mesi: [...new Set(voce.mesi.map((k) => prefisso(nuovoAnno) + k.slice(5)))].sort() };
}

export function salvaVoce(s, voce) {
  const n = clona(s);
  const i = n.voci.findIndex((v) => v.id === voce.id);
  if (i >= 0) n.voci[i] = voce; else n.voci.push(voce);
  return n;
}

export function eliminaVoce(s, id) {
  return { ...s, voci: s.voci.filter((v) => v.id !== id) };
}

/** Anni del periodo della proiezione. */
const anniPeriodo = (s) => {
  const a = [];
  for (let y = s.impostazioni.inizioAnno; y <= s.impostazioni.fineAnno; y++) a.push(y);
  return a;
};

/**
 * true se la voce appartiene all'anno: una straordinaria al suo anno; una periodica a tutti gli
 * anni, o solo a quelli del campo anni se c'è (dopo una modifica o un'eliminazione di un solo anno).
 */
export function voceNellAnno(v, anno) {
  if (v.tipo === 'EXTRA') return v.anno == null || v.anno === anno;
  return !Array.isArray(v.anni) || v.anni.includes(anno);
}

/** Anni del periodo, diversi da anno, a cui appartiene una voce periodica ([] per le straordinarie). */
export function altriAnniVoce(s, v, anno) {
  if (v.tipo !== 'PERIODICO') return [];
  return anniPeriodo(s).filter((y) => y !== anno && voceNellAnno(v, y));
}

const senzaAnno = (mesi, anno) => mesi.filter((k) => !k.startsWith(prefisso(anno)));
const soloAnno = (mesi, anno) => mesi.filter((k) => k.startsWith(prefisso(anno)));

/**
 * Salva le modifiche a una voce esistente fatte guardando l'anno indicato.
 * Per una voce periodica le modifiche valgono solo per quell'anno: i mesi degli altri anni restano
 * quelli di prima; se cambiano nome, importo o tipo e la voce appartiene anche ad altri anni,
 * la voce si divide: negli altri anni resta com'era, per quell'anno nasce una voce nuova
 * (subito dopo nell'elenco) con i valori modificati.
 * Le straordinarie appartengono già a un solo anno e si salvano come sono.
 */
export function modificaVoceNellAnno(s, originale, modificata, anno) {
  if (originale.tipo !== 'PERIODICO') return salvaVoce(s, modificata);
  const altri = altriAnniVoce(s, originale, anno);
  const cambiata = modificata.nome !== originale.nome || modificata.importo !== originale.importo ||
    modificata.tipo !== originale.tipo;
  if (!altri.length || (!cambiata)) {
    // gli altri anni restano come prima
    const voce = modificata.tipo === 'PERIODICO'
      ? { ...modificata, mesi: [...senzaAnno(originale.mesi, anno), ...soloAnno(modificata.mesi, anno)].sort() }
      : modificata;
    return salvaVoce(s, voce);
  }
  const usati = new Set(s.voci.map((v) => v.id));
  let id = `${originale.id}_${anno}`;
  while (usati.has(id)) id += '_';
  const restante = { ...originale, anni: altri, mesi: senzaAnno(originale.mesi, anno) };
  const nuova = { ...modificata, id, mesi: soloAnno(modificata.mesi, anno).sort() };
  if (nuova.tipo === 'PERIODICO') nuova.anni = [anno];
  else {
    delete nuova.anni;
    nuova.anno = anno;
  }
  const n = clona(s);
  const i = n.voci.findIndex((v) => v.id === originale.id);
  n.voci.splice(i, 1, restante, nuova);
  return n;
}

/**
 * Elimina una voce guardando l'anno indicato: una periodica che appartiene anche ad altri anni
 * viene tolta solo da quell'anno (negli altri resta com'era); altrimenti viene eliminata del tutto.
 */
export function eliminaVoceNellAnno(s, id, anno) {
  const v = s.voci.find((x) => x.id === id);
  if (!v) return s;
  const altri = altriAnniVoce(s, v, anno);
  if (!altri.length) return eliminaVoce(s, id);
  return { ...s, voci: s.voci.map((x) => (x.id === id ? { ...x, anni: altri, mesi: senzaAnno(x.mesi, anno) } : x)) };
}

/**
 * Riordina le voci: ids è il nuovo ordine di un gruppo di voci (quelle visibili in una pagina).
 * Le voci del gruppo occupano gli stessi posti di prima nell'elenco completo, nel nuovo ordine;
 * le altre non si spostano.
 */
export function riordinaVoci(s, ids) {
  const gruppo = new Set(ids);
  const perId = new Map(s.voci.map((v) => [v.id, v]));
  const coda = ids.filter((id) => perId.has(id));
  if (coda.length !== gruppo.size) return s;
  let j = 0;
  return { ...s, voci: s.voci.map((v) => (gruppo.has(v.id) ? perId.get(coda[j++]) : v)) };
}

/** Stato con tutte le estinzioni disattivate. */
export function senzaEstinzioni(s) {
  return { ...s, finanziamenti: (s.finanziamenti || []).map(({ estinzione: _x, ...f }) => f) };
}

/** Attiva (chiave 'AAAA-MM') o disattiva (null) l'estinzione di un finanziamento. */
export function impostaEstinzione(s, id, k) {
  return {
    ...s,
    finanziamenti: (s.finanziamenti || []).map((f) => {
      if (f.id !== id) return f;
      const { estinzione: _x, ...resto } = f;
      return k ? { ...resto, estinzione: k } : resto;
    }),
  };
}

export function salvaFinanziamento(s, f) {
  const n = clona(s);
  n.finanziamenti = n.finanziamenti || [];
  const i = n.finanziamenti.findIndex((x) => x.id === f.id);
  if (i >= 0) n.finanziamenti[i] = f; else n.finanziamenti.push(f);
  return n;
}

export function eliminaFinanziamento(s, id) {
  const n = clona(s);
  n.finanziamenti = (n.finanziamenti || []).filter((x) => x.id !== id);
  for (const k of Object.keys(n.mesi)) {
    const m = n.mesi[k];
    if (m.rate) {
      delete m.rate[id];
      if (!Object.keys(m.rate).length) delete m.rate;
    }
    conMese(n, k, m);
  }
  return n;
}

export function salvaSalvadanaio(s, sv) {
  const n = clona(s);
  const i = n.salvadanai.findIndex((x) => x.id === sv.id);
  if (i >= 0) n.salvadanai[i] = sv; else n.salvadanai.push(sv);
  return n;
}

export function impostaSalvadanaio(s, id, ym, valore) {
  const righe = proiezione(s);
  const i = righe.findIndex((r) => stessoMese(r.ym, ym));
  const ereditato = i > 0 ? righe[i - 1].salvadanai[id] : null;
  const n = clona(s);
  const k = chiave(ym.y, ym.m);
  const m = n.mesi[k] || { extra: 0 };
  m.salvadanai = m.salvadanai || {};
  if (ereditato != null && ereditato === valore) delete m.salvadanai[id];
  else m.salvadanai[id] = valore;
  if (!Object.keys(m.salvadanai).length) delete m.salvadanai;
  conMese(n, k, m);
  return n;
}

export function eliminaSalvadanaio(s, id) {
  const n = clona(s);
  n.salvadanai = n.salvadanai.filter((x) => x.id !== id);
  for (const k of Object.keys(n.mesi)) {
    const m = n.mesi[k];
    if (m.salvadanai) {
      delete m.salvadanai[id];
      if (!Object.keys(m.salvadanai).length) delete m.salvadanai;
    }
    conMese(n, k, m);
  }
  return n;
}

// ---------- Rate separate dalle Spese fisse ----------

const centesimi = (x) => Math.round(x * 100) / 100;

/**
 * Dati delle versioni fino alla 1.5 (e dell'app Android): le Spese fisse comprendevano le rate.
 * Le toglie, così le rate (ora contate a parte nell'utile) non pesano due volte: finché i finanziamenti
 * sono in corso il Saldo contabile resta uguale. Le Spese di prima restano in rateDaConfermare
 * finché l'utente non conferma (confermaRate) o dice che le rate non erano comprese (ripristinaSpese).
 * Se le Spese sono più basse delle rate non potevano comprenderle: non cambia nulla.
 */
export function separaRate(s) {
  const fin = s.finanziamenti || [];
  const righe = proiezione(s);
  const inCorso = (r, f) => (r.finanziamenti[f.id].inCorso ? r.finanziamenti[f.id].rataImpostata : 0);
  const totale = (r) => fin.reduce((a, f) => a + inCorso(r, f), 0);
  if (!righe.some((r) => totale(r) > 0) || righe.some((r) => r.spese < totale(r))) return s;
  const n = clona(s);
  const prima = {};
  const scrivi = (k, spese) => {
    const m = n.mesi[k] || { extra: 0 };
    prima[k] = m.spese ?? null;
    m.spese = Math.max(0, centesimi(spese));
    n.mesi[k] = m;
  };
  const tolta = {};
  const somma = () => Object.values(tolta).reduce((a, x) => a + x, 0);
  righe.forEach((r, i) => {
    const m = s.mesi[r.chiave];
    let cambia = i === 0 || m?.spese != null;
    for (const f of fin) {
      if (cambia) tolta[f.id] = inCorso(r, f);
      else if (m?.rate?.[f.id] != null && r.finanziamenti[f.id].inCorso) tolta[f.id] = inCorso(r, f);
    }
    if (m?.rate) cambia = true;
    if (cambia) scrivi(r.chiave, r.spese - somma());
  });
  // valori inseriti fuori dal periodo della proiezione
  const iniziali = fin.reduce((a, f) => a + inCorso(righe[0], f), 0);
  for (const [k, m] of Object.entries(s.mesi)) {
    if (m.spese == null) continue;
    if (k < righe[0].chiave) scrivi(k, m.spese - iniziali);
    else if (k > righe[righe.length - 1].chiave) scrivi(k, m.spese - somma());
  }
  n.rateDaConfermare = prima;
  return n;
}

/** Le rate erano comprese nelle Spese fisse: restano tolte. */
export function confermaRate(s) {
  const { rateDaConfermare: _x, ...n } = s;
  return n;
}

/** Le rate non erano comprese: le Spese fisse tornano quelle inserite. */
export function ripristinaSpese(s) {
  const n = clona(confermaRate(s));
  for (const [k, spese] of Object.entries(s.rateDaConfermare || {})) {
    const m = n.mesi[k] || { extra: 0 };
    if (spese == null) delete m.spese; else m.spese = spese;
    conMese(n, k, m);
  }
  return n;
}

// ---------- Extra mese precedente ----------

/**
 * Dati delle versioni fino alla 1.6 (e dell'app Android): la Disponibilità di un mese chiuso era
 * sommata all'Extra dello stesso mese. La sposta nel mese dopo, come Extra mese precedente: dal mese
 * corrente in poi il Saldo contabile resta uguale. Gli extra dal mese corrente in poi restano dove sono;
 * quello del primo mese, che la proiezione non conta più, passa nel saldo iniziale.
 */
function spostaExtra(s) {
  const k0 = chiave(s.impostazioni.inizioAnno, s.impostazioni.inizioMese);
  const extra = Object.entries(s.mesi).filter(([k, m]) => k >= k0 && m.extra).map(([k, m]) => [k, m.extra]);
  for (const [k] of extra) s.mesi[k].extra = 0;
  for (const [k, x] of extra) {
    const ym = parseChiave(k);
    const dopo = succ(ym);
    if (k < (s.ultimoMeseAperto || '')) {
      const kd = chiave(dopo.y, dopo.m);
      s.mesi[kd] = s.mesi[kd] || { extra: 0 };
      s.mesi[kd].extra += x;
    } else if (k === k0) s.impostazioni.saldoIniziale += x;
    else s.mesi[k].extra += x;
  }
  for (const k of Object.keys(s.mesi)) if (meseVuoto(s.mesi[k])) delete s.mesi[k];
}

// ---------- Lettura di un backup (anche delle versioni precedenti dell'app Android) ----------

const num = (x, d = 0) => (typeof x === 'number' && isFinite(x) ? x : d);

export function normalizza(o) {
  if (!o || typeof o !== 'object' || !o.impostazioni || !o.saldoCorrente || !Array.isArray(o.voci) || !o.mesi) {
    throw new Error('File non valido');
  }
  const versione = num(o.versione, 1);
  const i = o.impostazioni;
  const inizioAnno = num(i.inizioAnno);
  const inizioMese = num(i.inizioMese, 1);
  const voci = o.voci.map((v) => {
    const tipo = v.tipo === 'EXTRA' ? 'EXTRA' : 'PERIODICO';
    let mesi = (v.mesi || []).map(String);
    let anno = v.anno != null ? num(v.anno) : null;
    // versione 1: le straordinarie non avevano un anno
    if (anno == null && tipo === 'EXTRA') anno = mesi.length ? Number([...mesi].sort()[0].slice(0, 4)) : inizioAnno;
    if (anno != null) mesi = mesi.filter((k) => k.startsWith(prefisso(anno)));
    const voce = { id: String(v.id), nome: String(v.nome), importo: num(v.importo), tipo, mesi: mesi.sort() };
    if (tipo === 'EXTRA') voce.anno = anno;
    // solo web app: periodica limitata ad alcuni anni
    if (tipo === 'PERIODICO' && Array.isArray(v.anni)) {
      voce.anni = [...new Set(v.anni.filter((y) => Number.isInteger(y)))].sort((a, b) => a - b);
    }
    return voce;
  });
  const salvadanai = Array.isArray(o.salvadanai)
    ? o.salvadanai.map((x) => {
      const sv = { id: String(x.id), nome: String(x.nome), frasi: Array.isArray(x.frasi) ? x.frasi : clona(FRASI_SALVADANAIO_PREDEFINITE) };
      if (x.obiettivo != null) sv.obiettivo = num(x.obiettivo);
      if (x.scadenza) sv.scadenza = String(x.scadenza);
      return sv;
    })
    : [{ id: 'papa', nome: 'Papà', frasi: clona(FRASI_SALVADANAIO_PREDEFINITE) },
      { id: 'diana', nome: 'Diana', frasi: clona(FRASI_SALVADANAIO_PREDEFINITE) }];
  // finanziamenti: elenco (web) oppure residuo iniziale + rata mese per mese (app Android / versioni precedenti)
  const conElenco = Array.isArray(o.finanziamenti);
  const finanziamenti = conElenco
    ? o.finanziamenti.map((f) => {
      const x = { id: String(f.id), nome: String(f.nome ?? ''), residuo: num(f.residuo), rata: num(f.rata) };
      if (typeof f.estinzione === 'string' && /^\d{4}-\d{2}$/.test(f.estinzione)) x.estinzione = f.estinzione;
      return x;
    })
    : [];
  const rateVecchie = [];
  const mesi = {};
  for (const [k, m] of Object.entries(o.mesi)) {
    const salv = { ...(m.salvadanai || {}) };
    if (versione < 2) {
      if (m.salvPapa != null) salv.papa = m.salvPapa;
      if (m.salvDiana != null) salv.diana = m.salvDiana;
    }
    const utileVecchio = versione < 3 ? m.utile : undefined;
    // file di backup: "extra" è nel mese chiuso (per l'app Android), il valore vero è extraPrecedente
    const nm = { extra: num(o.extraMesePrecedente === true && o.extraComeAndroid === true ? m.extraPrecedente : m.extra) };
    if (m.entrate != null) nm.entrate = m.entrate; else if (utileVecchio != null) nm.entrate = utileVecchio;
    // file di backup: in "spese" ci sono anche le rate (per l'app Android), il valore vero è speseSenzaRate
    const spese = o.rateInUtile === true && o.speseComprendonoRate === true ? m.speseSenzaRate : m.spese;
    if (spese != null) nm.spese = spese; else if (utileVecchio != null) nm.spese = 0;
    if (!conElenco && m.rata != null) rateVecchie.push([k, num(m.rata)]);
    if (conElenco && m.rate && typeof m.rate === 'object') {
      const r = Object.fromEntries(Object.entries(m.rate).filter(([, x]) => typeof x === 'number' && isFinite(x)));
      if (Object.keys(r).length) nm.rate = r;
    }
    if (Object.keys(salv).length) nm.salvadanai = salv;
    mesi[k] = nm;
  }
  if (!conElenco && (num(i.residuoIniziale) > 0 || rateVecchie.some(([, x]) => x))) {
    const kInizio = chiave(inizioAnno, inizioMese);
    rateVecchie.sort(([a], [b]) => (a < b ? -1 : 1));
    const f = { id: 'f1', nome: 'Finanziamento', residuo: num(i.residuoIniziale), rata: 0 };
    for (const [k, x] of rateVecchie) {
      if (k <= kInizio) f.rata = x;
      else mesi[k].rate = { f1: x };
    }
    finanziamenti.push(f);
  }
  for (const k of Object.keys(mesi)) if (meseVuoto(mesi[k])) delete mesi[k];
  const c = o.saldoCorrente;
  const s = {
    versione: VERSIONE_DATI,
    impostazioni: {
      inizioAnno, inizioMese, fineAnno: num(i.fineAnno, inizioAnno),
      saldoIniziale: num(i.saldoIniziale),
      // carte: elenco (web app); l'app Android ha solo il plafond totale
      ...conCarte(carteDaTotale(num(i.plafondCarte),
        Array.isArray(i.carte) ? i.carte.filter((x) => x && typeof x === 'object').map((x, j) => ({
          id: String(x.id ?? `k${j + 1}`), nome: String(x.nome ?? `Carta ${j + 1}`), plafond: num(x.plafond),
        })) : null)),
      frasi: Array.isArray(i.frasi) ? i.frasi : clona(FRASI_PREDEFINITE),
      // non esistono nell'app Android né nei backup precedenti: si parte dalle predefinite
      frasiMinimo: Array.isArray(i.frasiMinimo) ? i.frasiMinimo : clona(FRASI_MINIMO_PREDEFINITE),
      frasiMassimo: Array.isArray(i.frasiMassimo) ? i.frasiMassimo : clona(FRASI_MASSIMO_PREDEFINITE),
    },
    saldoCorrente: {
      saldo: num(c.saldo), residuoCarte: num(c.residuoCarte),
      // backup precedenti e app Android: Non accreditato / Non addebitato diventano una voce di Crediti / Debiti
      // (buoni pasto e welfare non esistono più e vengono ignorati)
      crediti: Array.isArray(c.crediti) ? normalizzaVociCD(c.crediti, 'c')
        : (num(c.nonAccreditato) ? [{ id: 'c1', importo: num(c.nonAccreditato), nota: 'Non accreditato' }] : []),
      debiti: Array.isArray(c.debiti) ? normalizzaVociCD(c.debiti, 'd')
        : (num(c.nonAddebitato) ? [{ id: 'd1', importo: num(c.nonAddebitato), nota: 'Non addebitato' }] : []),
    },
    voci, finanziamenti, salvadanai, mesi,
    rateInUtile: true,
    extraMesePrecedente: true,
  };
  if (o.ultimoMeseAperto) s.ultimoMeseAperto = String(o.ultimoMeseAperto);
  if (o.extraMesePrecedente !== true) spostaExtra(s);
  if (o.rateInUtile !== true) return separaRate(s);
  if (o.rateDaConfermare && typeof o.rateDaConfermare === 'object') s.rateDaConfermare = clona(o.rateDaConfermare);
  return s;
}

/**
 * Stato da scrivere nel file di backup. Oltre all'elenco dei finanziamenti contiene anche i campi
 * dell'app Android (residuo iniziale totale e rata totale mese per mese), così l'app Android calcola
 * lo stesso residuo; allo stesso modo contiene i totali di Crediti e Debiti come Non accreditato /
 * Non addebitato. Nell'app Android le Spese fisse comprendono le rate: con dei finanziamenti "spese" è
 * la somma delle due cose e il valore della web app va in speseSenzaRate. Anche l'Extra mese precedente
 * nell'app Android sta nel mese chiuso: lì va in "extra" e il valore della web app è in extraPrecedente. Rileggendo il file qui valgono gli elenchi e quei campi vengono ignorati.
 */
export function perBackup(s) {
  const n = clona(s);
  const righe = proiezione(s);
  n.impostazioni.residuoIniziale = (s.finanziamenti || []).reduce((a, f) => a + Math.max(0, f.residuo || 0), 0);
  n.rateInUtile = true;
  n.extraMesePrecedente = true;
  n.extraComeAndroid = true;
  for (const m of Object.values(n.mesi)) m.extra = 0;
  for (const [k, m] of Object.entries(s.mesi)) {
    if (!m.extra) continue;
    n.mesi[k].extraPrecedente = m.extra;
    if (!righe.length || k <= righe[0].chiave) continue;
    const prec = daIndice(indice(parseChiave(k)) - 1);
    const kp = chiave(prec.y, prec.m);
    n.mesi[kp] = { ...n.mesi[kp], extra: m.extra };
  }
  const conRate = (s.finanziamenti || []).length > 0;
  if (conRate) {
    n.speseComprendonoRate = true;
    for (const m of Object.values(n.mesi)) if (m.spese != null) m.speseSenzaRate = m.spese;
  }
  let prima = null;
  let spesePrima = null;
  for (const r of righe) {
    const tot = r.rata + r.estinzione;
    if (tot !== prima) {
      n.mesi[r.chiave] = { extra: 0, ...n.mesi[r.chiave], rata: tot };
      prima = tot;
    }
    const spese = centesimi(r.spese + tot);
    if (conRate && (spese !== spesePrima || n.mesi[r.chiave]?.spese != null)) {
      n.mesi[r.chiave] = { extra: 0, ...n.mesi[r.chiave], spese };
      spesePrima = spese;
    }
  }
  // l'app Android non ha gli elenchi di Crediti e Debiti: legge i totali come Non accreditato / Non addebitato
  n.saldoCorrente.nonAccreditato = totaleVoci(s.saldoCorrente.crediti);
  n.saldoCorrente.nonAddebitato = totaleVoci(s.saldoCorrente.debiti);
  n.saldoCorrente.buoniResidui = 0;
  n.saldoCorrente.welfare = 0;
  return n;
}
