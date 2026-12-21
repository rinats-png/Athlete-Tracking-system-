#!/usr/bin/env node
/**
 * Entwicklungsseite der Duplikatprüfung (R13).
 *
 * Hasht nur Dateien, die das Gate für Entwicklung oder Kalibrierung freigibt
 * (jede Datei über `freigeben`, also protokolliert). Gesperrte Dateien werden
 * nicht geöffnet, auch nicht zum Hashen. Die Anfrage enthält nur Hashes. Die
 * Zuordnung Hash → Dateipfad bleibt lokal und geht nie an die Gegenstelle.
 *
 * Diese Datei kennt die Sperrliste nicht und lädt sie nicht. Die Antwort kommt
 * von der unabhängigen Instanz und wird hier nur bewertet.
 *
 * Aufruf:
 *   node tools/motion-validation/lib/duplikat-anfrage.mjs anfrage --datensatz <Ordner> --ausgabe <dir>
 *   node tools/motion-validation/lib/duplikat-anfrage.mjs auswerten --anfrage <datei> --antwort <datei> --zuordnung <datei>
 *
 * Verfahren: docs/r13/duplikatpruefung.md.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Testsperre, datenDirStandard } from './testsperre.mjs'
import { bewerte, sha256Datei, erstelleAnfrage } from './duplikat.mjs'

export const VIDEO_ENDUNG = /\.(mp4|mov|webm|avi|mkv)$/i

/**
 * Baut die Anfrage für einen Datensatzordner. `gate` ist ein Testsperre-Objekt
 * (ohne --endtest). `hashFn` ist austauschbar, damit die Prüfung sieht, welche
 * Dateien tatsächlich gehasht werden.
 */
export function anfrageAusDatensatz({ gate, kennung, endung = VIDEO_ENDUNG, hashFn = sha256Datei }) {
  if (gate.endtest) throw new Error('Duplikatprüfung läuft ohne --endtest; Testdaten werden nicht gehasht')
  const ordner = join(gate.datenDir, kennung)
  const { erlaubt, gesperrt } = gate.sucheDateien(kennung, ordner, { filter: (p) => endung.test(p) })
  const zuordnung = []
  for (const p of erlaubt) {
    const rel = relative(ordner, p).split(sep).join('/')
    const abs = gate.freigeben(kennung, rel, { grund: 'Duplikatprüfung (Hash)' })
    zuordnung.push({ hash: hashFn(abs), datei: rel })
  }
  const anfrage = erstelleAnfrage(zuordnung.map((z) => z.hash))
  const gesperrteZahl = Object.values(gesperrt).reduce((s, n) => s + n, 0)
  return { anfrage, zuordnung, gesperrt: gesperrteZahl }
}

/** Bewertet eine Antwort lokal. Ausgabe enthält die Dateipfade der Treffer nur lokal. */
export function auswerten({ anfrage, antwort, zuordnung }) {
  const r = bewerte(anfrage, antwort)
  const dateien = r.hashes ? zuordnung.filter((z) => r.hashes.includes(z.hash)).map((z) => z.datei) : []
  return { status: r.status, anzahl: r.anzahl ?? 0, treffer: r.treffer ?? 0, grund: r.grund, dateien }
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
  if (befehl === 'anfrage') {
    if (!a.datensatz || !a.ausgabe) throw new Error('Aufruf: anfrage --datensatz <Ordner> --ausgabe <dir>')
    const gate = new Testsperre({ werkzeug: 'duplikat-anfrage', datenDir: datenDirStandard() })
    const { anfrage, zuordnung, gesperrt } = anfrageAusDatensatz({ gate, kennung: a.datensatz })
    mkdirSync(a.ausgabe, { recursive: true })
    // Nur die Anfrage geht an die Gegenstelle. Die Zuordnung bleibt hier.
    writeFileSync(join(a.ausgabe, 'anfrage.json'), `${JSON.stringify(anfrage, null, 2)}\n`)
    writeFileSync(join(a.ausgabe, 'zuordnung-lokal.json'), `${JSON.stringify(zuordnung, null, 2)}\n`, { mode: 0o600 })
    console.log(`Anfrage: ${anfrage.hashes.length} Hashes aus freigegebenen Dateien; ${gesperrt} gesperrte Dateien nicht gehasht.`)
    console.log(`Gesendet wird nur ${join(a.ausgabe, 'anfrage.json')}. Die Zuordnung bleibt lokal.`)
    return
  }
  if (befehl === 'auswerten') {
    if (!a.anfrage || !a.antwort || !a.zuordnung) throw new Error('Aufruf: auswerten --anfrage <datei> --antwort <datei> --zuordnung <datei>')
    const r = auswerten({
      anfrage: JSON.parse(readFileSync(a.anfrage, 'utf8')),
      antwort: JSON.parse(readFileSync(a.antwort, 'utf8')),
      zuordnung: JSON.parse(readFileSync(a.zuordnung, 'utf8')),
    })
    console.log(`Ergebnis: ${r.status} (${r.treffer} von ${r.anzahl} Dateien als Duplikat gesperrter Daten gemeldet)`)
    if (r.grund) console.log(`Grund: ${r.grund.join('; ')}`)
    for (const d of r.dateien) console.log(`  ausschließen: ${d}`)
    process.exitCode = r.status === 'kein_treffer' || r.status === 'keine_dateien' ? 0 : 1
    return
  }
  console.log('Befehle: anfrage | auswerten (siehe docs/r13/duplikatpruefung.md)')
  process.exitCode = 2
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) cli()
