#!/usr/bin/env node
/**
 * Punkte des Alternativmodells durch den PRODUKTIVEN KYDON-Zähler (R13-X1).
 *
 * Baut den Zähler NICHT nach: startet die Benchmark-Seite von R13-P
 * (`inference/vite.config.mjs`, `inference/seite/main.ts` → `appAdapter.ts`)
 * und ruft dort `window.__kydonBenchmark.wiederhole({ bilder, regeln, modell })`
 * auf — denselben Weg, mit dem R13-P gespeicherte MediaPipe-Punkte neu auswertet
 * (appLandmarks → stepCounter → finishCounter → counterSummary, Merkmale, Qualität).
 *
 *   node tools/motion-validation/altpose/zaehlen.mjs --datensatz mydeadlift \
 *        [--modell rtmpose-m-halpe26] [--r13p <anderer Stand von tools/motion-validation>] [--port 4337]
 *
 * Zwei Varianten je Video, weil die Konfidenz des Alternativmodells keine
 * MediaPipe-Sichtbarkeit ist (der Zähler verwirft Punkte unter 0,5):
 *   roh       Sichtbarkeit = Konfidenz, auf 0..1 begrenzt
 *   schwelle  Sichtbarkeit = 1, wenn Konfidenz ≥ 0,3 (üblicher RTMPose-Schwellwert), sonst 0
 *   mediapipe die MediaPipe-Punkte von R13-P (falls vorhanden) durch denselben Codestand
 * Ausgabe: <KYDON_DATEN>/_ergebnisse/<ds>/altpose/<modell>/zaehlung/<videohash>.json
 *
 * Ressourcen: ein Browser, eine Seite, nacheinander.
 */
import path from 'node:path'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const arg = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]?.startsWith('--') || all[i + 1] == null ? true : all[i + 1]]] : acc), []))
const DATEN = process.env.KYDON_DATEN ?? '/home/user/kydon-daten'
const ds = arg.datensatz ?? 'mydeadlift'
const modell = arg.modell ?? 'rtmpose-m-halpe26'
// Standard: die R13-P-Laufzeit in diesem Repo (seit der Zusammenführung); --r13p/KYDON_R13P_MV nur noch zum Vergleich mit anderem Stand.
const r13p = path.resolve(arg.r13p ?? process.env.KYDON_R13P_MV ?? path.join(path.dirname(new URL(import.meta.url).pathname), '..'))
if (!existsSync(path.join(r13p, 'inference/vite.config.mjs'))) throw new Error(`R13-P-Laufzeit nicht gefunden (--r13p): ${r13p}`)
const wurzelR13p = path.resolve(r13p, '../..')
const konfig = JSON.parse(readFileSync(path.join(r13p, 'inference/konfig', `${ds}.json`), 'utf8'))
const regeln = konfig.regeln
const ordner = path.join(DATEN, '_ergebnisse', ds, 'altpose', modell)
const aus = path.join(ordner, 'zaehlung')
mkdirSync(aus, { recursive: true })

// Gesperrte Testgruppe: Manifest prüfen, nicht nur dem Ordnerinhalt vertrauen.
const manifest = JSON.parse(readFileSync(path.join(DATEN, '_manifeste', `${ds}.json`), 'utf8'))
const gruppe = new Map(manifest.eintraege.map((e) => [e.sha256, e.gruppe]))

/** Fingerabdruck des verwendeten App-Codes (Zähler, Regeln, Adapter). */
function codeHash() {
  const h = createHash('sha256')
  const dateien = [path.join(r13p, 'inference/seite/appAdapter.ts'), path.join(r13p, 'inference/seite/main.ts'), path.join(wurzelR13p, 'src/data/cameraExercises.ts')]
  const dom = path.join(wurzelR13p, 'src/domain')
  const unter = (d) => readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? unter(path.join(d, x.name)) : x.name.endsWith('.ts') ? [path.join(d, x.name)] : []))
  for (const f of [...dateien, ...unter(dom).sort()]) h.update(readFileSync(f))
  return h.digest('hex')
}

function variante(bilder, art) {
  return bilder.map((b) => ({
    ms: b.ms,
    ausgelassen: b.ausgelassen,
    raw: b.raw ? b.raw.map(([x, y, z, v]) => {
      const s = art === 'schwelle' ? (v >= 0.3 ? 1 : 0) : v
      return [x, y, z, s, s]
    }) : null,
    welt: null,
    aspect: b.aspect,
    luma: null,
    procMs: b.procMs,
  }))
}

const req = createRequire(path.join(wurzelR13p, 'package.json'))
const { benchmarkKonfig, kopiereMediapipe } = await import(pathToFileURL(path.join(r13p, 'inference/vite.config.mjs')).href)
if (!existsSync(path.join(wurzelR13p, 'public/mediapipe/vision_wasm_internal.wasm'))) kopiereMediapipe()
const { createServer } = await import(pathToFileURL(req.resolve('vite')).href)
const pw = await import(pathToFileURL(req.resolve('playwright')).href)
const chromium = pw.chromium ?? pw.default.chromium
const port = Number(arg.port ?? 4337)
const cfg = benchmarkKonfig(new Map(), port)
cfg.cacheDir = path.join(DATEN, '_ergebnisse', '.vite-altpose')
const server = await createServer(cfg)
await server.listen()
const exe = existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined
const browser = await chromium.launch({ executablePath: exe, args: ['--renderer-process-limit=1'] })
const page = await browser.newPage()
const fehler = []
page.on('pageerror', (e) => fehler.push(String(e)))
await page.goto(`http://127.0.0.1:${port}/index.html`)
await page.waitForFunction(() => document.title.endsWith('bereit'), null, { timeout: 180000 })

const hash = codeHash()
const dateien = readdirSync(ordner).filter((f) => /^[0-9a-f]{64}\.json$/.test(f))
let n = 0
try {
  for (const f of dateien) {
    const d = JSON.parse(readFileSync(path.join(ordner, f), 'utf8'))
    if (gruppe.get(d.videohash) !== 'entwicklung') {
      console.log(`übersprungen (nicht Entwicklungsgruppe): ${d.videohash.slice(0, 16)}`)
      continue
    }
    const ziel = path.join(aus, f)
    if (!arg.neu && existsSync(ziel)) {
      const alt = JSON.parse(readFileSync(ziel, 'utf8'))
      if (alt.codeHash === hash && alt.punkteErstellt === d.erstellt && (alt.varianten.mediapipe || !existsSync(path.join(DATEN, '_ergebnisse', ds, f)))) continue
    }
    const ergebnis = { format: 'kydon.altpose.zaehlung.v1', herkunft: d.herkunft, videohash: d.videohash, punkteErstellt: d.erstellt, codeHash: hash, regeln, varianten: {} }
    for (const art of ['roh', 'schwelle']) {
      const t0 = performance.now()
      const aw = await page.evaluate((w) => window.__kydonBenchmark.wiederhole(w), { bilder: variante(d.ergebnis.bilder, art), regeln, modell: d.herkunft })
      ergebnis.varianten[art] = { msAuswertung: performance.now() - t0, auswertung: aw }
    }
    // Gegenstück: die MediaPipe-Punkte von R13-P durch DENSELBEN Codestand (gleiche Sitzung).
    const mpDatei = path.join(DATEN, '_ergebnisse', ds, f)
    if (existsSync(mpDatei)) {
      const mp = JSON.parse(readFileSync(mpDatei, 'utf8'))
      const t0 = performance.now()
      const aw = await page.evaluate((w) => window.__kydonBenchmark.wiederhole(w), { bilder: mp.ergebnis.bilder, regeln, modell: mp.ergebnis.erkennung.model })
      ergebnis.varianten.mediapipe = { msAuswertung: performance.now() - t0, auswertung: aw, punkteErstellt: mp.erstellt }
    }
    writeFileSync(ziel, JSON.stringify(ergebnis))
    n++
    process.stdout.write(`\r${n} ausgewertet`)
  }
} finally {
  await browser.close()
  await server.close()
}
console.log(`\nfertig: ${n} Videos, Code ${hash.slice(0, 12)}${fehler.length ? `, Seitenfehler: ${fehler.slice(-3).join(' | ')}` : ''}`)
