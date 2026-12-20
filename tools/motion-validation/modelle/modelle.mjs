#!/usr/bin/env node
/**
 * Modellvergleich und hybride Architekturen (R13.20-H) – Ablaufsteuerung. NUR Prüfstand, nichts davon im App-Bau.
 *
 *   npm run motion:modelle -- [--schritt erkennen,mediapipe,hybride,fluss,zaehlen,bericht] [--alle | --stichprobe 6]
 *                             [--modelle movenet-lightning,…] [--mp lite,full,heavy] [--faeden 2] [--cuda] [--trocken]
 *
 * Schritte (Standard: alle, in dieser Reihenfolge; jeder überspringt Fertiges über die Zwischenspeicher):
 *   erkennen   Fremdmodelle in Python (erkennen.py; LiteRT, ONNX Runtime)    → <r13-20h>/punkte/<modell>/
 *   mediapipe  MediaPipe lite/full/heavy auf der Benchmark-Seite (laufzeit.mjs) → <r13-20h>/punkte/mediapipe-<v>/<ds>/
 *   hybride    Architekturen B–E aus gespeicherten Punkten (hybride.py)         → <r13-20h>/hybrid/
 *   fluss      Kontrollen für Posen + optischen Fluss (fluss.py)               → <r13-20h>/kontrolle/
 *   zaehlen    alle Punktfolgen durch den App-Zähler (zaehlen.mjs)              → <r13-20h>/zaehlung/
 *   bericht    Kennzahlen, Dashboard-Berichte, docs/r13/r13-20-modelle.json (bericht.py)
 *
 * Jede Posenerkennung (erkennen, mediapipe) läuft über die gemeinsame Rechensperre
 * `flock <KYDON_DATEN>/_rechenlauf.lock`, je Person ein Aufruf (andere Pakete kommen dazwischen dran).
 * Testgruppe gesperrt (gemeinsam.py, auswahl.mjs). Python: KYDON_PY oder <KYDON_DATEN>/_venv-modelle.
 */
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const hier = path.dirname(fileURLToPath(import.meta.url))
const wurzel = path.resolve(hier, '../../..')
const DATEN = process.env.KYDON_DATEN ?? '/home/user/kydon-daten'
const SPERRE = path.join(DATEN, '_rechenlauf.lock')
export const SCHRITTE = ['erkennen', 'mediapipe', 'hybride', 'fluss', 'zaehlen', 'bericht']
export const PY_MODELLE = ['movenet-lightning', 'movenet-thunder', 'litehrnet-18-coco', 'rtmpose-t-halpe26', 'rtmpose-s-halpe26', 'rtmpose-m-halpe26']
export const MP_VARIANTEN = ['lite', 'full', 'heavy']

/** Argumente: --schluessel wert | --schalter (rein, für Prüffälle exportiert). */
export function argumente(argv) {
  const a = {}
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) continue
    const n = argv[i + 1]
    a[argv[i].slice(2)] = n == null || n.startsWith('--') ? true : (i++, n)
  }
  return a
}

/** Befehlsliste für einen Lauf (rein; ausgeführt wird in main). */
export function plan(arg, { py, gruppen }) {
  const schritte = arg.schritt ? String(arg.schritt).split(',') : SCHRITTE
  for (const s of schritte) if (!SCHRITTE.includes(s)) throw new Error(`unbekannter Schritt: ${s}`)
  const modelle = arg.modelle ? String(arg.modelle).split(',') : PY_MODELLE
  const mp = arg.mp ? String(arg.mp).split(',') : MP_VARIANTEN
  const auswahl = arg.alle ? ['--alle'] : ['--stichprobe', String(arg.stichprobe ?? 6)]
  const ds = String(arg.datensatz ?? 'mydeadlift')
  const befehle = []
  const gesperrt = (cmd) => ['flock', SPERRE, 'nice', '-n', '15', ...cmd]
  if (schritte.includes('erkennen'))
    for (const m of modelle)
      for (const g of gruppen)
        befehle.push(gesperrt([py, '-I', path.join(hier, 'erkennen.py'), '--modell', m, '--datensatz', ds, ...auswahl, '--faeden', String(arg.faeden ?? 2), ...(g ? ['--nur', g] : []), ...(arg.cuda ? ['--cuda'] : [])]))
  if (schritte.includes('mediapipe'))
    for (const v of mp)
      for (const g of gruppen)
        befehle.push(gesperrt(['node', path.join(wurzel, 'tools/motion-validation/inference/laufzeit.mjs'), '--schritt', 'extract', '--datensatz', ds, '--modell', v, '--port', String(arg.port ?? 4351),
          '--ausgabe', path.join(DATEN, '_ergebnisse', 'r13-20h', 'punkte', `mediapipe-${v}`), ...(g ? ['--nur', g] : [])]))
  if (schritte.includes('hybride')) befehle.push([py, '-I', path.join(hier, 'hybride.py'), '--datensatz', ds, ...(arg.alle ? ['--alle'] : [])])
  if (schritte.includes('fluss')) befehle.push([py, '-I', path.join(hier, 'fluss.py'), '--datensatz', ds])
  if (schritte.includes('zaehlen')) befehle.push(['node', path.join(hier, 'zaehlen.mjs'), '--datensatz', ds])
  if (schritte.includes('bericht')) befehle.push([py, '-I', path.join(hier, 'bericht.py'), '--datensatz', ds, ...(arg.alle ? ['--alle'] : [])])
  return befehle
}

function gruppenAus(py, arg) {
  // je Person ein Aufruf (Kennungen kommagetrennt), damit die Sperre zwischendurch frei wird
  const r = spawnSync(py, ['-I', path.join(hier, 'gemeinsam.py'), 'stichprobe', '--datensatz', String(arg.datensatz ?? 'mydeadlift'), ...(arg.alle ? ['--alle'] : ['--je-person', String(arg.stichprobe ?? 6)])], { encoding: 'utf8' })
  if (r.status !== 0) throw new Error(`Stichprobe: ${r.stderr}`)
  const je = new Map()
  for (const e of JSON.parse(r.stdout)) je.set(e.person, [...(je.get(e.person) ?? []), e.id])
  return [...je.values()].map((ids) => ids.join(','))
}

function main() {
  const arg = argumente(process.argv.slice(2))
  const venv = path.join(DATEN, '_venv-modelle', 'bin', 'python')
  const py = process.env.KYDON_PY ?? (existsSync(venv) ? venv : 'python3')
  const gruppen = arg.trocken && !existsSync(path.join(DATEN, '_manifeste', `${arg.datensatz ?? 'mydeadlift'}.json`)) ? [null] : gruppenAus(py, arg)
  const befehle = plan(arg, { py, gruppen })
  let fehler = 0
  for (const b of befehle) {
    if (arg.trocken) {
      console.log(`  (trocken) ${b.join(' ')}`)
      continue
    }
    console.log(`▶ ${b.slice(b.indexOf('nice') >= 0 ? 4 : 0, 6).join(' ')} …`)
    const r = spawnSync(b[0], b.slice(1), { stdio: 'inherit', cwd: wurzel })
    if (r.status !== 0) {
      fehler++
      console.error(`Schritt mit Fehler (${r.status}): ${b.join(' ')}`)
    }
  }
  process.exit(fehler ? 1 : 0)
}

if (import.meta.url === `file://${process.argv[1]}`) main()
