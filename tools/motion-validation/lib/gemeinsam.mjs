/**
 * Gemeinsame Hilfen der Prüfpipeline (R13.4): Pfade, Prüfsummen, Protokoll,
 * Argumente. Reines Node, keine Abhängigkeiten außer Node selbst.
 *
 * DATENORT: Rohdaten, Punktfolgen und Zwischenergebnisse liegen außerhalb des
 * Repositorys im gemeinsamen Datenbereich (`KYDON_DATEN`, Standard
 * /home/user/kydon-daten). Ins Repository gehen nur aggregierte, anonymisierte
 * Ergebnisse (docs/r13/).
 */
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, statSync, appendFileSync, writeFileSync, renameSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
export const DATEN = process.env.KYDON_DATEN ?? '/home/user/kydon-daten'
export const ERGEBNISSE = path.join(DATEN, '_ergebnisse')
export const MANIFESTE = path.join(DATEN, '_manifeste')

/** SHA-256 einer Datei (gestreamt, auch für große Videos). */
export function sha256Datei(datei) {
  return new Promise((resolve, reject) => {
    const h = createHash('sha256')
    createReadStream(datei)
      .on('data', (d) => h.update(d))
      .on('error', reject)
      .on('end', () => resolve(h.digest('hex')))
  })
}

export const sha256Text = (t) => createHash('sha256').update(t).digest('hex')

/** Alle Dateien unter einem Ordner (rekursiv), sortiert, relativ zu `basis`. */
export function dateienUnter(ordner, filter = () => true, basis = WURZEL) {
  const aus = []
  const gehe = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name)
      if (e.isDirectory()) gehe(p)
      else if (filter(p)) aus.push(path.relative(basis, p))
    }
  }
  if (existsSync(ordner)) gehe(ordner)
  return aus.sort()
}

/**
 * Hash über Quelldateien: Pfad + Inhalt, in fester Reihenfolge. Ändert sich
 * eine Datei, ändert sich der Hash — so wird nur neu gerechnet, was sich
 * tatsächlich geändert hat.
 */
export function quellHash(dateien, basis = WURZEL) {
  const h = createHash('sha256')
  for (const d of [...dateien].sort()) {
    h.update(d + '\0')
    h.update(readFileSync(path.join(basis, d)))
    h.update('\0')
  }
  return h.digest('hex')
}

/** Ordner anlegen und Pfad zurückgeben. */
export function ordner(p) {
  mkdirSync(p, { recursive: true })
  return p
}

/** JSON atomar schreiben (erst Zwischendatei, dann umbenennen): ein Abbruch hinterlässt nie halbe Dateien. */
export function schreibeJson(datei, wert, eingerueckt = false) {
  ordner(path.dirname(datei))
  const tmp = `${datei}.tmp-${process.pid}`
  writeFileSync(tmp, JSON.stringify(wert, null, eingerueckt ? 2 : 0) + '\n')
  renameSync(tmp, datei)
}

export function leseJson(datei, ersatz = null) {
  try {
    return JSON.parse(readFileSync(datei, 'utf8'))
  } catch {
    return ersatz
  }
}

/** Fehlerprotokoll als JSON-Zeilen (eine Zeile je Fehler, mit Zeitpunkt). */
export function protokolliereFehler(datei, eintrag) {
  ordner(path.dirname(datei))
  appendFileSync(datei, JSON.stringify({ zeit: new Date().toISOString(), ...eintrag }) + '\n')
}

/**
 * Einfache Argumente: `--name wert`, `--schalter`, `--name=wert`.
 * Unbekanntes bleibt drin; der Aufrufer prüft, was er braucht.
 */
export function argumente(argv = process.argv.slice(2)) {
  const a = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i]
    if (!x.startsWith('--')) {
      a._.push(x)
      continue
    }
    const [k, v] = x.slice(2).split('=', 2)
    if (v !== undefined) a[k] = v
    else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) a[k] = argv[++i]
    else a[k] = true
  }
  return a
}

export const groesse = (datei) => statSync(datei).size

/** Fortschritt in einer Zeile (überschreibt sich im Terminal, sonst eine Zeile je Schritt). */
export function fortschritt(text) {
  if (process.stdout.isTTY) process.stdout.write(`\r\x1b[K${text}`)
  else console.log(text)
}
