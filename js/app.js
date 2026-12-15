// Portafoglio – web app. Stesse funzioni dell'app Android 1.5.1, più backup automatico ed export Excel.
import * as M from './model.js';
import { esportaXlsx } from './esporta.js';
import { avviaGuidata } from './guidata.js';
import { salvaFile } from './salvataggio.js';
import { eseguiBackupAuto, fileSupportato, leggiCopia, scegliFile } from './backupauto.js';
import { INFO } from './info.js';
import { COLORI, graficoBarre, graficoLinee } from './grafici.js';
import {
  ICONE, NOMI_MESI, NOMI_MESI_LUNGHI, apriInfo, apriModale, avviso, campo, campoTesto, classeImporto,
  collegaEditorFrasi, conferma, editorFrasi, esc, euro, numero, parseNumero, riga, rigaValore,
  sezione,
} from './ui.js';

export const VERSIONE_APP = '1.6.0';
const CHIAVE_STATO = 'portafoglio.stato';
const CHIAVE_BACKUP = 'portafoglio.ultimoBackup';

// ---------- Stato ----------

const oggi = () => M.oggiYM();
const meseTxt = (ym) => `${NOMI_MESI_LUNGHI[ym.m - 1]} ${ym.y}`;

function carica() {
  let testo = null;
  try {
    testo = localStorage.getItem(CHIAVE_STATO);
    if (testo) return M.normalizza(JSON.parse(testo));
  } catch (e) {
    // dati illeggibili: li conservo a parte invece di perderli
    try { if (testo) localStorage.setItem(`${CHIAVE_STATO}.illeggibile.${Date.now()}`, testo); } catch (_) { /* spazio esaurito */ }
  }
  // primo avvio: nessun dato, parte la compilazione guidata
  return M.vuoto(oggi());
}

let stato = carica();
let righe = M.proiezione(stato);
const ui = {
  pagina: 'home',
  anno: { proiezione: null, voci: null, salvadanai: null },
  tipoVoci: 'PERIODICO',
  chiusura: null,
  // mesi aperti nella Proiezione: all'apertura della scheda sono tutti chiusi
  mesiAperti: new Set(),
  // schede espandibili aperte (salvadanai, sezioni di Obiettivi): all'avvio sono tutte chiuse
  aperte: new Set(),
};

const espandi = (chiave, riassunto = '') => ({ chiave, aperta: ui.aperte.has(chiave), riassunto });
const nFrasi = (frasi) => { const n = (frasi || []).length; return `${n} ${n === 1 ? 'frase' : 'frasi'}`; };

function salva() {
  try {
    localStorage.setItem(CHIAVE_STATO, JSON.stringify(stato));
  } catch (e) {
    avviso('Impossibile salvare: memoria del browser piena. Esporta un backup.');
  }
}

function aggiorna(nuovo, ridisegna = true) {
  stato = nuovo;
  righe = M.proiezione(stato);
  salva();
  if (ridisegna) render();
}

function controllaCambioMese() {
  const { stato: nuovo, chiusura } = M.aperturaApp(stato, oggi());
  if (nuovo !== stato) aggiorna(nuovo, false);
  if (chiusura) ui.chiusura = chiusura;
}

const anniProiezione = () => {
  const a = [];
  for (let y = stato.impostazioni.inizioAnno; y <= stato.impostazioni.fineAnno; y++) a.push(y);
  return a;
};

// ---------- Struttura ----------

const PAGINE = {
  home: { titolo: 'Portafoglio', nav: 'Home', icona: ICONE.home, info: 'home', disegna: paginaHome },
  proiezione: { titolo: 'Proiezione', nav: 'Proiezione', icona: ICONE.calendario, info: 'proiezione', disegna: paginaProiezione },
  salvadanai: { titolo: 'Salvadanai', nav: 'Salvadanai', icona: ICONE.salvadanaio, info: 'salvadanai', disegna: paginaSalvadanai },
  obiettivi: { titolo: 'Obiettivi', nav: 'Obiettivi', icona: ICONE.obiettivi, info: 'obiettivi', disegna: paginaObiettivi },
  impostazioni: { titolo: 'Impostazioni', nav: 'Impostazioni', icona: ICONE.impostazioni, info: 'impostazioni', disegna: paginaImpostazioni },
  // sotto-pagina di Impostazioni: non è nella barra in basso e ha il pulsante Indietro
  voci: { titolo: 'Voci', genitore: 'impostazioni', info: 'voci', disegna: paginaVoci },
};

const vista = document.getElementById('vista');

function render() {
  // conserva lo scorrimento della pagina e dell'anno visualizzato
  const scorrimenti = {};
  vista.querySelectorAll('.pagina-anno').forEach((p) => { scorrimenti[p.dataset.anno] = p.scrollTop; });
  const scrollVista = vista.scrollTop;

  const p = PAGINE[ui.pagina];
  document.getElementById('titolo').textContent = p.titolo;
  document.getElementById('info-pagina').dataset.info = p.info;
  const inNavbar = p.genitore || ui.pagina;
  document.querySelectorAll('.navbar button').forEach((b) => b.classList.toggle('attiva', b.dataset.pagina === inNavbar));
  const indietro = document.getElementById('indietro');
  indietro.hidden = !p.genitore;
  if (p.genitore) {
    indietro.dataset.pagina = p.genitore;
    indietro.setAttribute('aria-label', `Indietro: ${PAGINE[p.genitore].titolo}`);
  }
  vista.className = '';
  vista.innerHTML = p.disegna();
  dopoRender[ui.pagina]?.();

  vista.querySelectorAll('.pagina-anno').forEach((pa) => {
    if (scorrimenti[pa.dataset.anno] != null) pa.scrollTop = scorrimenti[pa.dataset.anno];
  });
  vista.scrollTop = scrollVista;
}

function vaiA(pagina) {
  if (ui.pagina === pagina) return;
  ui.pagina = pagina;
  if (pagina === 'proiezione') ui.mesiAperti = new Set();
  vista.scrollTop = 0;
  vista.innerHTML = '';
  render();
}

// ---------- Pager degli anni (swipe orizzontale) ----------

function pagerAnni(id, contenuto, sopra = '') {
  const anni = anniProiezione();
  if (!anni.length) return '<p class="vuoto">Nessun anno nella proiezione: controlla le Impostazioni.</p>';
  if (!anni.includes(ui.anno[id])) ui.anno[id] = anni.includes(oggi().y) ? oggi().y : anni[0];
  vista.classList.add('con-pager');
  return `${sopra}<div class="schede-anni" role="tablist">${anni.map((a) =>
    `<button type="button" role="tab" data-vai-anno="${a}" class="${a === ui.anno[id] ? 'attiva' : ''}">${a}</button>`).join('')}</div>
    <div class="pager" data-pager="${id}">${anni.map((a) => `<div class="pagina-anno" data-anno="${a}">${contenuto(a)}</div>`).join('')}</div>`;
}

function collegaPager(id) {
  const pager = vista.querySelector(`[data-pager="${id}"]`);
  if (!pager) return;
  const anni = anniProiezione();
  const tabs = vista.querySelectorAll('[data-vai-anno]');
  const evidenziaTab = (anno) => {
    tabs.forEach((t) => {
      const on = Number(t.dataset.vaiAnno) === anno;
      t.classList.toggle('attiva', on);
      if (on) t.scrollIntoView({ block: 'nearest', inline: 'center' });
    });
  };
  pager.scrollLeft = anni.indexOf(ui.anno[id]) * pager.clientWidth;
  let timer = null;
  pager.addEventListener('scroll', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const i = Math.round(pager.scrollLeft / Math.max(1, pager.clientWidth));
      const anno = anni[Math.max(0, Math.min(anni.length - 1, i))];
      if (anno !== ui.anno[id]) {
        ui.anno[id] = anno;
        evidenziaTab(anno);
      }
    }, 80);
  });
  tabs.forEach((t) => t.addEventListener('click', () => {
    const anno = Number(t.dataset.vaiAnno);
    ui.anno[id] = anno;
    evidenziaTab(anno);
    pager.scrollTo({ left: anni.indexOf(anno) * pager.clientWidth, behavior: 'smooth' });
  }));
  // dopo una rotazione dello schermo resta sull'anno giusto
  new ResizeObserver(() => { pager.scrollLeft = anni.indexOf(ui.anno[id]) * pager.clientWidth; }).observe(pager);
}

// ---------- HOME ----------

function avanzamentoHtml(sv, a, conNome = true) {
  let scad = '';
  if (sv.scadenza) {
    const p = M.parseChiave(sv.scadenza);
    scad = ` · entro ${NOMI_MESI[p.m - 1].toLowerCase()} ${p.y}`;
  }
  const pct = Math.max(0, Math.min(100, a.percentuale));
  let quota = '';
  if (a.mancante > 0 && a.quotaMensile != null) quota = `<p class="calc piccolo">Da mettere da parte: ${euro(a.quotaMensile)} al mese</p>`;
  else if (a.mancante > 0 && a.mesiRimanenti === 0) quota = '<p class="errore piccolo">Scadenza raggiunta: aggiorna l\'obiettivo o la scadenza.</p>';
  return `<div class="avanzamento">
    <div class="riga calcolata"><span>${conNome ? esc(sv.nome) : 'Obiettivo'}</span><span>${euro(a.saldo)} / ${euro(a.obiettivo)}</span></div>
    <div class="progresso" role="progressbar" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100"><div style="width:${pct}%"></div></div>
    <p class="calc piccolo">${Math.round(a.percentuale)}% raggiunto${a.mancante > 0 ? ` · mancano ${euro(a.mancante)}` : ''}${scad}</p>
    ${quota}${a.frase ? `<p class="frase-piccola">${esc(a.frase)}</p>` : ''}
  </div>`;
}

function homeTarget() {
  const r = M.riepilogo(stato, oggi(), righe);
  const frase = M.frasePer(r.disponibilita, stato.impostazioni.frasi);
  return `${rigaValore('Target saldo', r.target)}${rigaValore('Saldo disponibile', r.saldoDisponibile)}<hr>
    ${rigaValore('Disponibilità', r.disponibilita, { grande: true })}
    ${r.target == null ? '<p class="errore piccolo">Il mese corrente è fuori dal periodo della proiezione: controlla le Impostazioni.</p>'
    : frase ? `<p class="frase">${esc(frase)}</p>` : ''}`;
}

function homeCalcoli() {
  const r = M.riepilogo(stato, oggi(), righe);
  return `${rigaValore('Saldo netto', r.saldoNetto, { grande: true })}
    ${riga('Disponibilità carte (plafond)', stato.impostazioni.plafondCarte)}
    ${rigaValore('Spese carte attuali', r.speseCarte)}
    ${rigaValore('Saldo disponibile', r.saldoDisponibile, { grande: true })}
    ${r.target != null ? `<button type="button" class="btn btn-contorno pieno" data-azione="parametri" data-mese="${M.chiave(oggi().y, oggi().m)}">${ICONE.matita}Parametri del mese</button>` : ''}
    <p class="nota">I valori in grassetto sono calcolati automaticamente.</p>`;
}

const CD = {
  crediti: { titolo: 'Crediti', singolare: 'credito', totale: 'Crediti totali', prefisso: 'c', info: 'crediti' },
  debiti: { titolo: 'Debiti', singolare: 'debito', totale: 'Debiti totali', prefisso: 'd', info: 'debiti' },
};

const totaleCD = (tipo) => rigaValore(CD[tipo].totale, M.totaleVoci(stato.saldoCorrente[tipo]), { grande: true });

/** Sezione Crediti o Debiti della Home: una riga per voce (importo e commento), poi il totale. */
function sezioneCD(tipo) {
  const d = CD[tipo];
  const elenco = stato.saldoCorrente[tipo] || [];
  return sezione(d.titolo, `
    ${elenco.length ? `<div class="elenco-cd">${elenco.map((x) => `<div class="voce-cd">
      <input type="text" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(x.importo ? numero(x.importo) : '')}"
        data-cd="${tipo}" data-cd-id="${esc(x.id)}" data-cd-campo="importo" aria-label="Importo">
      <input type="text" autocomplete="off" maxlength="60" placeholder="Commento" value="${esc(x.nota)}"
        data-cd="${tipo}" data-cd-id="${esc(x.id)}" data-cd-campo="nota" aria-label="Commento">
      <button type="button" class="icona-btn" data-cd-elimina="${tipo}" data-cd-id="${esc(x.id)}" aria-label="Elimina ${d.singolare}">${ICONE.cestino}</button>
    </div>`).join('')}</div>` : `<p class="nota">Nessun ${d.singolare}.</p>`}
    <button type="button" class="btn btn-testo" data-cd-aggiungi="${tipo}">+ Aggiungi ${d.singolare}</button>
    <hr><div id="totale-${tipo}">${totaleCD(tipo)}</div>`, { info: d.info, id: `home-${tipo}`, espandibile: espandi(`home:${tipo}`, riassuntoHome[tipo]()) });
}

/** Riassunti delle schede comprimibili della Home (si vedono anche a scheda chiusa). */
const riassuntoHome = {
  salvadanai: () => {
    const n = stato.salvadanai.filter((sv) => sv.obiettivo > 0).length;
    return `${n} ${n === 1 ? 'obiettivo' : 'obiettivi'}`;
  },
  correnti: () => `Saldo ${euro(stato.saldoCorrente.saldo)} · residuo carte ${euro(stato.saldoCorrente.residuoCarte)}`,
  crediti: () => `Totale ${euro(M.totaleVoci(stato.saldoCorrente.crediti))}`,
  debiti: () => `Totale ${euro(M.totaleVoci(stato.saldoCorrente.debiti))}`,
  calcoli: () => `Saldo disponibile ${euro(M.riepilogo(stato, oggi(), righe).saldoDisponibile)}`,
};

function paginaHome() {
  const o = oggi();
  const c = stato.saldoCorrente;
  const ch = ui.chiusura;
  const avanz = stato.salvadanai.map((sv) => [sv, M.avanzamento(stato, righe, sv.id, o)]).filter(([, a]) => a);
  return `<div class="contenuto">
    <h2 class="mese-corrente">${meseTxt(o)}</h2>
    ${ch ? `<div class="banner"><strong>${meseTxt(ch.mese)} chiuso</strong>
      <p>La Disponibilità di fine mese (${euro(ch.importo)}) è stata riportata su Extra e la proiezione è stata ricalcolata.${ch.vociAggiunte ? ` ${ch.vociAggiunte === 1 ? 'La voce periodica o straordinaria di questo mese è stata aggiunta' : `Le ${ch.vociAggiunte} voci periodiche e straordinarie di questo mese sono state aggiunte`} a Crediti e Debiti.` : ''}${ch.carteAggiunte ? ` ${ch.carteAggiunte === 1 ? 'Il plafond della carta di credito è stato aggiunto' : `Il plafond delle ${ch.carteAggiunte} carte di credito è stato aggiunto`} ai Debiti.` : ''} Ora aggiorna i dati correnti.</p>
      <div class="destra"><button type="button" class="btn btn-testo" data-azione="nascondi-chiusura">OK</button></div></div>` : ''}
    ${sezione('Target del mese', homeTarget(), { evidenziata: true, info: 'targetMese', id: 'home-target' })}
    ${avanz.length ? sezione('Obiettivi dei salvadanai', avanz.map(([sv, a]) => avanzamentoHtml(sv, a)).join('<hr>'),
    { info: 'salvadanaiHome', espandibile: espandi('home:salvadanai', riassuntoHome.salvadanai()) }) : ''}
    ${sezione('Dati correnti (aggiornare manualmente)', `
      ${campo('Saldo corrente', c.saldo, 'data-corrente="saldo"')}
      ${campo('Residuo carte', c.residuoCarte, 'data-corrente="residuoCarte"', `Plafond carte: ${euro(stato.impostazioni.plafondCarte)}${(stato.impostazioni.carte || []).length > 1 ? ` (${stato.impostazioni.carte.length} carte)` : ''}`)}`,
    { info: 'datiCorrenti', id: 'home-correnti', espandibile: espandi('home:correnti', riassuntoHome.correnti()) })}
    ${sezioneCD('crediti')}
    ${sezioneCD('debiti')}
    ${sezione('Calcoli', homeCalcoli(), { info: 'calcoli', id: 'home-calcoli', espandibile: espandi('home:calcoli', riassuntoHome.calcoli()) })}
    <p class="nota centro">A inizio mese, alla prima apertura dell'app, la Disponibilità del mese appena finito viene riportata automaticamente su Extra.</p>
  </div>`;
}

function collegaHome() {
  // aggiorna solo i valori calcolati, senza toccare il campo in cui si sta scrivendo
  const ricalcola = () => {
    vista.querySelector('#home-target .scheda-corpo').innerHTML = homeTarget();
    vista.querySelector('#home-calcoli .scheda-corpo').innerHTML = homeCalcoli();
    for (const tipo of Object.keys(CD)) vista.querySelector(`#totale-${tipo}`).innerHTML = totaleCD(tipo);
    // riassunti delle schede comprimibili
    for (const k of ['correnti', 'crediti', 'debiti', 'calcoli']) {
      const el = vista.querySelector(`#home-${k} .toggle-testi small`);
      if (el) el.textContent = riassuntoHome[k]();
    }
  };
  vista.querySelectorAll('[data-corrente]').forEach((inp) => inp.addEventListener('input', () => {
    const v = inp.value.trim() === '' ? 0 : parseNumero(inp.value);
    if (v == null) return;
    stato = { ...stato, saldoCorrente: { ...stato.saldoCorrente, [inp.dataset.corrente]: v } };
    salva();
    ricalcola();
  }));
  vista.querySelectorAll('[data-cd]').forEach((inp) => inp.addEventListener('input', () => {
    const { cd: tipo, cdId: id, cdCampo: campoCD } = inp.dataset;
    let v = inp.value;
    if (campoCD === 'importo') {
      v = v.trim() === '' ? 0 : parseNumero(v);
      if (v == null) return;
    }
    const elenco = stato.saldoCorrente[tipo].map((x) => (x.id === id ? { ...x, [campoCD]: v } : x));
    stato = { ...stato, saldoCorrente: { ...stato.saldoCorrente, [tipo]: elenco } };
    salva();
    if (campoCD === 'importo') ricalcola();
  }));
}

/** Aggiunge o elimina una voce di Crediti / Debiti (la pagina si ridisegna). */
function cambiaCD(tipo, fn) {
  aggiorna({ ...stato, saldoCorrente: { ...stato.saldoCorrente, [tipo]: fn(stato.saldoCorrente[tipo] || []) } });
}

// ---------- PROIEZIONE ----------

const piccola = (etichetta, v, calcolato = false) => riga(etichetta, v, calcolato);
const finanziamenti = () => stato.finanziamenti || [];

/** Riga Extra (voci straordinarie) o Periodico della scheda del mese: toccandola si apre l'elenco delle voci. */
const rigaVoci = (etichetta, v, k, tipo) =>
  `<button type="button" class="riga calcolata riga-tocca" data-voci-mese="${k}" data-voci-tipo="${tipo}"
    aria-label="${esc(etichetta)}: mostra le singole voci"><span>${esc(etichetta)}${ICONE.destra}</span><span class="${classeImporto(v)}">${euro(v)}</span></button>`;

/** Sottofinestra con le singole voci periodiche o straordinarie di un mese. */
function dialogoVociMese(k, tipo) {
  const ym = M.parseChiave(k);
  const r = righe.find((x) => x.chiave === k);
  const voci = M.vociDelMese(stato, ym, tipo).filter((v) => v.importo);
  const periodiche = tipo === 'PERIODICO';
  const totale = r ? (periodiche ? r.periodico : r.extraVoci) : voci.reduce((a, v) => a + v.importo, 0);
  apriModale({
    titolo: `${periodiche ? 'Voci periodiche' : 'Voci straordinarie'} – ${meseTxt(ym)}`,
    corpo: `${voci.length ? voci.map((v) => riga(v.nome || '(senza nome)', v.importo)).join('')
      : '<p class="nota">Nessuna voce in questo mese.</p>'}
      <hr>${rigaValore(periodiche ? 'Periodico' : 'Extra (voci straordinarie)', totale, { grande: true })}
      <p class="nota">Le voci si modificano nella scheda Voci.</p>`,
    azioni: [{ testo: 'Chiudi', tipo: 'testo' }],
  });
}

function righeFinanziamenti(r) {
  const fin = finanziamenti();
  if (fin.length <= 1) {
    return `${piccola('Residuo finanziamenti', r.residuoFinanziamenti, true)}`;
  }
  return `${fin.map((f) => `${piccola(`Rata ${f.nome}`, r.finanziamenti[f.id]?.rata ?? 0)}${piccola(`Residuo ${f.nome}`, r.finanziamenti[f.id]?.residuo ?? 0, true)}`).join('')}
    ${piccola('Residuo finanziamenti (totale)', r.residuoFinanziamenti, true)}`;
}

function cardMese(r, est, mm) {
  const attuale = M.stessoMese(r.ym, oggi());
  const eMin = mm?.minimo.chiave === r.chiave;
  const eMax = mm?.massimo.chiave === r.chiave && !eMin;
  const aperto = ui.mesiAperti.has(r.chiave);
  const salv = stato.salvadanai.map((sv) => {
    const v = r.salvadanai[sv.id] ?? 0;
    return v ? piccola(`Salvadanaio ${sv.nome}`, v) : '';
  }).join('');
  const qui = est.filter((e) => e.chiave === r.chiave);
  return `<section class="scheda mese${attuale ? ' attuale' : ''}${aperto ? ' aperta' : ''}${eMin ? ' estremo-min' : ''}${eMax ? ' estremo-max' : ''}" data-card-mese="${r.chiave}">
    <button type="button" class="mese-testa" data-espandi-mese="${r.chiave}" aria-expanded="${aperto}">
      <span class="mese-nome">${meseTxt(r.ym)}${attuale ? '<small>mese corrente</small>' : ''}</span>
      <span class="mese-saldo"><small>Saldo contabile previsto</small><strong class="${classeImporto(r.saldoContabile)}">${euro(r.saldoContabile)}</strong></span>
      <span class="freccia">${ICONE.giu}</span>
    </button>
    ${eMin ? '<p class="badge-estremo min">▼ Minimo della proiezione</p>' : ''}${eMax ? '<p class="badge-estremo max">▲ Massimo della proiezione</p>' : ''}
    ${finanziamenti().filter((f) => r.finanziamenti[f.id]?.estinzione).map((f) => `<p class="badge-estinzione">Estinto ${esc(f.nome)}: ${euro(r.finanziamenti[f.id].estinzione)}</p>`).join('')}
    ${qui.filter((e) => !finanziamenti().find((f) => f.id === e.id)?.estinzione).map((e) => `<p class="badge-estinzione">${est.indexOf(e) + 1} · Puoi estinguere ${esc(e.nome)} con ${euro(e.importo)}</p>`).join('')}
    <div class="mese-dettagli"${aperto ? '' : ' hidden'}>
    ${piccola('Entrate nette', r.entrate)}${piccola('Spese fisse', -r.spese)}${finanziamenti().length ? piccola('Rate finanziamenti', -r.rata) : ''}
    ${piccola(finanziamenti().length ? 'Utile (entrate − spese − rate)' : 'Utile (entrate − spese)', r.utile, true)}
    ${r.extraManuale ? piccola('Extra (Disponibilità riportata)', r.extraManuale) : ''}
    ${r.extraVoci ? rigaVoci('Extra (voci straordinarie)', r.extraVoci, r.chiave, 'EXTRA') : ''}
    ${r.periodico ? rigaVoci('Periodico', r.periodico, r.chiave, 'PERIODICO') : ''}
    ${r.estinzione ? piccola('Estinzione finanziamenti', -r.estinzione, true) : ''}
<hr>
    ${salv}${stato.salvadanai.length ? piccola('Totale salvadanai', r.totaleSalvadanai, true) : ''}
    ${righeFinanziamenti(r)}<hr>
    ${piccola('Saldo contabile', r.saldoContabile, true)}
    ${piccola('Saldo al netto dei salvadanai', r.saldoAlNettoSalvadanai, true)}
    ${piccola('Saldo al netto dei finanziamenti', r.saldoNettoFinanziamenti, true)}
    ${rigaValore('Saldo netto totale', r.saldoNettoTotale, { grande: true })}
    <button type="button" class="btn btn-contorno pieno" data-azione="parametri" data-mese="${r.chiave}">${ICONE.matita}Parametri del mese</button>
    </div>
  </section>`;
}

/**
 * Elenco sotto il grafico Andamento: quando si può estinguere ogni finanziamento,
 * con il pulsante che ricalcola la proiezione con l'estinzione in quel mese.
 */
function elencoEstinzioni(est) {
  if (!est.length && !finanziamenti().some((f) => f.estinzione)) return '';
  const mese = (ym) => `${NOMI_MESI_LUNGHI[ym.m - 1].toLowerCase()} ${ym.y}`;
  const meseK = (k) => mese(M.parseChiave(k));
  const attivo = (id) => finanziamenti().find((f) => f.id === id)?.estinzione;
  const pulsante = (e) => {
    const k = attivo(e.id);
    if (k) {
      return `<button type="button" class="btn-estingui on" data-estingui="${esc(e.id)}" aria-pressed="true"
        aria-label="Togli l'estinzione di ${esc(e.nome)} dalla proiezione">✓ Estinto</button>`;
    }
    return e.indice == null ? '' : `<button type="button" class="btn-estingui" data-estingui="${esc(e.id)}" data-mese="${e.chiave}" aria-pressed="false"
      aria-label="Ricalcola la proiezione estinguendo ${esc(e.nome)} a ${mese(e.ym)}">Estingui</button>`;
  };
  const sposta = (e) => {
    const k = attivo(e.id);
    if (!k || e.indice == null || k === e.chiave) return '';
    return `<br><small>Nella proiezione è estinto a ${meseK(k)}. <button type="button" class="btn-estingui piccolo-btn" data-estingui="${esc(e.id)}" data-mese="${e.chiave}" data-sposta>Sposta a ${mese(e.ym)}</button></small>`;
  };
  const dettaglio = (e) => {
    if (e.indice != null) return `da ${mese(e.ym)} con ${euro(e.importo)}`;
    if (attivo(e.id)) return `estinto a ${meseK(attivo(e.id))}; con i dati attuali non si potrebbe senza andare in negativo`;
    return `non si può estinguere prima senza andare in negativo${e.fineNaturale != null ? `; finisce da solo a ${mese(righe[e.fineNaturale].ym)}` : ''}`;
  };
  // finanziamenti estinti che non compaiono più nell'elenco (es. estinzione in un mese passato)
  const altri = finanziamenti().filter((f) => f.estinzione && !est.some((e) => e.id === f.id))
    .map((f) => ({ id: f.id, nome: f.nome, indice: null }));
  const voci = [...est, ...altri];
  return `<div class="estinzioni"><p class="etichetta">Estinzione dei finanziamenti (dal residuo più basso)</p>
    ${voci.map((e, i) => `<p class="voce-estinzione"><span class="marcatore fermo${e.indice == null ? ' spento-m' : ''}">${e.indice == null ? '–' : i + 1}</span>
      <span><strong>${esc(e.nome)}</strong>: ${dettaglio(e)}${sposta(e)}</span>${pulsante(e)}</p>`).join('')}
    <p class="nota">Il primo mese da cui, pagando il residuo, il Saldo contabile non va mai sotto zero fino alla fine della proiezione (contando che dopo non paghi più la rata). "Estingui" ricalcola la proiezione con il residuo pagato in quel mese; toccalo di nuovo per tornare indietro.</p></div>`;
}

function paginaProiezione() {
  const est = M.estinzioni(stato, righe, oggi());
  // con estinzioni attive si mostra anche il saldo di prima, tratteggiato
  const base = finanziamenti().some((f) => f.estinzione) ? M.proiezione(M.senzaEstinzioni(stato)) : null;
  const mm = M.minimoMassimo(righe);
  const marcatori = est.filter((e) => e.indice != null)
    .map((e) => ({ indice: e.indice, etichetta: String(est.indexOf(e) + 1), titolo: `${e.nome}: ${meseTxt(e.ym)}` }));
  // minimo e massimo del Saldo contabile su tutto il periodo (se la proiezione non è piatta)
  if (mm && mm.minimo.valore !== mm.massimo.valore) {
    marcatori.push(
      { indice: mm.minimo.indice, etichetta: 'Min', classe: 'min', titolo: `Minimo: ${euro(mm.minimo.valore)} a ${meseTxt(mm.minimo.ym)}` },
      { indice: mm.massimo.indice, etichetta: 'Max', classe: 'max', titolo: `Massimo: ${euro(mm.massimo.valore)} a ${meseTxt(mm.massimo.ym)}` },
    );
  }
  return pagerAnni('proiezione', (anno) => {
    const delAnno = righe.filter((r) => r.ym.y === anno);
    const i0 = righe.findIndex((r) => r.ym.y === anno);
    const i1 = righe.length - 1 - [...righe].reverse().findIndex((r) => r.ym.y === anno);
    const mesi = NOMI_MESI.map((_, i) => delAnno.find((r) => r.ym.m === i + 1));
    const ultimo = delAnno[delAnno.length - 1];
    return `<div class="contenuto">
      ${graficoLinee('Andamento', [
        { nome: finanziamenti().some((f) => f.estinzione) ? 'Saldo contabile con le estinzioni' : 'Saldo contabile', colore: COLORI.contabile, valori: righe.map((r) => r.saldoContabile) },
        ...(base ? [{ nome: 'Senza estinzioni', colore: 'var(--testo-2)', tratteggio: true, valori: base.map((r) => r.saldoContabile) }] : []),
      ], [i0, i1], `Tutto il periodo, ${anno} evidenziato`, marcatori, elencoEstinzioni(est))}
      ${schedaMinimoMassimo(mm)}
      ${graficoBarre('Extra di fine mese', NOMI_MESI.map((m) => m[0]), [
        { nome: 'Disponibilità riportate / extra manuali', colore: COLORI.delta, valori: mesi.map((r) => r?.extraManuale ?? 0) },
        { nome: 'Voci straordinarie', colore: COLORI.straordinarie, valori: mesi.map((r) => r?.extraVoci ?? 0) },
      ], `Totale anno: ${euro(delAnno.reduce((a, r) => a + r.extra, 0))}`)}
      ${ultimo ? sezione(`Fine ${anno}`, `${rigaValore('Saldo contabile', ultimo.saldoContabile, { grande: true })}
        ${rigaValore('Saldo al netto dei salvadanai', ultimo.saldoAlNettoSalvadanai)}
        ${rigaValore('Saldo al netto dei finanziamenti', ultimo.saldoNettoFinanziamenti)}
        ${rigaValore('Saldo netto totale', ultimo.saldoNettoTotale, { grande: true })}`, { info: 'proiezione' }) : ''}
      ${delAnno.map((r) => cardMese(r, est, mm)).join('')}
    </div>`;
  });
}

/** Minimo e massimo del Saldo contabile su tutto il periodo, con le frasi impostate in Obiettivi. */
function schedaMinimoMassimo(mm) {
  if (!mm) return '';
  const i = stato.impostazioni;
  const punto = (tipo, p, frasi) => {
    const frase = M.frasePer(p.valore, frasi);
    return `<button type="button" class="estremo ${tipo}" data-vai-mese="${p.chiave}" aria-label="Vai a ${meseTxt(p.ym)}">
      <span class="estremo-testa"><span class="estremo-etichetta">${tipo === 'min' ? '▼ Minimo' : '▲ Massimo'}<small>${meseTxt(p.ym)}</small></span>
        <strong class="${classeImporto(p.valore)}">${euro(p.valore)}</strong></span>
      ${frase ? `<span class="frase-piccola">${esc(frase)}</span>` : ''}</button>`;
  };
  return sezione('Minimo e massimo della proiezione', `
    ${punto('min', mm.minimo, i.frasiMinimo || M.FRASI_MINIMO_PREDEFINITE)}
    ${punto('max', mm.massimo, i.frasiMassimo || M.FRASI_MASSIMO_PREDEFINITE)}
    <p class="nota">Saldo contabile più basso e più alto di tutto il periodo. Tocca per andare al mese; le frasi si impostano nella scheda Obiettivi.</p>`,
  { info: 'minMax' });
}

/** Apre la Proiezione sull'anno e sul mese indicati (dal minimo / massimo). */
function vaiAMese(k) {
  const ym = M.parseChiave(k);
  ui.anno.proiezione = ym.y;
  ui.mesiAperti.add(k);
  render();
  const card = vista.querySelector(`.pagina-anno[data-anno="${ym.y}"] [data-card-mese="${k}"]`);
  card?.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'smooth' });
}

const UTILE = 'Utile = Entrate nette − Spese fisse − Rate';

/** Finestra "Parametri del mese". */
function dialogoMese(k) {
  const ym = M.parseChiave(k);
  const r = righe.find((x) => x.chiave === k);
  if (!r) return;
  const input = stato.mesi[k] || {};
  const ultimoMese = righe[righe.length - 1].chiave === k;
  const { el, chiudi } = apriModale({
    titolo: `Parametri del mese – ${meseTxt(ym)}`,
    info: 'proiezione',
    corpo: `<p class="nota">Entrate, Spese e Rata valgono anche per i mesi seguenti.</p>
      ${campo('Entrate nette', r.entrate, 'data-m="entrate"')}
      ${campo('Spese fisse', r.spese, 'data-m="spese"', 'Senza le rate di mutui e finanziamenti: si contano a parte')}
      ${finanziamenti().length ? `<h4>Rate dei finanziamenti</h4>${finanziamenti().map((f) => campo(`Rata ${f.nome}`,
        r.finanziamenti[f.id]?.rataImpostata ?? 0, `data-rata="${esc(f.id)}"`,
        `Vale anche per i mesi seguenti · residuo a fine mese ${euro(r.finanziamenti[f.id]?.residuo ?? 0)}`)).join('')}`
    : '<p class="nota">Nessun finanziamento: si aggiungono in Impostazioni → Finanziamenti.</p>'}
      <div id="utile-live">${rigaValore(UTILE, r.utile, { grande: true })}</div>
      <p class="nota">I salvadanai si modificano nella scheda Salvadanai.</p>`,
    azioni: [
      { testo: 'Annulla' },
      { testo: 'Salva', tipo: 'primario', onClick: () => salvaDialogo() },
    ],
  });
  const valore = (inp) => (inp.value.trim() === '' ? 0 : parseNumero(inp.value));
  const leggi = (c) => valore(el.querySelector(`[data-m="${c}"]`));
  el.addEventListener('input', () => {
    const e = leggi('entrate'); const s = leggi('spese');
    // di ogni rata si paga al massimo il residuo
    const rate = [...el.querySelectorAll('[data-rata]')].map((inp) => {
      const v = valore(inp);
      return v == null ? null : Math.min(Math.abs(v), r.finanziamenti[inp.dataset.rata]?.residuoPrima ?? 0);
    });
    if (e != null && s != null && !rate.includes(null)) {
      el.querySelector('#utile-live').innerHTML = rigaValore(UTILE, e - s - rate.reduce((a, x) => a + x, 0), { grande: true });
    }
  });
  function salvaDialogo() {
    const v = Object.fromEntries(['entrate', 'spese'].map((c) => [c, leggi(c)]));
    const rate = Object.fromEntries([...el.querySelectorAll('[data-rata]')].map((inp) => [inp.dataset.rata, valore(inp)]));
    if ([...Object.values(v), ...Object.values(rate)].some((x) => x == null)) { avviso('Controlla i numeri inseriti.'); return; }
    for (const id of Object.keys(rate)) rate[id] = Math.abs(rate[id]);
    const cambi = {};
    for (const c of ['entrate', 'spese']) if (v[c] !== r[c]) cambi[c] = v[c];
    const applica = (modo) => { aggiorna(M.salvaMese(stato, ym, undefined, rate, cambi, modo)); chiudi(); };
    if (!Object.keys(cambi).length || ultimoMese) { applica('FINO_PROSSIMA'); return; }
    const nomi = { entrate: 'Entrate nette', spese: 'Spese fisse' };
    const scelta = (modo, titolo, testo) => `<button type="button" class="scelta" data-modo="${modo}"><strong>${titolo}</strong><span>${testo}</span></button>`;
    const d = apriModale({
      titolo: 'Applicare ai mesi successivi?',
      info: 'meseApplica',
      corpo: `<p>Hai modificato ${Object.keys(cambi).map((c) => nomi[c]).join(', ')} di ${meseTxt(ym)}.</p>
        ${scelta('SOLO_MESE', 'Solo a questo mese', 'I mesi seguenti mantengono i valori che avevano.')}
        ${scelta('FINO_PROSSIMA', 'Ai mesi successivi, fino alla prossima modifica', 'Si ferma al primo mese in cui il valore era già stato cambiato.')}
        ${scelta('TUTTI', 'A tutti i mesi successivi', 'Sovrascrive anche le modifiche già previste nei mesi futuri.')}`,
      azioni: [{ testo: 'Indietro' }],
    });
    d.el.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => { d.chiudi(); applica(b.dataset.modo); }));
  }
}

// ---------- VOCI ----------

function grigliaMesi(voce, anno, attr) {
  return `<div class="griglia-mesi">${NOMI_MESI.map((n, i) => {
    const on = voce.mesi.includes(M.chiave(anno, i + 1));
    return `<button type="button" class="${on ? 'on' : ''}" ${attr}="${i + 1}" aria-pressed="${on}" aria-label="${NOMI_MESI_LUNGHI[i]} ${anno}">${n[0]}</button>`;
  }).join('')}</div>`;
}

const compatto = (v) => (Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1).replace('.', ',')}k` : String(Math.round(v)));

function paginaVoci() {
  const tipo = ui.tipoVoci;
  const sopra = `<div class="segmenti" role="tablist">
    <button type="button" data-tipo-voci="PERIODICO" class="${tipo === 'PERIODICO' ? 'attiva' : ''}">Periodiche</button>
    <button type="button" data-tipo-voci="EXTRA" class="${tipo === 'EXTRA' ? 'attiva' : ''}">Straordinarie</button></div>`;
  return pagerAnni('voci', (anno) => {
    const voci = stato.voci.filter((v) => v.tipo === tipo && M.voceNellAnno(v, anno));
    const totali = NOMI_MESI.map((_, i) => {
      const r = righe.find((x) => x.ym.y === anno && x.ym.m === i + 1);
      return r ? (tipo === 'PERIODICO' ? r.periodico : r.extraVoci) : null;
    });
    return `<div class="contenuto con-fab">
      <section class="scheda"><div class="scheda-titolo"><h3>${tipo === 'PERIODICO' ? 'Totale periodico' : 'Totale straordinarie'} ${anno}</h3></div>
        <div class="totali-mesi">${totali.map((t, i) => `<div><span>${NOMI_MESI[i]}</span><strong class="${t != null ? classeImporto(t) : 'spento'}">${t == null ? '·' : compatto(t)}</strong></div>`).join('')}</div></section>
      <p class="nota">${tipo === 'EXTRA'
        ? `Spese o entrate una tantum del ${anno}: non si ripetono negli altri anni. Tocca un mese per inserirle nella proiezione.`
        : 'Si ripetono negli anni. Modifiche, mesi attivati ed eliminazioni di una voce già esistente valgono solo per l\'anno mostrato; nelle voci nuove i mesi scelti valgono anche per gli anni successivi. Le spese di ogni mese (bollette, spesa…) vanno nelle Spese fisse, dai Parametri del mese in Proiezione.'}</p>
      ${voci.length ? '' : '<p class="vuoto">Nessuna voce in questo anno.</p>'}
      ${voci.length > 1 ? '<p class="nota">Tieni premuta la maniglia ≡ e trascina per cambiare l\'ordine.</p>' : ''}
      <div class="lista-voci">${voci.map((v) => `<section class="scheda voce" data-id-voce="${esc(v.id)}">
        <div class="voce-riga"><span class="maniglia" role="button" aria-label="Trascina per riordinare ${esc(v.nome)}">${ICONE.trascina}</span>
          <button type="button" class="voce-testa" data-modifica-voce="${esc(v.id)}"><span>${esc(v.nome || '(senza nome)')}</span>
          <span class="${classeImporto(v.importo)}">${euro(v.importo)}</span></button></div>
        <div data-voce="${esc(v.id)}" data-anno-voce="${anno}">${grigliaMesi(v, anno, 'data-toggle')}</div>
      </section>`).join('')}</div>
    </div>`;
  }, sopra) + `<button type="button" class="fab" data-azione="nuova-voce">${ICONE.piu}Nuova voce</button>`;
}

function collegaVoci() {
  collegaPager('voci');
  vista.querySelectorAll('[data-tipo-voci]').forEach((b) => b.addEventListener('click', () => {
    ui.tipoVoci = b.dataset.tipoVoci;
    render();
  }));
  vista.querySelectorAll('.maniglia').forEach((m) => m.addEventListener('pointerdown', iniziaTrascinamento));
}

/**
 * Trascinamento di una voce tenendo premuta la maniglia (mouse, dito o penna).
 * Le altre voci si spostano per fare posto; al rilascio si salva il nuovo ordine.
 */
function iniziaTrascinamento(ev) {
  if (ev.button != null && ev.button !== 0) return;
  ev.preventDefault();
  const maniglia = ev.currentTarget;
  const card = maniglia.closest('.voce');
  const lista = card.parentElement;
  const scorre = card.closest('.pagina-anno') || vista;
  const carte = [...lista.children];
  const da = carte.indexOf(card);
  if (carte.length < 2) return;
  const gap = parseFloat(getComputedStyle(lista).rowGap) || 0;
  const passo = card.getBoundingClientRect().height + gap;
  const centri = carte.map((c) => { const r = c.getBoundingClientRect(); return r.top + r.height / 2; });
  const y0 = ev.clientY;
  const scroll0 = scorre.scrollTop;
  let yAttuale = ev.clientY;
  let a = da;
  let auto = null;
  maniglia.setPointerCapture?.(ev.pointerId);
  card.classList.add('trascinata');
  lista.classList.add('in-riordino');

  const sposta = () => {
    const dy = yAttuale - y0 + (scorre.scrollTop - scroll0);
    card.style.transform = `translateY(${dy}px)`;
    const centro = centri[da] + dy;
    a = da;
    while (a < carte.length - 1 && centro > centri[a + 1]) a++;
    while (a > 0 && centro < centri[a - 1]) a--;
    carte.forEach((c, i) => {
      if (c === card) return;
      let t = 0;
      if (da < a && i > da && i <= a) t = -passo;
      if (da > a && i < da && i >= a) t = passo;
      c.style.transform = t ? `translateY(${t}px)` : '';
    });
  };
  // scorrimento automatico vicino ai bordi
  const ciclo = () => {
    const r = scorre.getBoundingClientRect();
    const bordo = 56;
    let v = 0;
    if (yAttuale < r.top + bordo) v = -Math.ceil((r.top + bordo - yAttuale) / 6);
    else if (yAttuale > r.bottom - bordo) v = Math.ceil((yAttuale - (r.bottom - bordo)) / 6);
    if (v) { scorre.scrollTop += v; sposta(); }
    auto = requestAnimationFrame(ciclo);
  };
  auto = requestAnimationFrame(ciclo);
  const muovi = (e) => { yAttuale = e.clientY; sposta(); };
  const fine = () => {
    cancelAnimationFrame(auto);
    maniglia.removeEventListener('pointermove', muovi);
    maniglia.removeEventListener('pointerup', fine);
    maniglia.removeEventListener('pointercancel', fine);
    lista.classList.remove('in-riordino');
    card.classList.remove('trascinata');
    carte.forEach((c) => { c.style.transform = ''; });
    if (a === da) return;
    const ids = carte.map((c) => c.dataset.idVoce);
    ids.splice(a, 0, ids.splice(da, 1)[0]);
    aggiorna(M.riordinaVoci(stato, ids));
  };
  maniglia.addEventListener('pointermove', muovi);
  maniglia.addEventListener('pointerup', fine);
  maniglia.addEventListener('pointercancel', fine);
}

function dialogoVoce(voce, annoPagina, nuova) {
  const anni = anniProiezione();
  let lavoro = JSON.parse(JSON.stringify(voce));
  let nome = voce.nome;
  // l'importo si scrive sempre positivo; Uscita / Entrata ne decide il segno (nuova voce: uscita)
  let importo = Math.abs(voce.importo);
  let entrata = voce.importo > 0;
  const annoVisto = () => (lavoro.tipo === 'EXTRA' ? lavoro.anno ?? annoPagina : annoPagina);
  // anni in cui la voce periodica esistente resta com'è
  const altriAnni = nuova ? [] : M.altriAnniVoce(stato, voce, annoPagina);
  // nelle voci nuove i mesi valgono anche per gli anni successivi; in quelle esistenti solo per l'anno mostrato
  const fineToggle = nuova ? stato.impostazioni.fineAnno : undefined;
  const { el, chiudi } = apriModale({
    titolo: nuova ? 'Nuova voce' : 'Modifica voce',
    info: 'voci',
    corpo: '<div id="corpo-voce"></div>',
    azioni: [
      { testo: 'Annulla' },
      {
        testo: 'Salva', tipo: 'primario', onClick: () => {
          if (!nome.trim()) { avviso('Inserisci un nome.'); return; }
          const finale = { ...lavoro, nome: nome.trim(), importo: (entrata ? 1 : -1) * importo };
          // voce esistente: le modifiche valgono solo per l'anno mostrato
          aggiorna(nuova ? M.salvaVoce(stato, finale) : M.modificaVoceNellAnno(stato, voce, finale, annoPagina));
          chiudi();
        },
      },
    ],
  });
  const disegna = () => {
    const anno = annoVisto();
    el.querySelector('#corpo-voce').innerHTML = `
      ${campoTesto('Nome', nome, 'data-v="nome"')}
      <div class="chips"><button type="button" data-segno="uscita" class="${entrata ? '' : 'on'}" aria-pressed="${!entrata}">Uscita</button>
        <button type="button" data-segno="entrata" class="${entrata ? 'on' : ''}" aria-pressed="${entrata}">Entrata</button></div>
      ${campo('Importo (€)', importo, 'data-v="importo"', entrata ? 'Entrata: si aggiunge al saldo' : 'Uscita: si toglie dal saldo')}
      <p class="etichetta">Tipo</p>
      <div class="chips"><button type="button" data-tipo="PERIODICO" class="${lavoro.tipo === 'PERIODICO' ? 'on' : ''}">Periodica</button>
        <button type="button" data-tipo="EXTRA" class="${lavoro.tipo === 'EXTRA' ? 'on' : ''}">Straordinaria</button></div>
      ${lavoro.tipo !== voce.tipo && !nuova ? `<p class="avvertenza">${lavoro.tipo === 'EXTRA'
        ? (altriAnni.length ? `Diventerà straordinaria solo nel ${anno}: negli altri anni resta periodica com'è.`
          : `Diventerà una voce del solo ${anno}: i mesi attivi negli altri anni verranno tolti.`)
        : 'Diventerà una voce valida per tutti gli anni.'}</p>` : ''}
      ${altriAnni.length && lavoro.tipo === voce.tipo ? `<p class="avvertenza">Le modifiche valgono solo per il ${annoPagina}: negli altri anni la voce resta com'è.</p>` : ''}
      ${lavoro.tipo === 'EXTRA' ? `<div class="selettore-anno"><span class="etichetta">Anno</span>
          <button type="button" class="icona-btn" data-anno-voce-sposta="-1" ${anno <= anni[0] ? 'disabled' : ''} aria-label="Anno precedente">${ICONE.sinistra}</button>
          <strong>${anno}</strong>
          <button type="button" class="icona-btn" data-anno-voce-sposta="1" ${anno >= anni[anni.length - 1] ? 'disabled' : ''} aria-label="Anno successivo">${ICONE.destra}</button></div>`
        : `<p class="etichetta">Mesi ${anno}</p>`}
      ${grigliaMesi(lavoro, anno, 'data-mese-voce')}
      ${lavoro.tipo === 'PERIODICO' ? `<p class="nota">${nuova ? `I mesi che tocchi valgono per il ${anno} e per gli anni successivi.` : `I mesi che tocchi valgono solo per il ${anno}.`}</p>` : ''}
      <button type="button" class="btn btn-testo" data-tutti-mesi="on">Tutti i mesi</button>
      <button type="button" class="btn btn-testo" data-tutti-mesi="off">Nessun mese</button>
      ${lavoro.tipo === 'PERIODICO' ? `<button type="button" class="btn btn-testo" data-copia-anno>Copia mesi dal ${anno - 1}</button>` : ''}
      <p class="nota">Le spese di tutti i mesi (bollette, spesa, affitto…) vanno nelle Spese fisse, dai Parametri del mese in Proiezione; le rate di mutui e finanziamenti in Impostazioni → Finanziamenti.</p>
      ${nuova ? '' : '<button type="button" class="btn btn-testo pericolo" data-elimina-voce>Elimina voce</button>'}`;
  };
  disegna();
  el.addEventListener('input', (ev) => {
    if (ev.target.dataset.v === 'nome') nome = ev.target.value;
    if (ev.target.dataset.v === 'importo') {
      const n = ev.target.value.trim() === '' ? 0 : parseNumero(ev.target.value);
      if (n != null) importo = Math.abs(n);
    }
  });
  el.addEventListener('click', (ev) => {
    const t = ev.target.closest('button');
    if (!t || !el.querySelector('#corpo-voce').contains(t)) return;
    const anno = annoVisto();
    if (t.dataset.segno) entrata = t.dataset.segno === 'entrata';
    else if (t.dataset.tipo) lavoro = M.cambiaTipo(lavoro, t.dataset.tipo, anno);
    else if (t.dataset.annoVoceSposta) lavoro = M.cambiaAnno(lavoro, anno + Number(t.dataset.annoVoceSposta));
    else if (t.dataset.meseVoce) lavoro = M.toggle(lavoro, { y: anno, m: Number(t.dataset.meseVoce) }, !t.classList.contains('on'), fineToggle);
    else if (t.dataset.tuttiMesi) lavoro = M.tuttiIMesi(lavoro, anno, t.dataset.tuttiMesi === 'on', fineToggle);
    else if (t.hasAttribute('data-copia-anno')) lavoro = M.copiaAnnoPrecedente(lavoro, anno);
    else if (t.hasAttribute('data-elimina-voce')) {
      conferma({
        titolo: altriAnni.length ? `Eliminare "${voce.nome}" dal ${annoPagina}?` : `Eliminare "${voce.nome}"?`,
        testo: altriAnni.length ? `La voce verrà tolta solo dal ${annoPagina}: negli altri anni resta com'è.` : 'La voce verrà tolta dalla proiezione.',
        ok: 'Elimina', pericolo: true,
        onOk: () => { aggiorna(M.eliminaVoceNellAnno(stato, voce.id, annoPagina)); chiudi(); },
      });
      return;
    } else return;
    disegna();
  });
}

// ---------- SALVADANAI ----------

function paginaSalvadanai() {
  return pagerAnni('salvadanai', (anno) => {
    const delAnno = righe.filter((r) => r.ym.y === anno);
    const i0 = righe.findIndex((r) => r.ym.y === anno);
    const i1 = righe.length - 1 - [...righe].reverse().findIndex((r) => r.ym.y === anno);
    const ultimo = delAnno[delAnno.length - 1];
    if (!stato.salvadanai.length) {
      return `<div class="contenuto con-fab"><p class="vuoto">Nessun salvadanaio. Aggiungine uno (es. Vacanze, Emergenze): il suo saldo viene tolto dal Saldo netto totale.</p></div>`;
    }
    const serie = stato.salvadanai.map((sv, k) => ({ nome: sv.nome, colore: COLORI.palette[k % COLORI.palette.length], valori: righe.map((r) => r.salvadanai[sv.id] ?? 0) }));
    if (stato.salvadanai.length > 1) serie.push({ nome: 'Totale', colore: 'var(--testo)', valori: righe.map((r) => r.totaleSalvadanai) });
    return `<div class="contenuto con-fab">
      ${graficoLinee('Salvadanai', serie, [i0, i1], `Tutto il periodo, ${anno} evidenziato`)}
      ${stato.salvadanai.map((sv, k) => {
        const a = M.avanzamento(stato, righe, sv.id, oggi());
        const impostati = new Set(Object.entries(stato.mesi).filter(([, m]) => m.salvadanai && sv.id in m.salvadanai).map(([kk]) => kk));
        const chiave = `salv:${sv.id}`;
        const aperta = ui.aperte.has(chiave);
        const riassunto = a ? `${Math.round(a.percentuale)}% di ${euro(a.obiettivo)}` : `Saldo a fine ${anno}`;
        return `<section class="scheda salvadanaio espandibile${aperta ? ' aperta' : ''}">
          <div class="mese-testa">
            <button type="button" class="scheda-toggle" data-espandi="${esc(chiave)}" aria-expanded="${aperta}">
              <span class="toggle-testi"><h3><i class="pallino" style="background:${COLORI.palette[k % COLORI.palette.length]}"></i>${esc(sv.nome)}</h3><small>${esc(riassunto)}</small></span>
              <strong>${ultimo ? euro(ultimo.salvadanai[sv.id] ?? 0) : ''}</strong><span class="freccia">${ICONE.giu}</span></button>
            <button type="button" class="icona-btn" data-modifica-salv="${esc(sv.id)}" aria-label="Modifica nome e obiettivo">${ICONE.matita}</button></div>
          <div class="scheda-corpo"${aperta ? '' : ' hidden'}>
          ${ultimo ? `<p class="calc piccolo">Saldo netto salvadanaio ${esc(sv.nome)} a fine ${anno}: ${euro(ultimo.saldoNettoSalvadanai[sv.id] ?? 0)}</p>` : ''}
          ${a ? avanzamentoHtml(sv, a, false) : '<p class="nota">Nessun obiettivo: tocca la matita per impostarne uno.</p>'}
          <div class="celle-mesi">${NOMI_MESI.map((n, i) => {
            const r = delAnno.find((x) => x.ym.m === i + 1);
            const kk = M.chiave(anno, i + 1);
            return `<button type="button" class="${impostati.has(kk) ? 'impostato' : ''}" ${r ? `data-valore-salv="${esc(sv.id)}" data-mese="${kk}"` : 'disabled'}>
              <span>${n}</span><span>${r ? euro(r.salvadanai[sv.id] ?? 0) : '—'}</span></button>`;
          }).join('')}</div>
          </div>
        </section>`;
      }).join('')}
    </div>`;
  }) + `<button type="button" class="fab" data-azione="nuovo-salvadanaio">${ICONE.piu}Nuovo salvadanaio</button>`;
}

function dialogoSalvadanaio(sv, nuovo) {
  const scad = sv.scadenza ? M.parseChiave(sv.scadenza) : null;
  const dati = {
    nome: sv.nome, obiettivo: sv.obiettivo || 0,
    mese: scad?.m || 0, anno: scad?.y || 0,
    frasi: JSON.parse(JSON.stringify(sv.frasi || M.FRASI_SALVADANAIO_PREDEFINITE)),
  };
  const { el, chiudi } = apriModale({
    titolo: nuovo ? 'Nuovo salvadanaio' : 'Salvadanaio',
    info: 'obiettivoSalvadanaio',
    corpo: `${campoTesto('Nome', dati.nome, 'data-s="nome"')}
      <h4>Obiettivo</h4>
      ${campo('Importo da raggiungere (€)', dati.obiettivo, 'data-s="obiettivo"', '0 = nessun obiettivo')}
      <div class="due-colonne">${campo('Entro il mese (1-12)', dati.mese, 'data-s="mese"')}${campo('Anno', dati.anno, 'data-s="anno"')}</div>
      <p class="avvertenza" id="avviso-scadenza" hidden>Senza una scadenza valida non si può calcolare quanto mettere da parte ogni mese.</p>
      <p class="nota">Le frasi motivazionali del salvadanaio si impostano nella scheda Obiettivi.</p>
      ${nuovo ? '' : '<button type="button" class="btn btn-testo pericolo" data-elimina-salv>Elimina salvadanaio</button>'}`,
    azioni: [
      { testo: 'Annulla' },
      {
        testo: 'Salva', tipo: 'primario', onClick: () => {
          if (!dati.nome.trim()) { avviso('Inserisci un nome.'); return; }
          const nuovoSv = { id: sv.id, nome: dati.nome.trim(), frasi: dati.frasi };
          if (dati.obiettivo > 0) nuovoSv.obiettivo = dati.obiettivo;
          if (scadenzaValida()) nuovoSv.scadenza = M.chiave(dati.anno, dati.mese);
          aggiorna(M.salvaSalvadanaio(stato, nuovoSv));
          chiudi();
        },
      },
    ],
  });
  const scadenzaValida = () => dati.mese >= 1 && dati.mese <= 12 && Number.isInteger(dati.mese) && dati.anno >= 2000 && dati.anno <= 2100;
  const aggiornaAvviso = () => { el.querySelector('#avviso-scadenza').hidden = !(dati.obiettivo > 0 && !scadenzaValida()); };
  aggiornaAvviso();
  el.addEventListener('input', (ev) => {
    const k = ev.target.dataset.s;
    if (!k) return;
    if (k === 'nome') dati.nome = ev.target.value;
    else {
      const n = ev.target.value.trim() === '' ? 0 : parseNumero(ev.target.value);
      if (n != null) dati[k] = n;
    }
    aggiornaAvviso();
  });
  el.querySelector('[data-elimina-salv]')?.addEventListener('click', () => conferma({
    titolo: `Eliminare "${sv.nome}"?`, testo: 'Verranno cancellati anche tutti i suoi valori mensili.', ok: 'Elimina', pericolo: true,
    onOk: () => { aggiorna(M.eliminaSalvadanaio(stato, sv.id)); chiudi(); },
  }));
}

function dialogoValoreSalvadanaio(id, k) {
  const sv = stato.salvadanai.find((x) => x.id === id);
  const r = righe.find((x) => x.chiave === k);
  if (!sv || !r) return;
  const { el, chiudi } = apriModale({
    titolo: `${sv.nome} – ${meseTxt(r.ym)}`,
    corpo: campo('Saldo del salvadanaio', r.salvadanai[id] ?? 0, 'data-valore', 'Vale da questo mese in poi, finché non lo cambi'),
    azioni: [
      { testo: 'Annulla' },
      {
        testo: 'Salva', tipo: 'primario', onClick: () => {
          const t = el.querySelector('[data-valore]').value;
          const v = t.trim() === '' ? 0 : parseNumero(t);
          if (v == null) { avviso('Controlla il numero inserito.'); return; }
          aggiorna(M.impostaSalvadanaio(stato, id, r.ym, v));
          chiudi();
        },
      },
    ],
  });
  el.querySelector('input').focus();
}

// ---------- IMPOSTAZIONI ----------

function ultimoBackupTxt() {
  const t = localStorage.getItem(CHIAVE_BACKUP);
  if (!t) return 'Non hai ancora esportato nessun backup a mano da questo dispositivo.';
  const d = new Date(t);
  const giorni = Math.floor((Date.now() - d.getTime()) / 86400000);
  return `Ultimo backup esportato a mano: ${d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}${giorni > 0 ? ` (${giorni} ${giorni === 1 ? 'giorno' : 'giorni'} fa)` : ' (oggi)'}.`;
}

function paginaImpostazioni() {
  const i = stato.impostazioni;
  const nPer = stato.voci.filter((v) => v.tipo === 'PERIODICO').length;
  const nExtra = stato.voci.filter((v) => v.tipo === 'EXTRA').length;
  return `<div class="contenuto">
    ${sezione('Voci', `<p class="nota">Spese ed entrate che non arrivano ogni mese: ${nPer} ${nPer === 1 ? 'periodica' : 'periodiche'}, ${nExtra} ${nExtra === 1 ? 'straordinaria' : 'straordinarie'}.</p>
      <button type="button" class="btn btn-contorno pieno" data-pagina="voci">${ICONE.lista}Gestisci le voci</button>`, { info: 'voci' })}
    ${sezione('Periodo e valori di partenza', `<h4>Periodo della proiezione</h4>
      <div class="due-colonne">${campo('Mese inizio', i.inizioMese, 'data-imp="inizioMese"')}${campo('Anno inizio', i.inizioAnno, 'data-imp="inizioAnno"')}</div>
      ${campo('Ultimo anno', i.fineAnno, 'data-imp="fineAnno"')}
      <h4>Valori di partenza</h4>
      ${campo('Saldo contabile iniziale', i.saldoIniziale, 'data-imp="saldoIniziale"', "Alla fine del mese prima dell'inizio")}`, { info: 'datiGenerali' })}
    ${sezione('Carte di credito', sezioneCarte(), { info: 'carte', id: 'imp-carte' })}
    ${sezione('Finanziamenti', `${finanziamenti().length ? finanziamenti().map((f) => `<button type="button" class="riga-finanziamento" data-modifica-fin="${esc(f.id)}">
        <span><strong>${esc(f.nome)}</strong><small>Residuo iniziale ${euro(f.residuo)} · rata ${euro(f.rata)} al mese</small></span>${ICONE.matita}</button>`).join('')
    : '<p class="nota">Nessun finanziamento. Aggiungi mutui, prestiti e acquisti a rate per vedere il debito residuo e quando puoi estinguerli.</p>'}
      <button type="button" class="btn btn-contorno pieno" data-azione="nuovo-finanziamento">${ICONE.piu}Nuovo finanziamento</button>`, { info: 'finanziamenti' })}
    ${sezione('Backup ed esportazione', `<h4>Backup automatico</h4>
      <div id="backup-auto">${corpoBackupAuto()}</div>
      <hr><h4>Backup manuale</h4>
      <p class="nota">${esc(ultimoBackupTxt())}</p>
      <button type="button" class="btn btn-primario pieno" data-azione="esporta-backup">Esporta backup</button>
      <button type="button" class="btn btn-contorno pieno" data-azione="importa-backup">Importa backup</button>
      <button type="button" class="btn btn-contorno pieno" data-azione="esporta-excel">Esporta in Excel (.xlsx)</button>
      <button type="button" class="btn btn-contorno pieno" data-azione="guidata">Compilazione guidata</button>`, { info: 'backup' })}
    ${sezione("Condividi l'app", `<p class="nota">Manda questo indirizzo a chi vuole usare Portafoglio: ognuno avrà la sua app vuota, i tuoi dati restano solo su questo dispositivo.</p>
      <p class="link-app"><a href="${esc(linkApp())}" target="_blank" rel="noopener">${esc(linkApp())}</a></p>
      <button type="button" class="btn btn-primario pieno" data-azione="condividi-app">Condividi link</button>
      <button type="button" class="btn btn-contorno pieno" data-azione="copia-link">Copia link</button>`, { info: 'condividi' })}
    ${sezione('Reset', `<p class="nota">Cancella voci, salvadanai, valori mensili e dati correnti. Subito dopo parte la compilazione guidata.</p>
      <button type="button" class="btn btn-pericolo pieno" data-azione="cancella-tutto">Cancella tutti i dati</button>`, { info: 'reset' })}
    <p class="nota centro">Portafoglio – versione ${VERSIONE_APP} (web)</p>
  </div>`;
}

/** Elenco delle carte di credito: nome e plafond di ognuna, poi il plafond totale. */
function sezioneCarte() {
  const carte = stato.impostazioni.carte || [];
  return `${carte.length ? `<div class="elenco-carte">${carte.map((k) => `<div class="voce-carta">
      <input type="text" autocomplete="off" maxlength="40" placeholder="Nome della carta" value="${esc(k.nome)}"
        data-carta="${esc(k.id)}" data-carta-campo="nome" aria-label="Nome della carta">
      <input type="text" inputmode="decimal" autocomplete="off" placeholder="Plafond" value="${esc(k.plafond ? numero(k.plafond) : '')}"
        data-carta="${esc(k.id)}" data-carta-campo="plafond" aria-label="Plafond di ${esc(k.nome)}">
      <button type="button" class="icona-btn" data-carta-elimina="${esc(k.id)}" aria-label="Elimina ${esc(k.nome)}">${ICONE.cestino}</button>
    </div>`).join('')}</div>` : '<p class="nota">Nessuna carta di credito.</p>'}
    <button type="button" class="btn btn-testo" data-azione="nuova-carta">+ Aggiungi carta</button>
    <hr><div id="totale-carte">${rigaValore('Plafond totale', stato.impostazioni.plafondCarte, { grande: true })}</div>
    <p class="nota">Il plafond totale serve a calcolare le Spese carte attuali. A inizio mese il plafond di ogni carta viene aggiunto ai Debiti.</p>`;
}

function collegaImpostazioni() {
  vista.querySelectorAll('[data-carta]').forEach((inp) => inp.addEventListener('input', () => {
    const { carta: id, cartaCampo: k } = inp.dataset;
    let v = inp.value;
    if (k === 'plafond') {
      v = v.trim() === '' ? 0 : parseNumero(v);
      if (v == null) return;
      v = Math.abs(v);
    }
    stato = M.impostaCarte(stato, (stato.impostazioni.carte || []).map((x) => (x.id === id ? { ...x, [k]: v } : x)));
    righe = M.proiezione(stato);
    salva();
    vista.querySelector('#totale-carte').innerHTML = rigaValore('Plafond totale', stato.impostazioni.plafondCarte, { grande: true });
  }));
  vista.querySelectorAll('[data-imp]').forEach((inp) => inp.addEventListener('change', () => {
    const k = inp.dataset.imp;
    const v = inp.value.trim() === '' ? 0 : parseNumero(inp.value);
    const i = stato.impostazioni;
    const ok = v != null && (
      (k === 'inizioMese' && Number.isInteger(v) && v >= 1 && v <= 12) ||
      (k === 'inizioAnno' && Number.isInteger(v) && v >= 2000 && v <= 2100 && v <= i.fineAnno) ||
      (k === 'fineAnno' && Number.isInteger(v) && v >= i.inizioAnno && v <= 2100) ||
      k === 'saldoIniziale');
    if (!ok) {
      avviso('Valore non valido.');
      inp.value = numero(i[k]);
      return;
    }
    if (k === 'fineAnno') aggiorna(M.cambiaFineAnno(stato, v));
    else aggiorna({ ...stato, impostazioni: { ...i, [k]: v } });
  }));
}

// ---------- OBIETTIVI ----------

const anteprima = (frase) => `<p class="anteprima-frase"><span>Adesso compare:</span> ${frase ? `<em>${esc(frase)}</em>` : '<em class="spento-t">nessuna frase</em>'}</p>`;

/** Gruppi di frasi della scheda Obiettivi: dove stanno nello stato, etichetta della soglia, passo e frase di adesso. */
function gruppiFrasi() {
  const mm = M.minimoMassimo(righe);
  const r = M.riepilogo(stato, oggi(), righe);
  const imp = (campo, predefinite) => ({
    leggi: () => stato.impostazioni[campo] || predefinite,
    scrivi: (nuove) => ({ ...stato, impostazioni: { ...stato.impostazioni, [campo]: nuove } }),
    predefinite,
  });
  const g = {
    home: { ...imp('frasi', M.FRASI_PREDEFINITE), soglia: 'Disponibilità da (€)', passo: 500, ora: () => M.frasePer(M.riepilogo(stato, oggi(), righe).disponibilita, stato.impostazioni.frasi) },
    minimo: { ...imp('frasiMinimo', M.FRASI_MINIMO_PREDEFINITE), soglia: 'Saldo minimo da (€)', passo: 500, ora: () => { const x = M.minimoMassimo(righe); return x && M.frasePer(x.minimo.valore, stato.impostazioni.frasiMinimo); } },
    massimo: { ...imp('frasiMassimo', M.FRASI_MASSIMO_PREDEFINITE), soglia: 'Saldo massimo da (€)', passo: 1000, ora: () => { const x = M.minimoMassimo(righe); return x && M.frasePer(x.massimo.valore, stato.impostazioni.frasiMassimo); } },
  };
  for (const sv of stato.salvadanai) {
    g[`salv:${sv.id}`] = {
      leggi: () => stato.salvadanai.find((x) => x.id === sv.id)?.frasi || M.FRASI_SALVADANAIO_PREDEFINITE,
      scrivi: (nuove) => M.salvaSalvadanaio(stato, { ...stato.salvadanai.find((x) => x.id === sv.id), frasi: nuove }),
      predefinite: M.FRASI_SALVADANAIO_PREDEFINITE, soglia: 'Avanzamento da (%)', passo: 25,
      ora: () => M.avanzamento(stato, righe, sv.id, oggi())?.frase ?? null,
    };
  }
  return { g, mm, r };
}

function editorGruppo(id, gr) {
  return `<div data-gruppo-frasi="${esc(id)}"><div data-anteprima>${anteprima(gr.ora())}</div>
    <div data-editor>${editorFrasi(gr.leggi(), gr.soglia)}</div></div>`;
}

function paginaObiettivi() {
  const { g, mm, r } = gruppiFrasi();
  const salv = stato.salvadanai.map((sv) => {
    const a = M.avanzamento(stato, righe, sv.id, oggi());
    const chiave = `ob:salv:${sv.id}`;
    const aperta = ui.aperte.has(chiave);
    return `<div class="gruppo-salvadanaio espandibile${aperta ? ' aperta' : ''}">
      <button type="button" class="scheda-toggle" data-espandi="${esc(chiave)}" aria-expanded="${aperta}">
        <span class="toggle-testi"><h4>${esc(sv.nome)}</h4><small>${a ? `${Math.round(a.percentuale)}% di ${euro(a.obiettivo)}` : 'Nessun obiettivo'} · ${nFrasi(sv.frasi)}</small></span>
        <span class="freccia">${ICONE.giu}</span></button>
      <div class="scheda-corpo"${aperta ? '' : ' hidden'}>
      <p class="nota">${a ? `Obiettivo ${euro(a.obiettivo)} · ${Math.round(a.percentuale)}% raggiunto` : 'Nessun obiettivo: le frasi compaiono quando imposti un obiettivo nella scheda Salvadanai (matita).'}</p>
      ${editorGruppo(`salv:${sv.id}`, g[`salv:${sv.id}`])}</div></div>`;
  }).join('');
  return `<div class="contenuto">
    <p class="nota">Qui scegli le frasi che ti accompagnano verso i tuoi obiettivi: ognuna compare quando il valore supera la sua soglia.</p>
    ${sezione('Frasi della Home', `<p class="nota">Soglia in euro sulla Disponibilità del mese${r.disponibilita != null ? ` (adesso ${euro(r.disponibilita)})` : ''}. Soglia negativa: la frase compare quando la Disponibilità scende sotto la soglia. Soglia positiva (o zero): compare quando la raggiunge o la supera. Se più soglie sono superate vale quella più lontana da zero.</p>
      ${editorGruppo('home', g.home)}`, { info: 'frasiHome', espandibile: espandi('ob:home', nFrasi(stato.impostazioni.frasi)) })}
    ${sezione('Frasi dei salvadanai', `<p class="nota">Soglia in percentuale dell'obiettivo raggiunta: compare la frase della soglia più alta raggiunta.</p>
      ${salv || '<p class="nota">Nessun salvadanaio: aggiungine uno nella scheda Salvadanai.</p>'}`,
    { info: 'frasiSalvadanai', espandibile: espandi('ob:salv', `${stato.salvadanai.length} ${stato.salvadanai.length === 1 ? 'salvadanaio' : 'salvadanai'}`) })}
    ${sezione('Frasi del minimo della proiezione', `<p class="nota">Soglia in euro sul Saldo contabile più basso di tutta la proiezione${mm ? ` (adesso ${euro(mm.minimo.valore)} a ${meseTxt(mm.minimo.ym).toLowerCase()})` : ''}. Le regole delle soglie sono le stesse della Home.</p>
      ${editorGruppo('minimo', g.minimo)}`, { info: 'frasiMinMax', espandibile: espandi('ob:min', `${mm ? `Adesso ${euro(mm.minimo.valore)} · ` : ''}${nFrasi(stato.impostazioni.frasiMinimo)}`) })}
    ${sezione('Frasi del massimo della proiezione', `<p class="nota">Soglia in euro sul Saldo contabile più alto di tutta la proiezione${mm ? ` (adesso ${euro(mm.massimo.valore)} a ${meseTxt(mm.massimo.ym).toLowerCase()})` : ''}. Le regole delle soglie sono le stesse della Home.</p>
      ${editorGruppo('massimo', g.massimo)}`, { info: 'frasiMinMax', espandibile: espandi('ob:max', `${mm ? `Adesso ${euro(mm.massimo.valore)} · ` : ''}${nFrasi(stato.impostazioni.frasiMassimo)}`) })}
  </div>`;
}

function collegaObiettivi() {
  vista.querySelectorAll('[data-gruppo-frasi]').forEach((box) => {
    const id = box.dataset.gruppoFrasi;
    const gruppo = () => gruppiFrasi().g[id];
    const editor = box.querySelector('[data-editor]');
    const gr0 = gruppo();
    collegaEditorFrasi(editor, () => gruppo().leggi(), (nuove, ridisegna) => {
      // aggiunta, eliminazione o predefinite: si ridisegna la pagina (anche i riassunti); le schede aperte restano aperte
      aggiorna(gruppo().scrivi(nuove), ridisegna);
      if (!ridisegna) box.querySelector('[data-anteprima]').innerHTML = anteprima(gruppo().ora());
    }, gr0.predefinite, gr0.passo);
  });
}

function dialogoFinanziamento(f, nuovo) {
  const dati = { nome: f.nome, residuo: f.residuo || 0, rata: f.rata || 0 };
  const { el, chiudi } = apriModale({
    titolo: nuovo ? 'Nuovo finanziamento' : 'Finanziamento',
    info: 'finanziamenti',
    corpo: `${campoTesto('Nome', dati.nome, 'data-f="nome"')}
      ${campo('Residuo iniziale (€)', dati.residuo, 'data-f="residuo"', "Quanto restava da pagare alla fine del mese prima dell'inizio della proiezione")}
      ${campo('Rata mensile (€)', dati.rata, 'data-f="rata"', 'Si può cambiare mese per mese da Parametri del mese, in Proiezione')}
      <p class="nota">La rata viene tolta dall'utile di ogni mese finché c'è un residuo: <strong>non includerla nelle Spese fisse</strong>. Senza il residuo la rata non viene contata.</p>
      ${nuovo ? '' : '<button type="button" class="btn btn-testo pericolo" data-elimina-fin>Elimina finanziamento</button>'}`,
    azioni: [
      { testo: 'Annulla' },
      {
        testo: 'Salva', tipo: 'primario', onClick: () => {
          if (!dati.nome.trim()) { avviso('Inserisci un nome.'); return; }
          if (nuovo && dati.rata && !dati.residuo) { avviso('Inserisci il residuo: senza, la rata non viene contata.'); return; }
          aggiorna(M.salvaFinanziamento(stato, { id: f.id, nome: dati.nome.trim(), residuo: Math.abs(dati.residuo), rata: Math.abs(dati.rata) }));
          chiudi();
        },
      },
    ],
  });
  el.addEventListener('input', (ev) => {
    const k = ev.target.dataset.f;
    if (!k) return;
    if (k === 'nome') dati.nome = ev.target.value;
    else {
      const n = ev.target.value.trim() === '' ? 0 : parseNumero(ev.target.value);
      if (n != null) dati[k] = n;
    }
  });
  el.querySelector('[data-elimina-fin]')?.addEventListener('click', () => conferma({
    titolo: `Eliminare "${f.nome}"?`, testo: 'Verranno cancellate anche le rate modificate mese per mese.', ok: 'Elimina', pericolo: true,
    onOk: () => { aggiorna(M.eliminaFinanziamento(stato, f.id)); chiudi(); },
  }));
}

// ---------- Condivisione dell'app ----------

// L'indirizzo della web app, ricavato dalla pagina aperta (senza index.html, #, ?): vale ovunque sia pubblicata.
function linkApp() {
  return new URL('./', location.href).href;
}

async function copiaLink() {
  const url = linkApp();
  try {
    await navigator.clipboard.writeText(url);
    avviso('Link copiato');
  } catch {
    // browser vecchi o contesto non sicuro: copia tramite un campo di testo temporaneo
    const t = document.createElement('textarea');
    t.value = url;
    t.setAttribute('readonly', '');
    t.style.position = 'fixed';
    t.style.opacity = '0';
    document.body.appendChild(t);
    t.select();
    const ok = document.execCommand('copy');
    t.remove();
    avviso(ok ? 'Link copiato' : `Copia questo indirizzo: ${url}`);
  }
}

async function condividiApp() {
  const dati = { title: 'Portafoglio', text: 'Portafoglio: l\'app per tenere sotto controllo i conti di casa e i risparmi.', url: linkApp() };
  if (navigator.share) {
    try { await navigator.share(dati); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  copiaLink();
}

const dopoRender = {
  home: collegaHome,
  proiezione: () => collegaPager('proiezione'),
  voci: collegaVoci,
  salvadanai: () => collegaPager('salvadanai'),
  obiettivi: collegaObiettivi,
  impostazioni: collegaImpostazioni,
};

// ---------- Backup ed esportazione ----------

const dataFile = () => new Date().toISOString().slice(0, 10);

const msgSalvato = (cosa, dove) => (dove === 'condiviso' ? `${cosa} esportato` : `${cosa} salvato ${dove}`);

async function esportaBackup() {
  const dove = await salvaFile(JSON.stringify(M.perBackup(stato), null, 2), `portafoglio-${dataFile()}.json`, 'application/json');
  if (dove) {
    localStorage.setItem(CHIAVE_BACKUP, new Date().toISOString());
    avviso(msgSalvato('Backup', dove));
    if (ui.pagina === 'impostazioni') render();
  }
  return !!dove;
}

async function esportaExcel() {
  const dove = await salvaFile(esportaXlsx(stato, oggi()), `portafoglio-${dataFile()}.xlsx`,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  if (dove) avviso(msgSalvato('File Excel', dove));
}

function importaBackup() {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = '.json,application/json,text/plain';
  inp.addEventListener('change', async () => {
    const f = inp.files?.[0];
    if (!f) return;
    let nuovo;
    try {
      nuovo = M.normalizza(JSON.parse(await f.text()));
    } catch (e) {
      avviso('File non valido: scegli un backup del Portafoglio (.json).');
      return;
    }
    conferma({
      titolo: 'Importare il backup?',
      testo: `I dati attuali verranno sostituiti da quelli di "${f.name}".`,
      ok: 'Importa',
      onOk: () => { usaBackup(nuovo); avviso('Backup importato'); },
    });
  });
  inp.click();
}

function usaBackup(nuovo) {
  // importare un backup non chiude mesi passati
  aggiorna({ ...nuovo, ultimoMeseAperto: M.chiave(oggi().y, oggi().m) });
  chiediRateComprese();
}

// ---------- Backup automatico (a ogni apertura, sempre sulla stessa copia) ----------

let auto = null; // esito dell'ultimo backup automatico: { quando, nome, file }

const quandoTxt = (t) => new Date(t).toLocaleString('it-IT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

function corpoBackupAuto() {
  const dove = auto?.file === 'ok' ? ` nel file "${auto.nome}"` : " in una copia dentro l'app";
  let nota = '';
  if (auto?.file === 'permesso') nota = `Il browser non permette ancora di aggiornare "${auto.nome}": tocca "Consenti" e scegli di permetterlo a ogni visita.`;
  else if (auto?.file === 'errore') nota = `Non riesco a scrivere "${auto.nome}" (spostato o eliminato?): scegli di nuovo il file.`;
  else if (!fileSupportato()) nota = "Su questo dispositivo il browser non permette all'app di aggiornare un file da sola: la copia resta dentro l'app e si perde se la rimuovi o cancelli i dati del browser. Esporta ogni tanto un backup a mano.";
  else if (!auto?.nome) nota = "Scegli una volta il file: a ogni apertura l'app lo sovrascriverà da sola.";
  return `<p class="nota">${auto?.quando ? `Ultimo: ${esc(quandoTxt(auto.quando))}${esc(dove)}.` : 'Ancora nessun backup automatico.'}</p>
    ${nota ? `<p class="nota">${esc(nota)}</p>` : ''}
    ${auto?.file === 'permesso' ? `<button type="button" class="btn btn-primario pieno" data-azione="auto-consenti">Consenti</button>` : ''}
    ${fileSupportato() ? `<button type="button" class="btn btn-contorno pieno" data-azione="auto-file">${auto?.nome ? 'Cambia file' : 'Scegli il file'}</button>` : ''}
    ${auto?.quando ? '<button type="button" class="btn btn-contorno pieno" data-azione="auto-ripristina">Ripristina il backup automatico</button>' : ''}`;
}

async function backupAutomatico(chiediPermesso = false) {
  // app vuota (primo avvio, dati cancellati o illeggibili): non si sovrascrive il backup buono
  const testo = M.eVuoto(stato) ? null : JSON.stringify(M.perBackup(stato), null, 2);
  auto = await eseguiBackupAuto(testo, chiediPermesso);
  const box = document.getElementById('backup-auto');
  if (box) box.innerHTML = corpoBackupAuto();
  return auto;
}

/** Il permesso di scrivere il file si può chiedere solo dopo un tocco: al primo utile, una volta per apertura. */
function permessoAlPrimoTocco() {
  const prova = (ev) => {
    // i pulsanti che aprono altre finestre del browser (esporta, importa…) hanno la precedenza
    if (ev.target.closest?.('[data-azione]')) return;
    document.removeEventListener('click', prova, true);
    if (auto?.file === 'permesso') backupAutomatico(true);
  };
  document.addEventListener('click', prova, true);
}

async function scegliFileAuto() {
  try {
    if (!await scegliFile()) return;
  } catch (e) {
    avviso('Non è stato possibile scegliere il file.');
    return;
  }
  const r = await backupAutomatico(true);
  if (r.file === 'ok') avviso(`Backup automatico nel file "${r.nome}"`);
}

async function ripristinaAuto() {
  let nuovo;
  let copia;
  try {
    copia = await leggiCopia();
    nuovo = M.normalizza(JSON.parse(copia.testo));
  } catch (e) {
    avviso('Backup automatico non disponibile.');
    return;
  }
  conferma({
    titolo: 'Ripristinare il backup automatico?',
    testo: `I dati attuali verranno sostituiti da quelli del ${quandoTxt(copia.quando)}.`,
    ok: 'Ripristina',
    onOk: () => { usaBackup(nuovo); avviso('Backup ripristinato'); },
  });
}

/**
 * Dati di una versione precedente: le rate sono state tolte dalle Spese fisse (M.separaRate).
 * Si chiede una volta sola se c'erano davvero.
 */
function chiediRateComprese() {
  if (!stato.rateDaConfermare) return;
  const r = righe.find((x) => M.stessoMese(x.ym, oggi())) ?? righe[0];
  const prima = Object.entries(stato.rateDaConfermare).filter(([k, v]) => v != null && k <= r.chiave).sort().at(-1)?.[1] ?? r.spese;
  const rispondi = (nuovo) => (chiudi) => { chiudi(); aggiorna(nuovo); backupAutomatico(); };
  apriModale({
    titolo: 'Le rate ora si contano a parte',
    bloccante: true,
    corpo: `<p>L'utile ora è Entrate − Spese fisse − <strong>Rate dei finanziamenti</strong>. Nelle Spese fisse le rate non vanno più incluse.</p>
      <p>Le tue Spese fisse (${euro(prima)} a ${meseTxt(r.ym).toLowerCase()}) comprendevano già le rate dei finanziamenti inseriti nell'app?</p>
      <p class="nota">Sì: le tolgo, e le Spese fisse diventano ${euro(r.spese)}. No: restano ${euro(prima)} e il saldo previsto scende, perché le rate non erano mai state contate.</p>
      <p class="nota">Se nelle Spese fisse c'è anche un mutuo non inserito nei Finanziamenti, aggiungilo lì e poi toglilo dalle Spese fisse.</p>`,
    azioni: [
      { testo: 'No, non erano comprese', onClick: rispondi(M.ripristinaSpese(stato)) },
      { testo: 'Sì, toglile', tipo: 'primario', onClick: rispondi(M.confermaRate(stato)) },
    ],
  });
}

// ---------- Compilazione guidata ----------

function apriGuidata() {
  avviaGuidata({
    oggi: oggi(),
    // con dati già presenti le risposte partono da quelli
    iniziale: M.eVuoto(stato) ? null : M.aCompilazione(stato, oggi()),
    onFine: (nuovo) => {
      ui.chiusura = null;
      ui.anno = { proiezione: null, voci: null, salvadanai: null };
      aggiorna(nuovo, false);
      ui.pagina = 'home';
      vista.scrollTop = 0;
      render();
      avviso('Il tuo Portafoglio è pronto');
    },
    onImporta: importaBackup,
    onEsci: () => {},
  });
}

// ---------- Eventi globali ----------

document.addEventListener('click', (ev) => {
  const t = ev.target.closest('button');
  if (!t) return;
  if (t.dataset.info) { apriInfo(t.dataset.info); return; }
  if (t.dataset.pagina) { vaiA(t.dataset.pagina); return; }
  if (!vista.contains(t)) return;
  if (t.dataset.toggle) {
    const box = t.closest('[data-voce]');
    const voce = stato.voci.find((v) => v.id === box.dataset.voce);
    const anno = Number(box.dataset.annoVoce);
    // voce già esistente: il mese cambia solo nell'anno mostrato
    aggiorna(M.salvaVoce(stato, M.toggle(voce, { y: anno, m: Number(t.dataset.toggle) }, !t.classList.contains('on'))));
    return;
  }
  if (t.dataset.modificaVoce) {
    const voce = stato.voci.find((v) => v.id === t.dataset.modificaVoce);
    dialogoVoce(voce, ui.anno.voci, false);
    return;
  }
  if (t.dataset.modificaSalv) { dialogoSalvadanaio(stato.salvadanai.find((x) => x.id === t.dataset.modificaSalv), false); return; }
  if (t.dataset.valoreSalv) { dialogoValoreSalvadanaio(t.dataset.valoreSalv, t.dataset.mese); return; }
  if (t.dataset.estingui) {
    const f = finanziamenti().find((x) => x.id === t.dataset.estingui);
    if (!f) return;
    const k = f.estinzione && !t.hasAttribute('data-sposta') ? null : t.dataset.mese;
    aggiorna(M.impostaEstinzione(stato, f.id, k));
    avviso(k ? `Proiezione ricalcolata: ${f.nome} estinto a ${meseTxt(M.parseChiave(k)).toLowerCase()}` : `Estinzione di ${f.nome} tolta dalla proiezione`);
    return;
  }
  if (t.dataset.espandi) {
    const k = t.dataset.espandi;
    const aperta = !ui.aperte.has(k);
    if (aperta) ui.aperte.add(k); else ui.aperte.delete(k);
    // la stessa scheda può comparire in più anni (pager dei Salvadanai): si aggiornano tutte
    vista.querySelectorAll(`[data-espandi="${CSS.escape(k)}"]`).forEach((b) => {
      const box = b.closest('.espandibile');
      b.setAttribute('aria-expanded', aperta);
      box.classList.toggle('aperta', aperta);
      box.querySelector(':scope > .scheda-corpo').hidden = !aperta;
    });
    return;
  }
  if (t.dataset.cdAggiungi) {
    const tipo = t.dataset.cdAggiungi;
    const nuova = M.nuovaVoceCD(stato.saldoCorrente[tipo], CD[tipo].prefisso);
    cambiaCD(tipo, (e) => [...e, nuova]);
    vista.querySelector(`[data-cd-id="${CSS.escape(nuova.id)}"][data-cd-campo="importo"]`)?.focus();
    return;
  }
  if (t.dataset.cdElimina) {
    const tipo = t.dataset.cdElimina;
    const id = t.dataset.cdId;
    const voce = stato.saldoCorrente[tipo].find((x) => x.id === id);
    const vuota = !voce?.importo && !voce?.nota?.trim();
    const elimina = () => cambiaCD(tipo, (e) => e.filter((x) => x.id !== id));
    if (vuota) { elimina(); return; }
    conferma({
      titolo: `Eliminare il ${CD[tipo].singolare}?`,
      testo: `${voce.nota?.trim() ? `"${voce.nota.trim()}" · ` : ''}${euro(voce.importo)}`,
      ok: 'Elimina', pericolo: true, onOk: elimina,
    });
    return;
  }
  if (t.dataset.cartaElimina) {
    const id = t.dataset.cartaElimina;
    const k = (stato.impostazioni.carte || []).find((x) => x.id === id);
    const elimina = () => aggiorna(M.impostaCarte(stato, stato.impostazioni.carte.filter((x) => x.id !== id)));
    if (!k?.plafond) { elimina(); return; }
    conferma({ titolo: `Eliminare "${k.nome}"?`, testo: `Plafond ${euro(k.plafond)}`, ok: 'Elimina', pericolo: true, onOk: elimina });
    return;
  }
  if (t.dataset.vociMese) { dialogoVociMese(t.dataset.vociMese, t.dataset.vociTipo); return; }
  if (t.dataset.vaiMese) { vaiAMese(t.dataset.vaiMese); return; }
  if (t.dataset.modificaFin) { dialogoFinanziamento(finanziamenti().find((x) => x.id === t.dataset.modificaFin), false); return; }
  if (t.dataset.espandiMese) {
    const k = t.dataset.espandiMese;
    const aperto = !ui.mesiAperti.has(k);
    if (aperto) ui.mesiAperti.add(k); else ui.mesiAperti.delete(k);
    t.setAttribute('aria-expanded', aperto);
    t.closest('.mese').classList.toggle('aperta', aperto);
    t.closest('.mese').querySelector('.mese-dettagli').hidden = !aperto;
    return;
  }
  switch (t.dataset.azione) {
    case 'parametri': dialogoMese(t.dataset.mese); break;
    case 'nascondi-chiusura': ui.chiusura = null; render(); break;
    case 'nuova-voce': {
      const id = `v${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      const nuova = { id, nome: '', importo: 0, tipo: ui.tipoVoci, mesi: [] };
      if (ui.tipoVoci === 'EXTRA') nuova.anno = ui.anno.voci;
      dialogoVoce(nuova, ui.anno.voci, true);
      break;
    }
    case 'nuovo-salvadanaio':
      dialogoSalvadanaio({ id: `s${Date.now().toString(36)}`, nome: '', frasi: M.FRASI_SALVADANAIO_PREDEFINITE }, true);
      break;
    case 'nuova-carta': {
      const k = M.nuovaCarta(stato.impostazioni.carte);
      aggiorna(M.impostaCarte(stato, [...(stato.impostazioni.carte || []), k]));
      vista.querySelector(`[data-carta="${CSS.escape(k.id)}"][data-carta-campo="nome"]`)?.select();
      break;
    }
    case 'nuovo-finanziamento':
      dialogoFinanziamento({ id: `f${Date.now().toString(36)}`, nome: '', residuo: 0, rata: 0 }, true);
      break;
    case 'condividi-app': condividiApp(); break;
    case 'copia-link': copiaLink(); break;
    case 'esporta-backup': esportaBackup(); break;
    case 'importa-backup': importaBackup(); break;
    case 'auto-file': scegliFileAuto(); break;
    case 'auto-consenti': backupAutomatico(true); break;
    case 'auto-ripristina': ripristinaAuto(); break;
    case 'esporta-excel': esportaExcel(); break;
    // con dati presenti la compilazione è precompilata e uscendo non cambia nulla: niente conferma
    case 'guidata': apriGuidata(); break;
    case 'cancella-tutto':
      conferma({
        titolo: 'Cancellare tutti i dati?',
        testo: "Tutti i dati dell'app verranno eliminati. Resta solo l'ultimo backup automatico, con i dati di quando hai aperto l'app, finché non ne inserisci di nuovi. Se vuoi conservare quelli attuali, esporta prima un backup.",
        ok: 'Cancella tutto', pericolo: true,
        onOk: () => { ui.chiusura = null; aggiorna(M.vuoto(oggi())); apriGuidata(); },
      });
      break;
    default:
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  const prima = ui.chiusura;
  controllaCambioMese();
  if (ui.chiusura !== prima) render();
  backupAutomatico();
});

// ---------- Avvio ----------

function costruisciNavbar() {
  document.querySelector('.navbar').innerHTML = Object.entries(PAGINE).filter(([, p]) => p.nav).map(([k, p]) =>
    `<button type="button" data-pagina="${k}">${p.icona}<span>${p.nav}</span></button>`).join('');
}

costruisciNavbar();
controllaCambioMese();
render();
// senza dati parte la compilazione guidata
if (M.eVuoto(stato)) apriGuidata();
else chiediRateComprese();
backupAutomatico().then((r) => { if (r.file === 'permesso') permessoAlPrimoTocco(); });
navigator.storage?.persist?.().catch(() => {});

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const avevaController = !!navigator.serviceWorker.controller;
  // updateViaCache 'none': sw.js si controlla sempre in rete, mai dalla cache del browser
  const reg = navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => null);
  // l'app installata sulla schermata Home spesso viene solo ripresa, senza riaprirsi:
  // a ogni ritorno in primo piano si controlla se c'è una versione nuova
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') reg.then((r) => r?.update()).catch(() => {});
  });
  // nuova versione installata: ricarica una volta per usarla
  let ricaricato = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!avevaController || ricaricato) return;
    ricaricato = true;
    location.reload();
  });
}

window.__portafoglio = { get stato() { return stato; }, INFO };
