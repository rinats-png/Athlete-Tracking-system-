/**
 * Duplikatprüfung gegen gesperrte Testdaten (R13): gemeinsame Formate und Prüfungen.
 *
 * Diese Datei enthält weder Sperrliste noch Zugriff auf Datensätze. Sie wird von
 * der Entwicklungsseite (lib/duplikat-anfrage.mjs) und von der unabhängigen
 * Instanz (unabhaengig/duplikat/gegenstelle.mjs) gemeinsam genutzt.
 *
 * Verfahren und Grenzen: docs/r13/duplikatpruefung.md.
 */
import { createHash, randomUUID } from 'node:crypto'
import { closeSync, openSync, readSync } from 'node:fs'

export const SCHEMA_ANFRAGE = 'kydon.duplikat.anfrage.v1'
export const SCHEMA_ANTWORT = 'kydon.duplikat.antwort.v1'
export const SCHEMA_SPERRLISTE = 'kydon.duplikat.sperrliste.v1'
export const MAX_HASHES = 20000
const HEX64 = /^[0-9a-f]{64}$/
const ANTWORT_FELDER = new Set(['schema', 'anfrageId', 'ergebnisse', 'geprueftAm'])

export const istSha256 = (h) => typeof h === 'string' && HEX64.test(h)

/** SHA-256 einer Datei, blockweise gelesen (Videos können groß sein). */
export function sha256Datei(pfad) {
  const h = createHash('sha256')
  const fd = openSync(pfad, 'r')
  try {
    const puffer = Buffer.alloc(1024 * 1024)
    let n
    while ((n = readSync(fd, puffer, 0, puffer.length, null)) > 0) h.update(puffer.subarray(0, n))
  } finally {
    closeSync(fd)
  }
  return h.digest('hex')
}

/** Erstellt eine Anfrage aus Hashes. Doppelte werden entfernt, die Liste wird sortiert. */
export function erstelleAnfrage(hashes, { id = randomUUID(), zeit = new Date().toISOString() } = {}) {
  const fehler = []
  if (!Array.isArray(hashes)) fehler.push('Hashliste fehlt')
  else if (!hashes.every(istSha256)) fehler.push('ungültiger Hash in der Liste')
  const eindeutig = Array.isArray(hashes) ? [...new Set(hashes)].sort() : []
  if (eindeutig.length > MAX_HASHES) fehler.push(`mehr als ${MAX_HASHES} Hashes`)
  if (fehler.length) throw new Error(`Anfrage ungültig: ${fehler.join('; ')}`)
  return { schema: SCHEMA_ANFRAGE, anfrageId: id, erstelltAm: zeit, hashes: eindeutig }
}

/** Formprüfung einer Anfrage. Liefert Fehlermeldungen ohne Hash-Werte (leere Liste = gültig). */
export function pruefeAnfrage(a) {
  if (!a || typeof a !== 'object') return ['Anfrage fehlt']
  const f = []
  if (a.schema !== SCHEMA_ANFRAGE) f.push('schema falsch')
  if (typeof a.anfrageId !== 'string' || a.anfrageId.length === 0) f.push('anfrageId fehlt')
  if (!Array.isArray(a.hashes)) {
    f.push('hashes fehlen')
  } else {
    if (a.hashes.length > MAX_HASHES) f.push(`mehr als ${MAX_HASHES} Hashes`)
    if (!a.hashes.every(istSha256)) f.push('ungültiger Hash in der Liste')
    if (new Set(a.hashes).size !== a.hashes.length) f.push('doppelte Hashes in der Liste')
  }
  return f
}

/** Formprüfung einer Sperrliste (liegt nur bei der unabhängigen Instanz vor). */
export function pruefeSperrliste(s) {
  if (!s || typeof s !== 'object') return ['Sperrliste fehlt']
  const f = []
  if (s.schema !== SCHEMA_SPERRLISTE) f.push('schema falsch')
  if (s.algorithmus !== 'sha256') f.push('algorithmus ist nicht sha256')
  if (!Array.isArray(s.hashes)) {
    f.push('hashes fehlen')
  } else {
    if (!s.hashes.every(istSha256)) f.push('ungültiger Hash in der Sperrliste')
    if (new Set(s.hashes).size !== s.hashes.length) f.push('doppelte Hashes in der Sperrliste')
    if (s.anzahl !== s.hashes.length) f.push('anzahl passt nicht zur Liste')
  }
  return f
}

/**
 * Formprüfung der Antwort gegen die Anfrage. Die Antwort muss genau die angefragten
 * Hashes enthalten, je mit «ja» oder «nein». Alles andere gilt als ungültig.
 */
export function pruefeAntwort(anfrage, a) {
  if (!a || typeof a !== 'object') return ['Antwort fehlt']
  const f = []
  for (const k of Object.keys(a)) if (!ANTWORT_FELDER.has(k)) f.push(`unbekanntes Feld «${k}»`)
  if (a.schema !== SCHEMA_ANTWORT) f.push('schema falsch')
  if (a.anfrageId !== anfrage.anfrageId) f.push('anfrageId passt nicht zur Anfrage')
  const e = a.ergebnisse
  if (!e || typeof e !== 'object' || Array.isArray(e)) return [...f, 'ergebnisse fehlen']
  const soll = new Set(anfrage.hashes)
  const unbekannt = Object.keys(e).filter((h) => !soll.has(h)).length
  if (unbekannt) f.push(`${unbekannt} Hash(es) in der Antwort wurden nicht angefragt`)
  const ohne = anfrage.hashes.filter((h) => !Object.hasOwn(e, h)).length
  if (ohne) f.push(`${ohne} angefragte(r) Hash(es) ohne Antwort`)
  const falsch = anfrage.hashes.filter((h) => Object.hasOwn(e, h) && e[h] !== 'ja' && e[h] !== 'nein').length
  if (falsch) f.push(`${falsch} Antwort(en) weder «ja» noch «nein»`)
  return f
}

/**
 * Bewertung. Ergebnis: «treffer» (mindestens ein Duplikat), «kein_treffer»,
 * «keine_dateien» oder «nicht_pruefbar» (jede Unstimmigkeit zählt als nicht prüfbar).
 * «kein_treffer» heißt nur: kein Hash stimmt mit der Sperrliste dieses Zeitpunkts überein.
 */
export function bewerte(anfrage, antwort) {
  const fehler = pruefeAnfrage(anfrage)
  if (fehler.length) return { status: 'nicht_pruefbar', grund: fehler }
  if (anfrage.hashes.length === 0) return { status: 'keine_dateien', anzahl: 0, treffer: 0, hashes: [] }
  const f = pruefeAntwort(anfrage, antwort)
  if (f.length) return { status: 'nicht_pruefbar', grund: f }
  const hashes = anfrage.hashes.filter((h) => antwort.ergebnisse[h] === 'ja')
  return {
    status: hashes.length ? 'treffer' : 'kein_treffer',
    anzahl: anfrage.hashes.length,
    treffer: hashes.length,
    hashes,
  }
}
