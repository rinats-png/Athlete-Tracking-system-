#!/usr/bin/env node
/**
 * Gegenstelle der Duplikatprüfung (R13). Läuft NUR bei der unabhängigen Instanz.
 *
 * Diese Datei liegt bewusst außerhalb von tools/motion-validation: Sie wird auf
 * dem Entwicklungsrechner nie ausgeführt und greift dort auf keine Daten zu.
 * Die Instanz braucht nur diese Datei und lib/duplikat.mjs (Formate).
 *
 * Zwei Befehle:
 *   sperrliste  --ordner <dir> --ausgabe <datei>
 *       Hasht die gesperrten Testvideos der Instanz. Ausgabe: nur Hashes und Zählwerte.
 *   antworten   --anfrage <datei> --ausgabe <datei>      (Umgebung: KYDON_SPERRLISTE=<datei>)
 *       Beantwortet eine Anfrage je Hash mit «ja» oder «nein». Keine Dateinamen,
 *       keine Inhalte, keine Ergebnisse.
 *
 * Verfahren und Grenzen: docs/r13/duplikatpruefung.md.
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  SCHEMA_ANTWORT, SCHEMA_SPERRLISTE, pruefeAnfrage, pruefeSperrliste, sha256Datei,
} from '../../tools/motion-validation/lib/duplikat.mjs'

const VIDEO = /\.(mp4|mov|webm|avi|mkv)$/i

/** Antwort je angefragtem Hash: «ja» (in der Sperrliste) oder «nein». Keine weiteren Angaben. */
export function beantworte(anfrage, sperrSet, { geprueftAm = new Date().toISOString() } = {}) {
  const f = pruefeAnfrage(anfrage)
  if (f.length) throw new Error(`Anfrage ungültig: ${f.join('; ')}`)
  const ergebnisse = {}
  for (const h of anfrage.hashes) ergebnisse[h] = sperrSet.has(h) ? 'ja' : 'nein'
  return { schema: SCHEMA_ANTWORT, anfrageId: anfrage.anfrageId, ergebnisse, geprueftAm }
}

/** Lädt und prüft die Sperrliste. Gibt eine Menge der Hashes zurück. */
export function ladeSperrliste(pfad) {
  const s = JSON.parse(readFileSync(pfad, 'utf8'))
  const f = pruefeSperrliste(s)
  if (f.length) throw new Error(`Sperrliste ungültig: ${f.join('; ')}`)
  return new Set(s.hashes)
}

/** Alle Videodateien unter einem Ordner hashen. Doppelte Inhalte werden zusammengeführt. */
export function sperrlisteErstellen(ordner, { endung = VIDEO, hashFn = sha256Datei } = {}) {
  const dateien = []
  const geh = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name)
      if (e.isDirectory()) geh(p)
      else if (e.isFile() && endung.test(e.name) && statSync(p).isFile()) dateien.push(p)
    }
  }
  geh(ordner)
  const hashes = dateien.map((p) => hashFn(p))
  const eindeutig = [...new Set(hashes)].sort()
  return {
    schema: SCHEMA_SPERRLISTE,
    algorithmus: 'sha256',
    erstelltAm: new Date().toISOString(),
    anzahlDateien: dateien.length,
    anzahl: eindeutig.length,
    hashes: eindeutig,
  }
}

function argumente(liste) {
  const a = {}
  for (let i = 0; i < liste.length; i++) {
    if (!liste[i].startsWith('--')) continue
    a[liste[i].slice(2)] = liste[i + 1]
    i++
  }
  return a
}

function cli() {
  const [befehl, ...rest] = process.argv.slice(2)
  const a = argumente(rest)
  if (befehl === 'sperrliste') {
    if (!a.ordner || !a.ausgabe) throw new Error('Aufruf: sperrliste --ordner <dir> --ausgabe <datei>')
    const s = sperrlisteErstellen(a.ordner)
    writeFileSync(a.ausgabe, `${JSON.stringify(s, null, 2)}\n`, { mode: 0o600 })
    console.log(`Sperrliste: ${s.anzahlDateien} Dateien, ${s.anzahl} eindeutige Hashes → ${a.ausgabe}`)
    return
  }
  if (befehl === 'antworten') {
    if (!a.anfrage || !a.ausgabe || !process.env.KYDON_SPERRLISTE) {
      throw new Error('Aufruf: antworten --anfrage <datei> --ausgabe <datei> (mit KYDON_SPERRLISTE=<datei>)')
    }
    const sperr = ladeSperrliste(process.env.KYDON_SPERRLISTE)
    const anfrage = JSON.parse(readFileSync(a.anfrage, 'utf8'))
    const antwort = beantworte(anfrage, sperr)
    writeFileSync(a.ausgabe, `${JSON.stringify(antwort, null, 2)}\n`)
    const ja = Object.values(antwort.ergebnisse).filter((v) => v === 'ja').length
    console.log(`Antwort: ${Object.keys(antwort.ergebnisse).length} Hashes, davon ${ja} «ja»`)
    return
  }
  console.log('Befehle: sperrliste | antworten (siehe docs/r13/duplikatpruefung.md)')
  process.exitCode = 2
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) cli()
