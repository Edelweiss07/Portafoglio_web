// Test del motore: stessi casi di MotoreTest.kt dell'app Android.  Esegui: node --test test/
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/model.js';

const vicino = (a, b) => assert.ok(Math.abs(a - b) < 0.001, `atteso ${b}, ottenuto ${a}`);

const stato = () => ({
  versione: 5,
  impostazioni: { inizioAnno: 2026, inizioMese: 1, fineAnno: 2026, saldoIniziale: 1000, plafondCarte: 1000, frasi: M.FRASI_PREDEFINITE },
  saldoCorrente: {
    saldo: 2000, residuoCarte: 700,
    crediti: [{ id: 'c1', importo: 60, nota: 'Rimborso' }, { id: 'c2', importo: 40, nota: 'Luca' }],
    debiti: [{ id: 'd1', importo: 200, nota: 'Bonifico' }],
  },
  voci: [
    { id: 'a', nome: 'Assicurazione', importo: -300, tipo: 'PERIODICO', mesi: ['2026-02'] },
    { id: 'b', nome: 'Computer', importo: -1000, tipo: 'EXTRA', mesi: ['2026-03'], anno: 2026 },
  ],
  finanziamenti: [{ id: 'f', nome: 'Auto', residuo: 1000, rata: 100 }],
  salvadanai: [{ id: 'x', nome: 'X', frasi: M.FRASI_SALVADANAIO_PREDEFINITE }, { id: 'y', nome: 'Y', frasi: M.FRASI_SALVADANAIO_PREDEFINITE }],
  mesi: {
    '2026-01': { extra: 0, entrate: 2000, spese: 1400 }, // più 100 di rata
    '2026-04': { extra: 250, salvadanai: { x: 300, y: 200 } },
    '2026-06': { extra: 0, spese: 1600 },
  },
});
/** Stato vuoto senza mese corrente: la proiezione non riporta la Disponibilità. */
const vuotoSenzaRiporto = (oggi) => {
  const { ultimoMeseAperto: _u, ...s } = M.vuoto(oggi);
  return s;
};
const riga = (s, m) => M.proiezione(s).find((r) => r.ym.m === m);

test('saldo contabile', () => {
  const r = M.proiezione(stato());
  assert.deepEqual(r.slice(0, 6).map((x) => x.saldoContabile), [1500, 1700, 1200, 1950, 2450, 2750]);
  vicino(r[0].utile, 500);
  vicino(r[5].utile, 300);
  vicino(r[2].extraVoci, -1000);
  vicino(r[1].periodico, -300);
});

test('finanziamenti e salvadanai', () => {
  const s = stato();
  vicino(riga(s, 1).residuoFinanziamenti, 900);
  vicino(riga(s, 12).residuoFinanziamenti, 0);
  const r = riga(s, 4);
  vicino(r.saldoNettoFinanziamenti, 1950 - 600);
  vicino(r.saldoNettoSalvadanai.x, 1950 - 300);
  vicino(r.saldoNettoSalvadanai.y, 1950 - 500);
  vicino(r.saldoAlNettoSalvadanai, 1950 - 500);
  vicino(r.saldoNettoTotale, 1950 - 600 - 500);
});

test('riepilogo con crediti e debiti; la chiusura porta la disponibilità nel mese dopo', () => {
  const s = stato();
  const r = M.riepilogo(s, { y: 2026, m: 2 });
  vicino(r.crediti, 100);
  vicino(r.debiti, 200);
  vicino(r.saldoNetto, 2000 - 200 + 100);
  vicino(r.speseCarte, 300);
  vicino(r.target, 1700);
  vicino(r.disponibilita, 1900 - 300 - 1700);
  const chiuso = M.chiudiMese(s, { y: 2026, m: 2 });
  vicino(chiuso.mesi['2026-03'].extra, r.disponibilita);
  vicino(riga(chiuso, 2).saldoContabile, 1700);
});

test('applica solo al mese', () => {
  const s = M.impostaCampi(stato(), { y: 2026, m: 3 }, { entrate: 3000 }, 'SOLO_MESE');
  assert.deepEqual(M.proiezione(s).slice(0, 5).map((r) => r.entrate), [2000, 2000, 3000, 2000, 2000]);
});

test('applica fino alla prossima modifica', () => {
  const s = M.impostaCampi(stato(), { y: 2026, m: 3 }, { spese: 1000 }, 'FINO_PROSSIMA');
  assert.deepEqual(M.proiezione(s).slice(0, 7).map((r) => r.spese), [1400, 1400, 1000, 1000, 1000, 1600, 1600]);
});

test('applica a tutti i successivi', () => {
  const s = M.impostaCampi(stato(), { y: 2026, m: 3 }, { spese: 1000, entrate: 2100 }, 'TUTTI');
  const r = M.proiezione(s);
  assert.ok(r.slice(2).every((x) => x.spese === 1000 && x.entrate === 2100));
  vicino(r[1].spese, 1400);
  vicino(r[1].entrate, 2000);
});

test('voce straordinaria solo nel suo anno', () => {
  const v = stato().voci[0];
  const extra = M.cambiaTipo(v, 'EXTRA', 2026);
  assert.equal(M.toggle(extra, { y: 2027, m: 3 }, true), extra);
  assert.deepEqual(M.cambiaAnno(extra, 2027).mesi, ['2027-02']);
  assert.equal(M.cambiaTipo(extra, 'PERIODICO', 2026).anno, undefined);
});

test('elimina salvadanaio', () => {
  const s = M.eliminaSalvadanaio(stato(), 'x');
  vicino(riga(s, 4).saldoNettoTotale, 1950 - 600 - 200);
});

test('apertura nello stesso mese non chiude', () => {
  const a = M.aperturaApp(stato(), { y: 2026, m: 2 });
  assert.equal(a.chiusura, null);
  assert.equal(a.stato.ultimoMeseAperto, '2026-02');
  assert.equal(M.aperturaApp(a.stato, { y: 2026, m: 2 }).stato, a.stato);
});

test('apertura in un mese nuovo chiude il mese precedente', () => {
  const aperto = { ...stato(), ultimoMeseAperto: '2026-02' };
  const atteso = M.riepilogo(aperto, { y: 2026, m: 2 }).disponibilita;
  const { stato: dopo, chiusura } = M.aperturaApp(aperto, { y: 2026, m: 4 });
  assert.deepEqual(chiusura.mese, { y: 2026, m: 2 });
  vicino(chiusura.importo, atteso);
  vicino(dopo.mesi['2026-03'].extra, atteso);
  assert.equal(dopo.mesi['2026-02'], undefined);
  assert.equal(dopo.ultimoMeseAperto, '2026-04');
  assert.equal(M.aperturaApp(dopo, { y: 2026, m: 4 }).chiusura, null);
});

test('al cambio mese le voci del mese nuovo si aggiungono a crediti e debiti', () => {
  const base = stato();
  base.voci.push(
    { id: 'p', nome: 'Rimborso spese', importo: 150, tipo: 'PERIODICO', mesi: ['2026-03'] },
    { id: 'z', nome: 'Vecchia', importo: -50, tipo: 'EXTRA', mesi: ['2026-03'], anno: 2025 },
  );
  const aperto = { ...base, ultimoMeseAperto: '2026-02' };
  const atteso = M.riepilogo(aperto, { y: 2026, m: 2 }).disponibilita;
  const { stato: dopo, chiusura } = M.aperturaApp(aperto, { y: 2026, m: 3 });
  vicino(chiusura.importo, atteso);
  vicino(dopo.mesi['2026-03'].extra, atteso);
  assert.equal(chiusura.vociAggiunte, 2);
  const c = dopo.saldoCorrente;
  // quelli già presenti restano uguali, in testa
  assert.deepEqual(c.crediti.slice(0, 2), base.saldoCorrente.crediti);
  assert.deepEqual(c.debiti.slice(0, 1), base.saldoCorrente.debiti);
  assert.deepEqual(c.crediti.slice(2).map((x) => [x.importo, x.nota]), [[150, 'Rimborso spese']]);
  assert.deepEqual(c.debiti.slice(1).map((x) => [x.importo, x.nota]), [[1000, 'Computer']]);
  assert.equal(new Set(c.crediti.map((x) => x.id)).size, c.crediti.length);
  assert.equal(new Set(c.debiti.map((x) => x.id)).size, c.debiti.length);
  // riaprendo nello stesso mese non si aggiunge nulla
  assert.equal(M.aperturaApp(dopo, { y: 2026, m: 3 }).stato, dopo);
});

test('vociDelMese: singole voci che compongono Periodico ed Extra', () => {
  const s = stato();
  s.voci.push({ id: 'z', nome: 'Vecchia', importo: -50, tipo: 'EXTRA', mesi: ['2026-03'], anno: 2025 });
  assert.deepEqual(M.vociDelMese(s, { y: 2026, m: 3 }, 'EXTRA').map((v) => v.id), ['b']);
  assert.deepEqual(M.vociDelMese(s, { y: 2026, m: 3 }, 'PERIODICO'), []);
  assert.deepEqual(M.vociDelMese(s, { y: 2026, m: 2 }, 'PERIODICO').map((v) => v.id), ['a']);
  const r = riga(s, 3);
  vicino(M.vociDelMese(s, r.ym, 'EXTRA').reduce((a, v) => a + v.importo, 0), r.extraVoci);
});

test('apertura nello stesso mese non aggiunge crediti e debiti', () => {
  const a = M.aperturaApp({ ...stato(), ultimoMeseAperto: '2026-02' }, { y: 2026, m: 2 });
  assert.deepEqual(a.stato.saldoCorrente, stato().saldoCorrente);
});

test('frasi motivazionali: soglie negative sotto, positive sopra', () => {
  const f = [{ soglia: 0, testo: 'pari' }, { soglia: -500, testo: 'sotto' }, { soglia: -1000, testo: 'molto sotto' }, { soglia: 500, testo: 'sopra' }];
  assert.equal(M.frasePer(-2000, f), 'molto sotto'); // sotto entrambe le negative: la più bassa
  assert.equal(M.frasePer(-1000, f), 'sotto'); // -1000 non è minore di -1000
  assert.equal(M.frasePer(-501, f), 'sotto');
  assert.equal(M.frasePer(-500, f), null); // nessuna soglia superata
  assert.equal(M.frasePer(-1, f), null);
  assert.equal(M.frasePer(0, f), 'pari');
  assert.equal(M.frasePer(499, f), 'pari');
  assert.equal(M.frasePer(500, f), 'sopra');
  assert.equal(M.frasePer(800, f), 'sopra');
  assert.equal(M.frasePer(800, []), null);
  // una frase vuota non mostra nulla e non estende la frase precedente
  const g = [{ soglia: 0, testo: 'pari' }, { soglia: 100, testo: '' }, { soglia: 500, testo: 'sopra' }];
  assert.equal(M.frasePer(50, g), 'pari');
  assert.equal(M.frasePer(200, g), null);
  assert.equal(M.frasePer(600, g), 'sopra');
});

test('avanzamento salvadanaio', () => {
  const s = stato();
  s.salvadanai[0].obiettivo = 1200;
  s.salvadanai[0].scadenza = '2026-10';
  const r = M.proiezione(s);
  const a = M.avanzamento(s, r, 'x', { y: 2026, m: 4 });
  vicino(a.saldo, 300);
  vicino(a.percentuale, 25);
  vicino(a.mancante, 900);
  assert.equal(a.mesiRimanenti, 6);
  vicino(a.quotaMensile, 150);
  assert.equal(a.frase, 'Buon inizio! Un quarto della strada è già fatto.');
  const tardi = M.avanzamento(s, r, 'x', { y: 2026, m: 11 });
  assert.equal(tardi.mesiRimanenti, 0);
  assert.equal(tardi.quotaMensile, null);
  assert.equal(M.avanzamento(stato(), r, 'y', { y: 2026, m: 4 }), null);
});

test('compilazione guidata crea lo stato', () => {
  const r = {
    inizio: { y: 2026, m: 11 }, anni: 3,
    saldoIniziale: 3000, residuo: 5000, rata: 200,
    entrate: 2200, spese: 1300,
    corrente: { saldo: 3100, debiti: 120, crediti: 0, residuoCarte: 900 }, plafond: 1500,
    periodiche: [{ nome: 'Tredicesima', importo: 2000, entrata: true, mese: 12 }, { nome: 'Bollo auto', importo: 200, entrata: false, mese: 2 }, { nome: '', importo: 50, mese: 1 }],
    straordinarie: [{ nome: 'Lavatrice', importo: 450, entrata: false, mese: 3, anno: 2027 }],
    salvadanai: [{ nome: 'Emergenze', saldo: 1000, obiettivo: 4500, scadenzaMese: 12, scadenzaAnno: 2027 }, { nome: ' ' }],
  };
  const s = M.daCompilazione(r, { y: 2026, m: 11 });
  assert.equal(s.impostazioni.fineAnno, 2029);
  assert.deepEqual(s.voci.map((v) => [v.nome, v.importo, v.tipo]), [['Tredicesima', 2000, 'PERIODICO'], ['Bollo auto', -200, 'PERIODICO'], ['Lavatrice', -450, 'EXTRA']]);
  assert.deepEqual(s.voci[1].mesi, ['2027-02', '2028-02', '2029-02']);
  assert.deepEqual(s.voci[0].mesi, ['2026-12', '2027-12', '2028-12', '2029-12']);
  assert.equal(s.salvadanai.length, 1);
  assert.equal(s.salvadanai[0].scadenza, '2027-12');
  const righe = M.proiezione(s);
  vicino(righe[0].saldoContabile, 3000 + 700);
  // dicembre riparte dal Saldo disponibile di novembre: 3100 − 120 − 600 di carte
  vicino(righe[1].extraPrecedente, 2380 - 3700);
  vicino(righe[1].saldoContabile, 2380 + 700 + 2000);
  vicino(righe[0].residuoFinanziamenti, 4800);
  vicino(righe[0].saldoNettoTotale, 3700 - 4800 - 1000);
  assert.deepEqual(s.saldoCorrente.debiti, [{ id: 'd1', importo: 120, nota: 'Debito' }]);
  assert.deepEqual(s.saldoCorrente.crediti, []);
  vicino(M.riepilogo(s, { y: 2026, m: 11 }, righe).saldoNetto, 3100 - 120);
  assert.equal(s.ultimoMeseAperto, '2026-11');
  assert.equal(M.eVuoto(s), false);
  assert.equal(M.eVuoto(M.vuoto({ y: 2026, m: 11 })), true);
});

test('backup: andata e ritorno e migrazione dalla versione 1', () => {
  const s = M.daCompilazione({ inizio: { y: 2026, m: 1 }, anni: 2, entrate: 2000, spese: 1000, periodiche: [{ nome: 'A', importo: 5, mese: 3 }], salvadanai: [{ nome: 'B', saldo: 1 }] }, { y: 2026, m: 1 });
  assert.deepEqual(M.normalizza(JSON.parse(JSON.stringify(s))), s);
  const v1 = {
    impostazioni: { inizioAnno: 2026, inizioMese: 10, fineAnno: 2027, saldoIniziale: 100, residuoIniziale: 0, valoreBuono: 7, plafondCarte: 1600 },
    saldoCorrente: { saldo: 1, nonAddebitato: 0, nonAccreditato: 0, buoniResidui: 0, welfare: 0, residuoCarte: 0 },
    voci: [{ id: 'e', nome: 'Casa', importo: -5, tipo: 'EXTRA', mesi: [] }],
    mesi: { '2026-10': { utile: 550, extra: 0, salvPapa: 10 } },
  };
  const n = M.normalizza(v1);
  assert.deepEqual(n.mesi['2026-10'], { extra: 0, entrate: 550, spese: 0, salvadanai: { papa: 10 } });
  assert.equal(n.voci[0].anno, 2026);
  assert.deepEqual(n.salvadanai.map((x) => x.nome), ['Papà', 'Diana']);
  assert.deepEqual(n.finanziamenti, []);
  assert.throws(() => M.normalizza({ a: 1 }));
});

test('voce periodica: un mese attivato vale anche negli anni successivi', () => {
  const v = { id: 'b', nome: 'Bollette', importo: -150, tipo: 'PERIODICO', mesi: [] };
  const t = M.toggle(v, { y: 2026, m: 11 }, true, 2028);
  assert.deepEqual(t.mesi, ['2026-11', '2027-11', '2028-11']);
  // disattivare da un anno in poi lascia intatti gli anni precedenti
  assert.deepEqual(M.toggle(t, { y: 2027, m: 11 }, false, 2028).mesi, ['2026-11']);
  // senza fineAnno resta il comportamento di un solo anno
  assert.deepEqual(M.toggle(v, { y: 2026, m: 11 }, true).mesi, ['2026-11']);
});

test('voce periodica su tutti i mesi: sottratta ogni mese per tutto il periodo', () => {
  const s = vuotoSenzaRiporto({ y: 2026, m: 1 });
  s.impostazioni.fineAnno = 2028;
  s.impostazioni.saldoIniziale = 10000;
  const v = M.tuttiIMesi({ id: 'b', nome: 'Bollette', importo: -100, tipo: 'PERIODICO', mesi: [] }, 2026, true, 2028);
  assert.equal(v.mesi.length, 36);
  const r = M.proiezione(M.salvaVoce(s, v));
  assert.equal(r.at(-1).saldoContabile, 10000 - 36 * 100);
});

test('allungare il periodo ripete le voci periodiche negli anni nuovi', () => {
  const s = M.vuoto({ y: 2026, m: 1 });
  s.impostazioni.fineAnno = 2027;
  s.voci = [
    { id: 'a', nome: 'RCA', importo: -450, tipo: 'PERIODICO', mesi: ['2026-03', '2027-03'] },
    { id: 'e', nome: 'Lavatrice', importo: -450, tipo: 'EXTRA', anno: 2027, mesi: ['2027-05'] },
  ];
  const n = M.cambiaFineAnno(s, 2029);
  assert.equal(n.impostazioni.fineAnno, 2029);
  assert.deepEqual(n.voci[0].mesi, ['2026-03', '2027-03', '2028-03', '2029-03']);
  assert.deepEqual(n.voci[1].mesi, ['2027-05']);
  assert.deepEqual(M.cambiaFineAnno(s, 2026).voci, s.voci);
});

test('compilazione guidata precompilata: senza modifiche restituisce gli stessi calcoli', () => {
  const s = { ...stato(), ultimoMeseAperto: '2026-04' };
  s.impostazioni.fineAnno = 2028;
  s.voci.push({ id: 't', nome: 'TARI', importo: -125, tipo: 'PERIODICO', mesi: ['2026-05', '2026-11', '2027-05', '2027-11', '2028-05', '2028-11'] });
  s.voci[0].mesi = ['2026-02', '2027-02', '2028-02'];
  s.salvadanai[0].obiettivo = 1000;
  s.salvadanai[0].scadenza = '2027-06';
  s.salvadanai[1].frasi = [{ soglia: 0, testo: 'Mia frase' }];
  s.impostazioni.frasi = [{ soglia: 0, testo: 'Frase personale' }];
  const oggi = { y: 2026, m: 4 };
  const r = M.aCompilazione(s, oggi);
  assert.deepEqual(r.inizio, { y: 2026, m: 1 });
  assert.equal(r.anni, 2);
  assert.equal(r.entrate, 2000);
  assert.deepEqual(r.finanziamenti, [{ id: 'f', nome: 'Auto', residuo: 1000, rata: 100 }]);
  const tari = r.periodiche.find((v) => v.nome === 'TARI');
  assert.deepEqual([tari.mese, tari.altriMesi, tari.entrata, tari.importo], [5, [11], false, 125]);
  assert.equal(r.salvadanai[1].senzaScadenza, true);

  const n = M.daCompilazione(r, oggi);
  const a = M.proiezione(s);
  const b = M.proiezione(n);
  assert.equal(a.length, b.length);
  a.forEach((x, i) => {
    vicino(b[i].saldoContabile, x.saldoContabile);
    vicino(b[i].saldoNettoTotale, x.saldoNettoTotale);
  });
  const perId = (st) => Object.fromEntries(st.voci.map((v) => [v.id, v]));
  assert.deepEqual(perId(n), perId(s));
  assert.equal(n.salvadanai[0].scadenza, '2027-06');
  assert.equal(n.salvadanai[1].scadenza, undefined);
  assert.deepEqual(n.salvadanai[1].frasi, s.salvadanai[1].frasi);
  assert.deepEqual(n.impostazioni.frasi, s.impostazioni.frasi);
  assert.deepEqual(n.saldoCorrente, s.saldoCorrente);
  const { '2026-01': primoN, ...restoN } = n.mesi;
  const { '2026-01': primoS, ...restoS } = s.mesi;
  assert.deepEqual(restoN, restoS);
  assert.deepEqual({ ...primoN, salvadanai: undefined }, { ...primoS, salvadanai: undefined });
});

test('compilazione precompilata: salvadanaio tolto e voci nuove senza id in conflitto', () => {
  const s = stato();
  const r = M.aCompilazione(s, { y: 2026, m: 1 });
  r.salvadanai = r.salvadanai.filter((x) => x.id !== 'y');
  r.periodiche.push({ nome: 'Nuova', importo: 10, mese: 7 });
  r.salvadanai.push({ nome: 'Nuovo', saldo: 5 });
  const n = M.daCompilazione(r, { y: 2026, m: 1 });
  assert.deepEqual(n.mesi['2026-04'].salvadanai, { x: 300 });
  const ids = [...n.voci, ...n.salvadanai].map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('più finanziamenti: residui separati e totale', () => {
  const s = stato();
  s.finanziamenti.push({ id: 'g', nome: 'Divano', residuo: 250, rata: 100 });
  const r = M.proiezione(s);
  assert.deepEqual(r.slice(0, 4).map((x) => x.finanziamenti.g.residuo), [150, 50, 0, 0]);
  assert.deepEqual(r.slice(0, 4).map((x) => x.rata), [200, 200, 150, 100]);
  vicino(r[3].residuoFinanziamenti, 600);
  // rata cambiata da aprile in poi solo per l'auto
  const n = M.salvaMese(s, { y: 2026, m: 4 }, 250, { f: 200, g: 100 }, {}, 'FINO_PROSSIMA');
  assert.deepEqual(n.mesi['2026-04'].rate, { f: 200 });
  assert.deepEqual(M.proiezione(n).slice(2, 6).map((x) => x.finanziamenti.f.residuo), [700, 500, 300, 100]);
  // tornare alla rata ereditata toglie la modifica
  assert.equal(M.salvaMese(n, { y: 2026, m: 4 }, 250, { f: 100 }, {}, 'FINO_PROSSIMA').mesi['2026-04'].rate, undefined);
  const e = M.eliminaFinanziamento(n, 'f');
  assert.equal(e.mesi['2026-04'].rate, undefined);
  vicino(M.proiezione(e)[0].residuoFinanziamenti, 150);
});

test('estinzione dei finanziamenti: dal più basso, senza andare in negativo', () => {
  const s = vuotoSenzaRiporto({ y: 2026, m: 1 });
  s.impostazioni.saldoIniziale = 0;
  s.mesi['2026-01'] = { extra: 0, entrate: 1000, spese: 250 };
  s.finanziamenti = [
    { id: 'grande', nome: 'Auto', residuo: 3000, rata: 200 },
    { id: 'piccolo', nome: 'Telefono', residuo: 600, rata: 50 },
  ];
  const righe = M.proiezione(s);
  const e = M.estinzioni(s, righe, { y: 2026, m: 1 });
  assert.deepEqual(e.map((x) => x.id), ['piccolo', 'grande']);
  // telefono: primo mese con saldo ≥ residuo (saldo 500·n, residuo 600 − 50·n) → n = 2 (febbraio)
  assert.equal(e[0].chiave, '2026-02');
  vicino(e[0].importo, 500);
  // auto, dopo il telefono: 500·n − (600 − 50·n) − (3000 − 200·n) ≥ 0 → n ≥ 4.8 → maggio
  assert.equal(e[1].chiave, '2026-05');
  vicino(e[1].importo, 2000);
  // dal mese corrente in poi
  assert.equal(M.estinzioni(s, righe, { y: 2026, m: 7 })[0].chiave, '2026-07');
  // una spesa a giugno: l'auto estinta prima manderebbe in negativo giugno e luglio → agosto
  s.voci = [{ id: 'v', nome: 'Spesa', importo: -2000, tipo: 'EXTRA', anno: 2026, mesi: ['2026-06'] }];
  const e2 = M.estinzioni(s, M.proiezione(s), { y: 2026, m: 1 });
  assert.deepEqual(e2.map((x) => x.chiave), ['2026-02', '2026-08']);
  // impossibile: resta senza mese
  s.impostazioni.saldoIniziale = -100000;
  assert.deepEqual(M.estinzioni(s, M.proiezione(s), { y: 2026, m: 1 }).map((x) => x.indice), [null, null]);
});

test('backup: finanziamenti verso e dalla versione Android', () => {
  // backup con un solo residuo e rate mese per mese → un finanziamento
  const vecchio = {
    versione: 5,
    impostazioni: { inizioAnno: 2026, inizioMese: 1, fineAnno: 2026, saldoIniziale: 0, residuoIniziale: 1000, plafondCarte: 0 },
    saldoCorrente: { saldo: 0, nonAddebitato: 0, nonAccreditato: 0, buoniResidui: 0, welfare: 0, residuoCarte: 0 },
    voci: [], salvadanai: [],
    mesi: { '2026-01': { extra: 0, rata: 100 }, '2026-05': { extra: 0, rata: 150 } },
  };
  const n = M.normalizza(vecchio);
  assert.deepEqual(n.finanziamenti, [{ id: 'f1', nome: 'Finanziamento', residuo: 1000, rata: 100 }]);
  assert.deepEqual(n.mesi, { '2026-05': { extra: 0, rate: { f1: 150 } } });
  assert.deepEqual(M.proiezione(n).map((r) => r.residuoFinanziamenti).slice(0, 6), [900, 800, 700, 600, 450, 300]);
  // il backup contiene anche i campi Android, ma rileggendolo vale l'elenco
  const s = stato();
  s.finanziamenti.push({ id: 'g', nome: 'Divano', residuo: 250, rata: 100 });
  const b = M.perBackup(s);
  assert.equal(b.impostazioni.residuoIniziale, 1250);
  assert.equal(b.mesi['2026-01'].rata, 200);
  assert.equal(b.mesi['2026-03'].rata, 150);
  assert.equal(b.mesi['2026-04'].rata, 100);
  const android = M.normalizza({ ...b, finanziamenti: undefined });
  assert.deepEqual(M.proiezione(android).map((r) => r.residuoFinanziamenti), M.proiezione(s).map((r) => r.residuoFinanziamenti));
  const r = M.normalizza(JSON.parse(JSON.stringify(b)));
  assert.deepEqual(r.finanziamenti, s.finanziamenti);
  assert.deepEqual(r.mesi, s.mesi);
});

test('compilazione guidata: più finanziamenti', () => {
  const s = M.daCompilazione({
    inizio: { y: 2026, m: 1 }, anni: 1,
    finanziamenti: [{ nome: 'Auto', residuo: 5000, rata: 200 }, { nome: '', residuo: 300, rata: 30 }, { nome: '', residuo: 0, rata: 0 }],
  }, { y: 2026, m: 1 });
  assert.deepEqual(s.finanziamenti.map((f) => [f.nome, f.residuo, f.rata]), [['Auto', 5000, 200], ['Finanziamento', 300, 30]]);
  const r = M.aCompilazione(s, { y: 2026, m: 1 });
  assert.deepEqual(M.daCompilazione(r, { y: 2026, m: 1 }).finanziamenti, s.finanziamenti);
});

test('riordino delle voci', () => {
  const s = stato();
  s.voci.push({ id: 'c', nome: 'Bollo', importo: -200, tipo: 'PERIODICO', mesi: [] });
  // solo le periodiche (a, c) cambiano posto; la straordinaria b resta in mezzo
  assert.deepEqual(M.riordinaVoci(s, ['c', 'a']).voci.map((v) => v.id), ['c', 'b', 'a']);
  assert.equal(M.riordinaVoci(s, ['c', 'zz']), s);
});

test('estinzione attivata: residuo pagato e utile senza più la rata', () => {
  const s = vuotoSenzaRiporto({ y: 2026, m: 1 });
  s.mesi['2026-01'] = { extra: 0, entrate: 1000, spese: 250 };
  s.finanziamenti = [
    { id: 'grande', nome: 'Auto', residuo: 3000, rata: 200 },
    { id: 'piccolo', nome: 'Telefono', residuo: 600, rata: 50 },
  ];
  const base = M.proiezione(s);
  const e = M.estinzioni(s, base, { y: 2026, m: 1 });
  const n = M.impostaEstinzione(s, 'piccolo', e[0].chiave);
  const r = M.proiezione(n);
  // febbraio: 1000 − 500 (residuo pagato); marzo: +500 di utile +50 di rata risparmiata
  assert.deepEqual(r.slice(0, 4).map((x) => x.saldoContabile), [500, 500, 1050, 1600]);
  assert.deepEqual(r.slice(0, 3).map((x) => x.finanziamenti.piccolo.residuo), [550, 0, 0]);
  vicino(r[1].estinzione, 500);
  assert.deepEqual(r.slice(0, 3).map((x) => x.utile), [500, 500, 550]);
  assert.deepEqual(r.slice(0, 3).map((x) => x.rata), [250, 250, 200]);
  // ogni mese il saldo è quello di prima meno il residuo che non c'è più
  r.forEach((x, i) => { if (i >= 1) vicino(x.saldoContabile, base[i].saldoContabile - base[i].finanziamenti.piccolo.residuo); });
  assert.ok(r.every((x) => x.saldoContabile >= 0));
  // i punti restano quelli calcolati senza estinzioni
  assert.deepEqual(M.estinzioni(n, r, { y: 2026, m: 1 }).map((x) => x.chiave), e.map((x) => x.chiave));
  // entrambe attive: mai in negativo
  const tutte = M.impostaEstinzione(n, 'grande', e[1].chiave);
  assert.ok(M.proiezione(tutte).every((x) => x.saldoContabile >= 0));
  assert.equal(M.proiezione(tutte).at(-1).residuoFinanziamenti, 0);
  // backup e disattivazione
  assert.deepEqual(M.normalizza(JSON.parse(JSON.stringify(M.perBackup(tutte)))).finanziamenti, tutte.finanziamenti);
  assert.deepEqual(M.impostaEstinzione(n, 'piccolo', null), s);
});

test('minimo e massimo della proiezione', () => {
  const s = stato();
  const r = M.proiezione(s);
  const mm = M.minimoMassimo(r);
  const valori = r.map((x) => x.saldoContabile);
  vicino(mm.minimo.valore, Math.min(...valori));
  vicino(mm.massimo.valore, Math.max(...valori));
  assert.equal(mm.minimo.chiave, r[valori.indexOf(Math.min(...valori))].chiave);
  assert.equal(mm.massimo.indice, valori.indexOf(Math.max(...valori)));
  assert.equal(M.minimoMassimo([]), null);
  // a parità vale il primo mese
  const piatte = [{ chiave: '2026-01', ym: { y: 2026, m: 1 }, saldoContabile: 5 }, { chiave: '2026-02', ym: { y: 2026, m: 2 }, saldoContabile: 5 }];
  assert.equal(M.minimoMassimo(piatte).minimo.chiave, '2026-01');
  assert.equal(M.minimoMassimo(piatte).massimo.chiave, '2026-01');
});

test('frasi del minimo e del massimo: predefinite, backup e compilazione', () => {
  const s = M.normalizza(stato());
  assert.deepEqual(s.impostazioni.frasiMinimo, M.FRASI_MINIMO_PREDEFINITE);
  assert.deepEqual(s.impostazioni.frasiMassimo, M.FRASI_MASSIMO_PREDEFINITE);
  assert.deepEqual(M.vuoto({ y: 2026, m: 1 }).impostazioni.frasiMinimo, M.FRASI_MINIMO_PREDEFINITE);
  const mie = [{ soglia: 0, testo: 'mai sotto zero' }];
  s.impostazioni.frasiMinimo = mie;
  const riletto = M.normalizza(JSON.parse(JSON.stringify(M.perBackup(s))));
  assert.deepEqual(riletto.impostazioni.frasiMinimo, mie);
  const rifatto = M.daCompilazione(M.aCompilazione(s, { y: 2026, m: 1 }), { y: 2026, m: 1 });
  assert.deepEqual(rifatto.impostazioni.frasiMinimo, mie);
  assert.deepEqual(rifatto.impostazioni.frasiMassimo, M.FRASI_MASSIMO_PREDEFINITE);
  assert.equal(M.frasePer(-1500, M.FRASI_MINIMO_PREDEFINITE), M.FRASI_MINIMO_PREDEFINITE[0].testo);
  assert.equal(M.frasePer(400, M.FRASI_MINIMO_PREDEFINITE), M.FRASI_MINIMO_PREDEFINITE[2].testo);
});

test('crediti e debiti: migrazione, backup per Android e compilazione', () => {
  // backup vecchio (o Android): Non accreditato / Non addebitato → una voce; buoni e welfare spariscono
  const vecchio = {
    versione: 5,
    impostazioni: { inizioAnno: 2026, inizioMese: 1, fineAnno: 2026, saldoIniziale: 0, plafondCarte: 0 },
    saldoCorrente: { saldo: 500, nonAddebitato: 30, nonAccreditato: 70, buoniResidui: 9, welfare: 100, residuoCarte: 0 },
    voci: [], salvadanai: [], mesi: { '2026-01': { extra: 0, entrate: 10, valoreBuono: 8 } },
  };
  const n = M.normalizza(vecchio);
  assert.deepEqual(n.saldoCorrente, {
    saldo: 500, residuoCarte: 0,
    crediti: [{ id: 'c1', importo: 70, nota: 'Non accreditato' }],
    debiti: [{ id: 'd1', importo: 30, nota: 'Non addebitato' }],
  });
  assert.deepEqual(n.mesi['2026-01'], { extra: 0, entrate: 10 });
  vicino(M.riepilogo(n, { y: 2026, m: 1 }).saldoNetto, 540);
  // il backup ha gli elenchi e i totali per l'app Android; rileggendolo valgono gli elenchi
  const s = M.normalizza(stato());
  const b = JSON.parse(JSON.stringify(M.perBackup(s)));
  assert.equal(b.saldoCorrente.nonAccreditato, 100);
  assert.equal(b.saldoCorrente.nonAddebitato, 200);
  assert.deepEqual(M.normalizza(b).saldoCorrente, s.saldoCorrente);
  // la compilazione guidata scrive solo i totali: l'elenco resta se il totale non cambia
  const ym = { y: 2026, m: 1 };
  const rifatto = M.daCompilazione(M.aCompilazione(s, ym), ym);
  assert.deepEqual(rifatto.saldoCorrente.crediti, s.saldoCorrente.crediti);
  const r = M.aCompilazione(s, ym);
  r.corrente.crediti = 150;
  assert.deepEqual(M.daCompilazione(r, ym).saldoCorrente.crediti, [{ id: 'c1', importo: 150, nota: 'Credito' }]);
  assert.deepEqual(M.nuovaVoceCD(s.saldoCorrente.crediti, 'c'), { id: 'c3', importo: 0, nota: '' });
  vicino(M.totaleVoci([{ importo: 1.5 }, { importo: 2 }, {}]), 3.5);
});

// ---------- Voci periodiche: modifiche ed eliminazioni di un solo anno ----------

const triennale = () => ({
  ...stato(),
  impostazioni: { ...stato().impostazioni, fineAnno: 2028 },
  voci: [{ id: 'a', nome: 'Assicurazione', importo: -300, tipo: 'PERIODICO', mesi: ['2026-02', '2027-02', '2028-02'] }],
});

test('modificare importo di una periodica esistente vale solo per l\'anno mostrato', () => {
  const s = triennale();
  const v = s.voci[0];
  const n = M.modificaVoceNellAnno(s, v, { ...v, importo: -400 }, 2027);
  assert.equal(n.voci.length, 2);
  const [vecchia, nuova] = n.voci;
  assert.deepEqual(vecchia.anni, [2026, 2028]);
  assert.deepEqual(vecchia.mesi, ['2026-02', '2028-02']);
  assert.equal(vecchia.importo, -300);
  assert.deepEqual(nuova.anni, [2027]);
  assert.deepEqual(nuova.mesi, ['2027-02']);
  assert.equal(nuova.importo, -400);
  assert.notEqual(nuova.id, vecchia.id);
  // nella pagina di ogni anno compare una sola delle due
  assert.deepEqual([2026, 2027, 2028].map((y) => n.voci.filter((x) => M.voceNellAnno(x, y)).map((x) => x.importo)), [[-300], [-400], [-300]]);
  const r = M.proiezione(n);
  assert.deepEqual(r.filter((x) => x.ym.m === 2).map((x) => x.periodico), [-300, -400, -300]);
  // il backup conserva gli anni
  assert.deepEqual(M.normalizza(JSON.parse(JSON.stringify(n))).voci.map((x) => x.anni), [[2026, 2028], [2027]]);
});

test('i mesi di una periodica esistente cambiano solo nell\'anno mostrato', () => {
  const s = triennale();
  const v = M.toggle(s.voci[0], { y: 2026, m: 5 }, true);
  assert.deepEqual(v.mesi, ['2026-02', '2026-05', '2027-02', '2028-02']);
  // voce nuova: con fineAnno si ripetono negli anni successivi
  assert.deepEqual(M.toggle(s.voci[0], { y: 2027, m: 5 }, true, 2028).mesi, ['2026-02', '2027-02', '2027-05', '2028-02', '2028-05']);
  // senza cambiare nome o importo la voce non si divide e gli altri anni restano com'erano
  const n = M.modificaVoceNellAnno(s, s.voci[0], M.toggle(s.voci[0], { y: 2026, m: 5 }, true), 2026);
  assert.equal(n.voci.length, 1);
  assert.deepEqual(n.voci[0].mesi, ['2026-02', '2026-05', '2027-02', '2028-02']);
});

test('eliminare una periodica esistente la toglie solo dall\'anno mostrato', () => {
  const s = triennale();
  let n = M.eliminaVoceNellAnno(s, 'a', 2027);
  assert.deepEqual(n.voci[0].anni, [2026, 2028]);
  assert.deepEqual(n.voci[0].mesi, ['2026-02', '2028-02']);
  n = M.eliminaVoceNellAnno(n, 'a', 2026);
  n = M.eliminaVoceNellAnno(n, 'a', 2028);
  assert.equal(n.voci.length, 0);
});

test('periodica diventata straordinaria in un anno resta periodica negli altri', () => {
  const s = triennale();
  const v = s.voci[0];
  const n = M.modificaVoceNellAnno(s, v, M.cambiaTipo(v, 'EXTRA', 2026), 2026);
  assert.deepEqual(n.voci.map((x) => [x.tipo, x.mesi, x.anno ?? null, x.anni ?? null]),
    [['PERIODICO', ['2027-02', '2028-02'], null, [2027, 2028]], ['EXTRA', ['2026-02'], 2026, null]]);
});

test('allungare il periodo estende le periodiche limitate solo se comprendono l\'ultimo anno', () => {
  const s = { ...triennale(), voci: [
    { id: 'a', nome: 'A', importo: -1, tipo: 'PERIODICO', mesi: ['2026-02', '2028-02'], anni: [2026, 2028] },
    { id: 'b', nome: 'B', importo: -1, tipo: 'PERIODICO', mesi: ['2027-03'], anni: [2027] },
  ] };
  const n = M.cambiaFineAnno(s, 2029);
  assert.deepEqual(n.voci[0].anni, [2026, 2028, 2029]);
  assert.deepEqual(n.voci[0].mesi, ['2026-02', '2028-02', '2029-02']);
  assert.deepEqual(n.voci[1].mesi, ['2027-03']);
});

// ---------- Carte di credito ----------

test('più carte di credito: plafond totale, backup e compatibilità', () => {
  const s = M.impostaCarte(stato(), [{ id: 'k1', nome: 'Visa', plafond: 1500 }, { id: 'k2', nome: 'Amex', plafond: 500 }]);
  assert.equal(s.impostazioni.plafondCarte, 2000);
  assert.equal(M.riepilogo(s, { y: 2026, m: 1 }).speseCarte, 2000 - 700);
  const letto = M.normalizza(JSON.parse(JSON.stringify(M.perBackup(s))));
  assert.deepEqual(letto.impostazioni.carte.map((k) => k.nome), ['Visa', 'Amex']);
  // backup dell'app Android: solo il plafond totale → una carta
  const android = M.normalizza(JSON.parse(JSON.stringify(stato())));
  assert.deepEqual(android.impostazioni.carte, [{ id: 'k1', nome: 'Carta di credito', plafond: 1000 }]);
  // totale cambiato fuori dalla web app: vale il totale
  const cambiato = JSON.parse(JSON.stringify(s));
  cambiato.impostazioni.plafondCarte = 1800;
  assert.deepEqual(M.normalizza(cambiato).impostazioni.carte.map((k) => k.plafond), [1800]);
  assert.equal(M.nuovaCarta(s.impostazioni.carte).id, 'k3');
});

test('la compilazione guidata conserva le carte se il totale non cambia', () => {
  const s = M.impostaCarte(stato(), [{ id: 'k1', nome: 'Visa', plafond: 1500 }, { id: 'k2', nome: 'Amex', plafond: 500 }]);
  const r = M.aCompilazione(s, { y: 2026, m: 1 });
  assert.equal(r.plafond, 2000);
  assert.equal(M.daCompilazione(r, { y: 2026, m: 1 }).impostazioni.carte.length, 2);
  const una = M.daCompilazione({ ...r, plafond: 900 }, { y: 2026, m: 1 }).impostazioni;
  assert.deepEqual([una.carte.length, una.plafondCarte], [1, 900]);
});

test('al cambio del mese il plafond di ogni carta va nei Debiti', () => {
  const s = { ...M.impostaCarte(stato(), [{ id: 'k1', nome: 'Visa', plafond: 1500 }, { id: 'k2', nome: 'Amex', plafond: 0 }]), ultimoMeseAperto: '2026-01' };
  const { stato: dopo, chiusura } = M.aperturaApp(s, { y: 2026, m: 3 });
  assert.equal(chiusura.carteAggiunte, 1);
  const ultimo = dopo.saldoCorrente.debiti.at(-1);
  assert.deepEqual([ultimo.importo, ultimo.nota], [1500, 'Plafond Visa']);
  // la Disponibilità del mese chiuso non cambia
  vicino(chiusura.importo, M.riepilogo(s, { y: 2026, m: 1 }).disponibilita);
  // stesso mese: niente di nuovo
  assert.equal(M.aperturaApp(dopo, { y: 2026, m: 3 }).stato, dopo);
});

// ---------- Rate nell'utile ----------

/** Saldo con la regola delle versioni fino alla 1.5: rate già comprese nelle Spese fisse, risparmiate dopo l'estinzione. */
const saldiVecchi = (s) => {
  let saldo = s.impostazioni.saldoIniziale;
  const senza = M.proiezione(M.senzaEstinzioni(s));
  return M.proiezione(s).map((r, i) => {
    saldo += r.entrate - r.spese + r.extra + r.periodico - r.estinzione + (senza[i].rata - r.rata);
    return saldo;
  });
};
const vecchioStato = () => {
  const s = stato();
  s.mesi['2026-01'].spese = 1500;
  s.mesi['2026-06'].spese = 1700;
  s.finanziamenti = [{ id: 'f', nome: 'Auto', residuo: 5000, rata: 100 }, { id: 'g', nome: 'Divano', residuo: 5000, rata: 50 }];
  s.mesi['2026-08'] = { extra: 0, rate: { f: 200 } };
  return s;
};

test('utile: toglie le rate finché c\'è un residuo', () => {
  const s = vuotoSenzaRiporto({ y: 2026, m: 1 });
  s.mesi['2026-01'] = { extra: 0, entrate: 2000, spese: 1500 };
  s.finanziamenti = [{ id: 'f', nome: 'Auto', residuo: 250, rata: 100 }];
  const r = M.proiezione(s);
  assert.deepEqual(r.slice(0, 4).map((x) => x.utile), [400, 400, 450, 500]);
  assert.deepEqual(r.slice(0, 4).map((x) => x.saldoContabile), [400, 800, 1250, 1750]);
});

test('dati di prima: le rate escono dalle Spese fisse e il saldo non cambia', () => {
  const v = vecchioStato();
  const n = M.normalizza(v);
  assert.equal(n.rateInUtile, true);
  assert.equal(n.mesi['2026-01'].spese, 1350);
  assert.equal(n.mesi['2026-06'].spese, 1550);
  assert.equal(n.mesi['2026-08'].spese, 1450);
  assert.deepEqual(M.proiezione(n).map((r) => r.saldoContabile), saldiVecchi(v));
  // anche con un'estinzione attiva
  const e = { ...v, finanziamenti: v.finanziamenti.map((f) => (f.id === 'g' ? { ...f, estinzione: '2026-04' } : f)) };
  assert.deepEqual(M.proiezione(M.normalizza(e)).map((r) => r.saldoContabile), saldiVecchi(e));
  // una volta sola: rileggendo non si tolgono di nuovo, e la domanda resta finché non si risponde
  assert.deepEqual(M.normalizza(JSON.parse(JSON.stringify(n))), n);
  assert.deepEqual(M.normalizza(JSON.parse(JSON.stringify(M.perBackup(n)))), n);
  const si = M.confermaRate(n);
  assert.equal(si.rateDaConfermare, undefined);
  assert.deepEqual(si.mesi, n.mesi);
  const no = M.ripristinaSpese(n);
  assert.equal(no.rateDaConfermare, undefined);
  assert.deepEqual(no.mesi, v.mesi);
});

test('dati di prima: finito il finanziamento la rata non resta nelle spese', () => {
  const v = vecchioStato();
  v.mesi = { '2026-01': { extra: 0, entrate: 2000, spese: 1500 } };
  v.finanziamenti = [{ id: 'f', nome: 'Auto', residuo: 300, rata: 100 }];
  const r = M.proiezione(M.normalizza(v));
  assert.deepEqual(r.slice(0, 5).map((x) => x.utile), [500, 500, 500, 600, 600]);
  // spese già abbassate a mano dopo la fine: non si abbassano due volte
  v.mesi['2026-04'] = { extra: 0, spese: 1400 };
  assert.deepEqual(M.proiezione(M.normalizza(v)).slice(2, 5).map((x) => x.utile), [500, 600, 600]);
});

test('dati di prima: niente domanda senza finanziamenti o se le spese sono più basse delle rate', () => {
  const v = vecchioStato();
  const senza = M.normalizza({ ...v, finanziamenti: [] });
  assert.equal(senza.rateDaConfermare, undefined);
  assert.equal(senza.mesi['2026-01'].spese, 1500);
  v.mesi['2026-01'].spese = 20;
  const basse = M.normalizza(v);
  assert.equal(basse.rateDaConfermare, undefined);
  assert.equal(basse.mesi['2026-01'].spese, 20);
});

test('backup verso Android: le spese comprendono le rate e il saldo è lo stesso', () => {
  const s = { ...M.confermaRate(M.normalizza(vecchioStato())) };
  s.finanziamenti[1].estinzione = '2026-04';
  const b = JSON.parse(JSON.stringify(M.perBackup(s)));
  // calcolo dell'app Android: entrate − spese + extra + periodico
  let saldo = 1000; let entrate = 0; let spese = 0;
  const android = M.proiezione(s).map((r) => {
    const m = b.mesi[r.chiave] || {};
    entrate = m.entrate ?? entrate; spese = m.spese ?? spese;
    saldo += entrate - spese + (m.extra ?? 0) + r.extraVoci + r.periodico;
    return saldo;
  });
  // nell'app Android il riporto è nel mese chiuso (marzo) invece che in quello dopo: da aprile il saldo è uguale
  assert.equal(b.mesi['2026-03'].extra, 250);
  assert.deepEqual(android, M.proiezione(s).map((r) => r.saldoContabile + (r.ym.m === 3 ? 250 : 0)));
  // ritorno dal backup web e da uno riesportato dall'app Android
  assert.deepEqual(M.normalizza(b).mesi, s.mesi);
  const { finanziamenti: _f, rateInUtile: _r, speseComprendonoRate: _s, extraMesePrecedente: _e, extraComeAndroid: _c, ...daAndroid } = b;
  assert.deepEqual(M.proiezione(M.normalizza(daAndroid)).map((r) => r.saldoContabile), android);
});

// ---------- Extra mese precedente ----------

test('la Disponibilità del mese corrente è sempre l\'Extra mese precedente del mese dopo', () => {
  const s = { ...stato(), ultimoMeseAperto: '2026-02' };
  const d = M.riepilogo(s, { y: 2026, m: 2 }).disponibilita;
  vicino(riga(s, 2).saldoContabile, 1700); // il target non cambia
  vicino(riga(s, 3).extraPrecedente, d);
  vicino(riga(s, 3).extraVoci, -1000);
  vicino(riga(s, 3).saldoContabile, 1200 + d);
  vicino(riga(s, 4).extraPrecedente, 250);
  // cambiando il saldo corrente cambia subito, senza salvare nulla nei mesi
  const piu = { ...s, saldoCorrente: { ...s.saldoCorrente, saldo: 2500 } };
  vicino(riga(piu, 3).extraPrecedente, d + 500);
  vicino(riga(piu, 12).saldoContabile, riga(s, 12).saldoContabile + 500);
  assert.equal(piu.mesi['2026-03'], undefined);
});

test('chiudere il mese non cambia la proiezione fino al nuovo mese corrente', () => {
  const s = { ...stato(), ultimoMeseAperto: '2026-02' };
  const { stato: dopo } = M.aperturaApp(s, { y: 2026, m: 3 });
  for (const m of [1, 2, 3]) vicino(riga(dopo, m).saldoContabile, riga(s, m).saldoContabile);
  vicino(riga(dopo, 4).extraPrecedente, 250 + M.riepilogo(dopo, { y: 2026, m: 3 }).disponibilita);
});

test('corrente fuori periodo o ultimo mese: nessun riporto', () => {
  const prima = M.proiezione(stato()).map((r) => r.saldoContabile);
  for (const k of ['2025-12', '2026-12', '2030-01']) {
    assert.deepEqual(M.proiezione({ ...stato(), ultimoMeseAperto: k }).map((r) => r.saldoContabile), prima);
  }
});

test('dati fino alla 1.6: le Disponibilità riportate passano al mese dopo, una volta sola', () => {
  const v = { ...stato(), rateInUtile: true, ultimoMeseAperto: '2026-05' };
  v.mesi['2026-03'] = { extra: 40 };
  const vecchi = M.proiezione(stato()).map((r) => r.saldoContabile + (r.ym.m >= 3 ? 40 : 0));
  const n = M.normalizza(v);
  assert.equal(n.mesi['2026-03'], undefined);
  assert.equal(n.mesi['2026-04'].extra, 40);
  assert.equal(n.mesi['2026-05'].extra, 250);
  vicino(riga(n, 5).saldoContabile, vecchi[4]); // target del mese corrente uguale
  assert.deepEqual(M.normalizza(JSON.parse(JSON.stringify(n))), n);
  const b = JSON.parse(JSON.stringify(M.perBackup(n)));
  assert.deepEqual(M.normalizza(b), n);
  // nel file l'extra è nel mese chiuso, come nell'app Android; riesportato da lì torna uguale
  assert.equal(b.mesi['2026-04'].extra, 250);
  const { extraMesePrecedente: _e, extraComeAndroid: _c, ...daAndroid } = b;
  assert.deepEqual(M.normalizza(daAndroid).mesi, n.mesi);
});

test('dati fino alla 1.6: un extra nel primo mese, se è quello corrente, resta nel saldo', () => {
  const v = { ...stato(), rateInUtile: true, ultimoMeseAperto: '2026-01' };
  v.mesi['2026-01'].extra = 70;
  const n = M.normalizza(v);
  vicino(n.impostazioni.saldoIniziale, 1070);
  vicino(riga(n, 1).saldoContabile, 1570);
});
