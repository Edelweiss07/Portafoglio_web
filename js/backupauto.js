// Backup automatico: a ogni apertura sovrascrive sempre la stessa copia.
//  - una copia dentro l'app (IndexedDB), su tutti i browser;
//  - il file scelto una volta dall'utente, dove il browser permette di riscriverlo (Chrome ed Edge).
// Il riferimento al file resta in IndexedDB; il permesso di scrittura può dover essere confermato.

const NOME_FILE = 'portafoglio-backup-automatico.json';

export const fileSupportato = () => 'showSaveFilePicker' in window;

function apri() {
  return new Promise((ok, ko) => {
    const r = indexedDB.open('portafoglio-backup', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('dati');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
}

async function conArchivio(modo, azione) {
  const db = await apri();
  try {
    return await new Promise((ok, ko) => {
      const t = db.transaction('dati', modo);
      const r = azione(t.objectStore('dati'));
      t.oncomplete = () => ok(r.result);
      t.onerror = () => ko(t.error);
      t.onabort = () => ko(t.error);
    });
  } finally {
    db.close();
  }
}
const leggi = (k) => conArchivio('readonly', (a) => a.get(k));
const scrivi = (k, v) => conArchivio('readwrite', (a) => a.put(v, k));

/** L'ultima copia dentro l'app: { testo, quando } oppure undefined. */
export const leggiCopia = () => leggi('copia');

/** Fa scegliere il file del backup automatico. Restituisce false se l'utente annulla. */
export async function scegliFile() {
  try {
    const fh = await window.showSaveFilePicker({
      id: 'portafoglio-auto', suggestedName: NOME_FILE, startIn: 'documents',
      types: [{ description: 'Backup del Portafoglio', accept: { 'application/json': ['.json'] } }],
    });
    await scrivi('file', fh);
    return true;
  } catch (e) {
    if (e?.name === 'AbortError') return false;
    throw e;
  }
}

async function scriviFile(fh, testo, chiediPermesso) {
  const modo = { mode: 'readwrite' };
  try {
    let p = await fh.queryPermission(modo);
    if (p !== 'granted' && chiediPermesso) p = await fh.requestPermission(modo);
    if (p !== 'granted') return 'permesso';
    if (testo != null) {
      // il file vecchio viene sostituito solo alla chiusura: se qualcosa va storto resta intero
      const w = await fh.createWritable();
      await w.write(testo);
      await w.close();
    }
    return 'ok';
  } catch (e) {
    return 'errore';
  }
}

async function esegui(testo, chiediPermesso) {
  const esito = { quando: null, nome: null, file: null };
  try {
    if (testo != null) await scrivi('copia', { testo, quando: Date.now() });
    esito.quando = (await leggi('copia'))?.quando ?? null;
    const fh = await leggi('file');
    if (fh) {
      esito.nome = fh.name;
      esito.file = await scriviFile(fh, testo, chiediPermesso);
    }
  } catch (e) {
    // IndexedDB non disponibile (es. navigazione privata): niente backup automatico
  }
  return esito;
}

let coda = Promise.resolve();

/**
 * Salva il testo sulla copia dentro l'app e sul file scelto (se c'è). Con testo null non scrive nulla
 * e restituisce solo la situazione. Un'esecuzione alla volta.
 * Restituisce { quando, nome, file } con file: 'ok' | 'permesso' | 'errore' | null (nessun file scelto).
 */
export function eseguiBackupAuto(testo, chiediPermesso = false) {
  coda = coda.then(() => esegui(testo, chiediPermesso));
  return coda;
}
