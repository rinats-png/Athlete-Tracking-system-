#!/usr/bin/env node
/**
 * Benchmark-Laufzeit (R13.5), Steuerung in Node.
 *
 *   npm run motion:extract -- --datensatz mydeadlift [Optionen]
 *   npm run motion:benchmark -- --datensatz mydeadlift [Optionen]
 *
 * extract:   Video → Browser (Chromium über Playwright) → je Bild einmal
 *            dekodieren, erkennen (MediaPipe, App-Konfiguration), App-Punkte,
 *            zählen, Merkmale, Qualität. Speichert Rohpunkte (mit z und Welt),
 *            App-Sicht und Auswertung.
 * benchmark: wertet gespeicherte Punktfolgen mit dem AKTUELLEN Code neu aus
 *            (ohne neue Erkennung), wo sich der Auswertungscode geändert hat.
 *
 * Optionen:
 *   --datensatz <id>        (Standard KYDON_DATENSATZ, sonst mydeadlift) Manifest <KYDON_DATEN>/_manifeste/<id>.json, Konfig inference/konfig/<id>.json
 *   --nur <id,id>           Teilmenge (Videohash oder Anfang davon)
 *   --limit <n>             höchstens n Videos
 *   --endtest               auch die gesperrte Testgruppe (NUR zur Endbewertung)
 *   --neu                   Zwischenspeicher ignorieren
 *   --modell lite|full|heavy --delegate CPU|GPU|auto   --aufloesung 480|720|original
 *   --dekodierung suchen|abspielen
 *   --fps <n>  --auslassen <0..1>  --seed <n>  --geraet-ms <ms>   Leistungsstufen
 *   --drosselung <faktor>   CPU-Drosselung über CDP (Emulation.setCPUThrottlingRate)
 *   --port <n>              Port des Entwicklungsservers (Standard 4331)
 *   --video <pfad>          Einzelvideo ohne Manifest (Rauchtest), Datensatz «_einzeln»
 *   --ausgabe <ordner>      statt <KYDON_DATEN>/_ergebnisse
 *
 * RESSOURCEN: ein Browser, eine Seite, ein Video zugleich (4 Kerne für viele
 * Agenten). Chromium läuft mit begrenzten Fäden.
 */
import path from 'node:path'
import os from 'node:os'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { performance } from 'node:perf_hooks'
import { argumente, DATEN, dateienUnter, ERGEBNISSE, fortschritt, leseJson, MANIFESTE, ordner, protokolliereFehler, quellHash, schreibeJson, sha256Datei, sha256Text, WURZEL } from '../lib/gemeinsam.mjs'
import { seitenAuftrag, waehle } from '../lib/auswahl.mjs'
import { Testsperre } from '../lib/testsperre.mjs'
import { videoMeta } from '../importers/formate.mjs'
import { benchmarkKonfig, kopiereMediapipe, zusatzModell } from './vite.config.mjs'

export const FORMAT = 'kydon.benchmark.video.v1'
const hier = path.dirname(new URL(import.meta.url).pathname)

/** Quelldateien, die die ERKENNUNG bestimmen (Punkte). */
export function erkennungsDateien() {
  // Nur, was die Punkte tatsächlich bestimmt (Typdateien nicht: sie ändern nichts an der Rechnung).
  return ['src/lib/pose.ts', 'tools/motion-validation/inference/seite/main.ts']
}
/** Quelldateien, die die AUSWERTUNG bestimmen (Zählung, Winkel, Merkmale, Qualität). */
export function auswertungsDateien() {
  return [
    ...dateienUnter(path.join(WURZEL, 'src/domain'), (p) => p.endsWith('.ts')),
    'src/data/cameraExercises.ts',
    'src/lib/camera/quality.ts',
    'src/lib/camera/adaptive.ts',
    'tools/motion-validation/inference/seite/appAdapter.ts',
  ]
}

export function tasksVisionVersion() {
  return JSON.parse(readFileSync(path.join(WURZEL, 'node_modules/@mediapipe/tasks-vision/package.json'), 'utf8')).version
}

/** Konfiguration aus Datei, überschrieben von Optionen. */
export function konfigAus(arg) {
  const datei = path.join(hier, 'konfig', `${arg.datensatz}.json`)
  const basis = existsSync(datei) ? JSON.parse(readFileSync(datei, 'utf8')) : { datensatz: arg.datensatz, regeln: ['EX_STR_BAR_003_KREUZHEBEN'], dekodierung: 'suchen', erkennung: { model: 'lite', delegate: 'CPU', aufloesung: 480 }, leistung: { fps: null, auslassen: null, seed: 1, geraetMs: null } }
  const k = structuredClone(basis)
  if (arg.modell) k.erkennung.model = arg.modell
  if (arg.delegate) k.erkennung.delegate = arg.delegate
  if (arg.aufloesung) k.erkennung.aufloesung = arg.aufloesung === 'original' ? 'original' : Number(arg.aufloesung)
  if (arg.dekodierung) k.dekodierung = arg.dekodierung
  if (arg.fps) k.leistung.fps = Number(arg.fps)
  if (arg.auslassen) k.leistung.auslassen = Number(arg.auslassen)
  if (arg.seed) k.leistung.seed = Number(arg.seed)
  if (arg['geraet-ms']) k.leistung.geraetMs = Number(arg['geraet-ms'])
  if (arg.regeln) k.regeln = String(arg.regeln).split(',')
  k.drosselung = arg.drosselung ? Number(arg.drosselung) : null
  return k
}

/** Schlüssel für den Zwischenspeicher: Videohash + Code-Hash + Modell + Konfiguration. */
const codeHashes = new Map()
/** Code-Hashes einmal je Lauf: Änderungen während eines Laufs mischen sonst zwei Stände. */
function codeHash(art) {
  if (!codeHashes.has(art)) codeHashes.set(art, quellHash(art === 'erkennung' ? erkennungsDateien() : auswertungsDateien()))
  return codeHashes.get(art)
}

export async function schluessel(videohash, k) {
  const name = `pose_landmarker_${k.erkennung.model}.task`
  // heavy liegt nie in public/ (nicht ausgeliefert), nur unter <KYDON_DATEN>/_modelle/mediapipe (R13.20-H)
  const modelDatei = existsSync(path.join(WURZEL, 'public/models', name)) ? path.join(WURZEL, 'public/models', name) : (zusatzModell(name) ?? path.join(WURZEL, 'public/models', name))
  const modell = { variante: k.erkennung.model, sha256: await sha256Datei(modelDatei) }
  const erkennung = sha256Text(JSON.stringify({ videohash, code: codeHash('erkennung'), tasksVision: tasksVisionVersion(), modell, erkennung: k.erkennung, leistung: k.leistung, dekodierung: k.dekodierung, drosselung: k.drosselung }))
  const auswertung = sha256Text(JSON.stringify({ code: codeHash('auswertung'), regeln: k.regeln }))
  return { erkennung, auswertung, modell }
}

async function starteBrowser(port, videos) {
  kopiereMediapipe()
  const { createServer } = await import('vite')
  const cfg = benchmarkKonfig(videos, port)
  cfg.cacheDir = path.join(os.tmpdir(), 'kydon-benchmark-vite')
  const server = await createServer(cfg)
  try {
    await server.listen()
  } catch (err) {
    await server.close().catch(() => {})
    throw err
  }
  const { chromium } = await import('playwright')
  const exe = existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined
  const browser = await chromium.launch({ executablePath: exe, args: ['--autoplay-policy=no-user-gesture-required', '--renderer-process-limit=1'] })
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } })
  const fehlerSeite = []
  page.on('pageerror', (e) => fehlerSeite.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error') fehlerSeite.push(m.text())
  })
  const laden = async () => {
    await page.goto(`http://127.0.0.1:${port}/index.html`)
    await page.waitForFunction(() => document.title.endsWith('bereit'), null, { timeout: 120000 })
  }
  await laden()
  return { server, browser, page, laden, fehlerSeite }
}

export async function lauf(eingabe) {
  // Ohne Angabe (z. B. aus motion:all): KYDON_DATENSATZ, sonst mydeadlift.
  const arg = { ...eingabe, datensatz: eingabe.datensatz ?? process.env.KYDON_DATENSATZ ?? 'mydeadlift' }
  const schritt = arg.schritt ?? 'extract'
  const ds = arg.video ? '_einzeln' : arg.datensatz
  if (!ds) throw new Error('--datensatz fehlt')
  const k = konfigAus({ ...arg, datensatz: arg.datensatz ?? '_einzeln' })
  let eintraege
  let gesperrt = 0
  if (arg.video) {
    const datei = path.resolve(arg.video)
    eintraege = [{ id: (await sha256Datei(datei)).slice(0, 16), sha256: await sha256Datei(datei), datei, gruppe: 'entwicklung' }]
  } else {
    const manifest = leseJson(path.join(MANIFESTE, `${ds}.json`))
    if (!manifest) throw new Error(`Manifest fehlt: ${path.join(MANIFESTE, `${ds}.json`)} — zuerst npm run motion:import -- --datensatz ${ds}`)
    const w = waehle(manifest, { endtest: arg.endtest === true, nur: arg.nur ? String(arg.nur).split(',') : null, limit: arg.limit ? Number(arg.limit) : null })
    eintraege = w.auswahl
    gesperrt = w.gesperrt
  }
  // Zentrale Testsperre: jede Datei wird vor der Erkennung freigegeben oder der Lauf bricht ab.
  // Ein Einzelvideo (--video) hat keine Aufteilung und gilt daher als gesperrt.
  const sperre = new Testsperre({ werkzeug: `laufzeit-${schritt}`, endtest: arg.endtest === true })
  for (const e of eintraege) {
    sperre.freigeben(arg.video ? '_einzeln' : ds, e.rel ?? path.basename(e.datei ?? e.id), { manifestGruppe: e.gruppe ?? null, sha256Manifest: e.sha256 ?? null, grund: `${schritt}` })
  }
  const ausgabe = ordner(path.join(arg.ausgabe ?? ERGEBNISSE, ds))
  const fehlerDatei = path.join(ausgabe, '_fehler.jsonl')
  console.log(`${schritt}: ${eintraege.length} Videos (${gesperrt} gesperrt: Testgruppe/unbekannt), Ausgabe ${ausgabe}`)
  console.log(`Konfiguration: ${JSON.stringify({ regeln: k.regeln, erkennung: k.erkennung, leistung: k.leistung, dekodierung: k.dekodierung, drosselung: k.drosselung })}`)

  const videos = new Map()
  const port = Number(arg.port ?? 4331)
  let umgebung = null
  let br = null
  const bericht = { start: new Date().toISOString(), schritt, datensatz: ds, konfig: k, neu: 0, ausgewertet: 0, zwischenspeicher: 0, fehler: 0, ohnePunkte: 0, videos: [] }
  const t0 = performance.now()
  try {
    for (let i = 0; i < eintraege.length; i++) {
      const e = eintraege[i]
      const ziel = path.join(ausgabe, `${e.sha256}.json`)
      const s = await schluessel(e.sha256, k)
      const alt = arg.neu ? null : leseJson(ziel)
      const punkteGueltig = alt?.format === FORMAT && alt.schluessel?.erkennung === s.erkennung
      const auswertungGueltig = punkteGueltig && alt.schluessel?.auswertung === s.auswertung
      fortschritt(`[${i + 1}/${eintraege.length}] ${e.id} ${auswertungGueltig ? 'aktuell' : punkteGueltig ? 'neu auswerten' : schritt === 'benchmark' ? 'keine Punkte' : 'erkennen'}`)
      if (auswertungGueltig) {
        bericht.zwischenspeicher++
        bericht.videos.push({ id: e.id, status: 'aktuell' })
        continue
      }
      if (schritt === 'benchmark' && !punkteGueltig) {
        bericht.ohnePunkte++
        bericht.videos.push({ id: e.id, status: 'ohnePunkte' })
        continue
      }
      if (!br) {
        // Startet die Seite nicht (z. B. Port belegt), scheitern alle weiteren
        // Videos gleich: Lauf abbrechen statt jedes Video als Fehler zu zählen.
        try {
          br = await starteBrowser(port, videos)
        } catch (err) {
          bericht.abbruch = `Benchmark-Seite startet nicht: ${String(err).slice(0, 300)}`
          protokolliereFehler(fehlerDatei, { id: e.id, art: 'start', fehler: bericht.abbruch })
          break
        }
      }
      try {
        if (k.drosselung && !br.cdp) {
          br.cdp = await br.page.context().newCDPSession(br.page)
          await br.cdp.send('Emulation.setCPUThrottlingRate', { rate: k.drosselung })
        }
        umgebung ??= { node: process.version, chromium: br.browser.version(), cpu: os.cpus()[0]?.model, kerne: os.cpus().length, speicherGb: Math.round(os.totalmem() / 2 ** 30), tasksVision: tasksVisionVersion(), modell: s.modell }
        if (punkteGueltig) {
          // Nur neu auswerten: gespeicherte Punkte durch den aktuellen App-Weg.
          const auswertung = await br.page.evaluate((w) => window.__kydonBenchmark.wiederhole(w), { bilder: alt.ergebnis.bilder, regeln: k.regeln, modell: alt.ergebnis.erkennung.model })
          alt.ergebnis.auswertung = auswertung
          alt.schluessel.auswertung = s.auswertung
          alt.ausgewertet = new Date().toISOString()
          schreibeJson(ziel, alt)
          bericht.ausgewertet++
          bericht.videos.push({ id: e.id, status: 'ausgewertet' })
          continue
        }
        const meta = videoMeta(e.datei, { mitZeitstempeln: true })
        const token = randomBytes(12).toString('hex')
        videos.set(token, e.datei)
        // Alle 25 Videos frische Seite: Speicher der Seite und des Decoders bleibt begrenzt.
        if (bericht.neu > 0 && bericht.neu % 25 === 0) await br.laden()
        const auftrag = seitenAuftrag({ token, pts: meta.pts, konfig: k })
        const ergebnis = await br.page.evaluate((a) => window.__kydonBenchmark.verarbeite(a), auftrag)
        videos.delete(token)
        delete meta.pts
        schreibeJson(ziel, { format: FORMAT, datensatz: ds, videohash: e.sha256, schluessel: { erkennung: s.erkennung, auswertung: s.auswertung }, konfig: k, umgebung, videoMeta: meta, erstellt: new Date().toISOString(), ergebnis })
        if (ergebnis.fehler) protokolliereFehler(fehlerDatei, { id: e.id, art: 'seite', fehler: ergebnis.fehler })
        bericht.neu++
        const proc = ergebnis.leistung.procMs
        bericht.videos.push({ id: e.id, status: 'neu', bilder: ergebnis.meta.bilder, msJeBild: proc.length ? proc.reduce((a, b) => a + b, 0) / proc.length : null, gesamtMs: ergebnis.leistung.gesamtMs })
      } catch (err) {
        bericht.fehler++
        protokolliereFehler(fehlerDatei, { id: e.id, art: 'lauf', fehler: String(err?.stack ?? err).slice(0, 2000), seite: br?.fehlerSeite.splice(0).slice(-5) })
        bericht.videos.push({ id: e.id, status: 'fehler', fehler: String(err).slice(0, 300) })
        // Seite neu laden: ein Fehler soll die übrigen Videos nicht mitreißen.
        try {
          await br?.laden()
        } catch {
          // Browser kaputt: beim nächsten Video neu starten
          await br?.browser.close().catch(() => {})
          await br?.server.close().catch(() => {})
          br = null
        }
      }
    }
  } finally {
    await br?.browser.close().catch(() => {})
    await br?.server.close().catch(() => {})
  }
  if (process.stdout.isTTY) process.stdout.write('\n')
  bericht.ende = new Date().toISOString()
  bericht.dauerS = Math.round((performance.now() - t0) / 100) / 10
  bericht.umgebung = umgebung
  schreibeJson(path.join(ausgabe, `_lauf-${schritt}-${bericht.start.replace(/[:.]/g, '-')}.json`), bericht, true)
  if (bericht.abbruch) console.error(`ABGEBROCHEN: ${bericht.abbruch}`)
  console.log(`fertig: neu ${bericht.neu}, neu ausgewertet ${bericht.ausgewertet}, aktuell ${bericht.zwischenspeicher}, ohne Punkte ${bericht.ohnePunkte}, Fehler ${bericht.fehler}, ${bericht.dauerS} s (Daten: ${DATEN})`)
  return bericht
}

if (import.meta.url === `file://${process.argv[1]}`) {
  // Ausdrücklich beenden: offene Handles von Vite oder Playwright halten den
  // Prozess sonst nach «fertig» am Leben.
  lauf(argumente()).then(
    (b) => process.exit(b.abbruch ? 2 : 0),
    (e) => {
      console.error(e)
      process.exit(1)
    },
  )
}
