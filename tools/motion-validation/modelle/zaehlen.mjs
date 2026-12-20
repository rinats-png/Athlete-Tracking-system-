#!/usr/bin/env node
/**
 * Punkte aller Modelle (und der simulierten Hybride) durch den PRODUKTIVEN KYDON-Zähler (R13.20-H).
 *
 * Wie altpose/zaehlen.mjs (R13-X1): baut den Zähler nicht nach, sondern startet die Benchmark-Seite
 * (`inference/vite.config.mjs`, `inference/seite/main.ts` → `appAdapter.ts`) und ruft
 * `window.__kydonBenchmark.wiederhole({ bilder, regeln, modell })` – appLandmarks → stepCounter →
 * finishCounter → counterSummary. Alle Quellen laufen in derselben Sitzung durch denselben Codestand.
 *
 *   node tools/motion-validation/modelle/zaehlen.mjs [--quelle <id,id>] [--neu] [--port 4352]
 *
 * Quellen (automatisch gefunden):
 *   <r13-20h>/punkte/mediapipe-<v>/<ds>/<hash>.json   MediaPipe-Punkte (Benchmark-Seite, Sichtbarkeit wie in der App)
 *   <r13-20h>/punkte/<modell>/<hash>.json             andere Modelle, schon im MediaPipe-33-Format
 *   <r13-20h>/hybrid/<variante>/<hash>.json           simulierte Hybride (hybride.py), Sichtbarkeit schon auf MP-Skala
 *   <r13-20h>/kontrolle/<modell>-<art>/<hash>.json    künstlich veränderte Punktfolgen (fluss.py), MP-Skala
 *   _ergebnisse/<ds>/<hash>.json                      MediaPipe lite, alle 131 (R13-P) – Quelle «mediapipe-lite-r13p»
 *   _ergebnisse/<ds>/altpose/rtmpose-m-halpe26/       RTMPose-m, alle 131 (R13-X1) – Quelle «rtmpose-m-r13x1»
 *
 * Varianten je Fremdmodell (Konfidenz ≠ MediaPipe-Sichtbarkeit, der Zähler verwirft < 0,5):
 *   roh       Sichtbarkeit = Konfidenz (0..1)
 *   schwelle  Sichtbarkeit = 1, wenn Konfidenz ≥ 0,3, sonst 0 (Schwelle VOR dem Lauf festgelegt, wie R13-X1)
 *   skaliert  reihenfolgeerhaltend min(1, 0,5·Konfidenz/0,3) (Vorschlag R13.21-C, für R13.22 Punkt 4)
 * MediaPipe: «mp» (unverändert) und «schwelle» (Sichtbarkeit binär an 0,3, wie R13.21-C `mp-schwelle-0.30`).
 * Hybride und Kontrollen: «mp».
 *
 * Ausgabe: <r13-20h>/zaehlung/<quelle>/<hash>.json (kydon.modelle.zaehlung.v1). Zwischenspeicher nach
 * Code-Fingerabdruck und Erstellzeit der Punkte. Testgruppe: Manifest prüfen, nie verarbeiten.
 * Keine Posenerkennung hier (nur Auswertung gespeicherter Punkte) – daher ohne Rechensperre.
 */
import path from 'node:path'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { SCHWELLE, sichtbarkeit } from './schnittstelle.mjs'

const hier = path.dirname(fileURLToPath(import.meta.url))
const mv = path.resolve(hier, '..')
const wurzel = path.resolve(mv, '../..')
const DATEN = process.env.KYDON_DATEN ?? '/home/user/kydon-daten'
const AUS = path.join(DATEN, '_ergebnisse', 'r13-20h')
export { SCHWELLE }

/** Varianten der Sichtbarkeit für Fremdmodelle (rein, für Prüffälle exportiert); Umrechnung in schnittstelle.mjs. */
export function variante(bilder, art) {
  return bilder.map((b) => ({
    ms: b.ms,
    ausgelassen: b.ausgelassen,
    raw: sichtbarkeit(b.raw, art),
    welt: art === 'mp' ? (b.welt ?? null) : null,
    aspect: b.aspect,
    luma: art === 'mp' ? (b.luma ?? null) : null,
    procMs: b.procMs,
  }))
}

/** Alle Quellen mit Ordner, Dateien und Varianten. */
export function quellen(ds = 'mydeadlift', daten = DATEN) {
  const aus = path.join(daten, '_ergebnisse', 'r13-20h')
  const liste = []
  const hashes = (o) => (existsSync(o) ? readdirSync(o).filter((f) => /^[0-9a-f]{64}\.json$/.test(f)) : [])
  const punkte = path.join(aus, 'punkte')
  if (existsSync(punkte)) {
    for (const m of readdirSync(punkte).sort()) {
      const mp = m.startsWith('mediapipe-')
      const ordner = mp ? path.join(punkte, m, ds) : path.join(punkte, m)
      liste.push({ id: m, ordner, dateien: hashes(ordner), varianten: mp ? ['mp', 'schwelle'] : ['roh', 'schwelle', 'skaliert'] })
    }
  }
  const hyb = path.join(aus, 'hybrid')
  if (existsSync(hyb)) for (const h of readdirSync(hyb).filter((x) => !x.startsWith('_')).sort()) liste.push({ id: `hybrid-${h}`, ordner: path.join(hyb, h), dateien: hashes(path.join(hyb, h)), varianten: ['mp'] })
  const kon = path.join(aus, 'kontrolle')
  if (existsSync(kon)) for (const k of readdirSync(kon).filter((x) => !x.startsWith('_')).sort()) liste.push({ id: `kontrolle-${k}`, ordner: path.join(kon, k), dateien: hashes(path.join(kon, k)), varianten: ['mp'] })
  const r13p = path.join(daten, '_ergebnisse', ds)
  liste.push({ id: 'mediapipe-lite-r13p', ordner: r13p, dateien: hashes(r13p), varianten: ['mp', 'schwelle'] })
  const x1 = path.join(daten, '_ergebnisse', ds, 'altpose', 'rtmpose-m-halpe26')
  liste.push({ id: 'rtmpose-m-r13x1', ordner: x1, dateien: hashes(x1), varianten: ['roh', 'schwelle', 'skaliert'] })
  return liste.filter((q) => q.dateien.length)
}

function codeHash() {
  const h = createHash('sha256')
  const dateien = [path.join(mv, 'inference/seite/appAdapter.ts'), path.join(mv, 'inference/seite/main.ts'), path.join(wurzel, 'src/data/cameraExercises.ts')]
  const unter = (d) => readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? unter(path.join(d, x.name)) : x.name.endsWith('.ts') ? [path.join(d, x.name)] : []))
  for (const f of [...dateien, ...unter(path.join(wurzel, 'src/domain')).sort()]) h.update(readFileSync(f))
  return h.digest('hex')
}

async function main() {
  const arg = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]?.startsWith('--') || all[i + 1] == null ? true : all[i + 1]]] : acc), []))
  const ds = arg.datensatz ?? 'mydeadlift'
  const regeln = JSON.parse(readFileSync(path.join(mv, 'inference/konfig', `${ds}.json`), 'utf8')).regeln
  const manifest = JSON.parse(readFileSync(path.join(DATEN, '_manifeste', `${ds}.json`), 'utf8'))
  const gruppe = new Map(manifest.eintraege.map((e) => [e.sha256, e.gruppe]))
  const nur = arg.quelle ? new Set(String(arg.quelle).split(',')) : null
  const liste = quellen(ds).filter((q) => !nur || nur.has(q.id))
  const hash = codeHash()

  const { createRequire } = await import('node:module')
  const req = createRequire(path.join(wurzel, 'package.json'))
  const { benchmarkKonfig, kopiereMediapipe } = await import(pathToFileURL(path.join(mv, 'inference/vite.config.mjs')).href)
  if (!existsSync(path.join(wurzel, 'public/mediapipe/vision_wasm_internal.wasm'))) kopiereMediapipe()
  const { createServer } = await import(pathToFileURL(req.resolve('vite')).href)
  const pw = await import(pathToFileURL(req.resolve('playwright')).href)
  const chromium = pw.chromium ?? pw.default.chromium
  const port = Number(arg.port ?? 4352)
  const cfg = benchmarkKonfig(new Map(), port)
  cfg.cacheDir = path.join(AUS, '.vite')
  const server = await createServer(cfg)
  await server.listen()
  const exe = existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined
  const browser = await chromium.launch({ executablePath: exe, args: ['--renderer-process-limit=1'] })
  const page = await browser.newPage()
  const fehler = []
  page.on('pageerror', (e) => fehler.push(String(e)))
  await page.goto(`http://127.0.0.1:${port}/index.html`)
  await page.waitForFunction(() => document.title.endsWith('bereit'), null, { timeout: 180000 })
  let n = 0
  try {
    for (const q of liste) {
      const ziel = path.join(AUS, 'zaehlung', q.id)
      mkdirSync(ziel, { recursive: true })
      for (const f of q.dateien) {
        const d = JSON.parse(readFileSync(path.join(q.ordner, f), 'utf8'))
        if (gruppe.get(d.videohash) !== 'entwicklung') continue
        const zd = path.join(ziel, f)
        if (!arg.neu && existsSync(zd)) {
          const alt = JSON.parse(readFileSync(zd, 'utf8'))
          if (alt.codeHash === hash && alt.punkteErstellt === d.erstellt && q.varianten.every((v) => alt.varianten?.[v])) continue
        }
        const erg = { format: 'kydon.modelle.zaehlung.v1', quelle: q.id, videohash: d.videohash, punkteErstellt: d.erstellt, codeHash: hash, regeln, varianten: {} }
        const modell = d.ergebnis.erkennung?.model ?? d.herkunft ?? q.id
        for (const art of q.varianten) {
          const t0 = performance.now()
          const aw = await page.evaluate((w) => window.__kydonBenchmark.wiederhole(w), { bilder: variante(d.ergebnis.bilder, art), regeln, modell })
          erg.varianten[art] = { msAuswertung: performance.now() - t0, auswertung: aw }
        }
        writeFileSync(zd, JSON.stringify(erg))
        n++
        if (process.stdout.isTTY) process.stdout.write(`\r${q.id}: ${n} ausgewertet   `)
      }
    }
  } finally {
    await browser.close()
    await server.close()
  }
  console.log(`\nfertig: ${n} Auswertungen, ${liste.length} Quellen, Code ${hash.slice(0, 12)}${fehler.length ? `, Seitenfehler: ${fehler.slice(-3).join(' | ')}` : ''}`)
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().then(
    () => process.exit(0),
    (e) => {
      console.error(e)
      process.exit(1)
    },
  )
}
