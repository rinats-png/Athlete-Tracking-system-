#!/usr/bin/env node
/**
 * Modellmessung am Gerät (R13.20-H, Ergänzung R13.21 P1) — startet die Prüfseite `geraet/` — NUR Prüfstand.
 *
 *   npm run motion:modelle:geraet                    Server auf 127.0.0.1:4173 (wie Pixel-Weg A), wartet
 *   npm run motion:modelle:geraet -- --port 4180     anderer Port
 *   npm run motion:modelle:geraet -- --selbsttest    kurzer Lauf in Chromium hier (künstliche Figur, CPU+GPU)
 *   npm run motion:modelle:geraet -- --trocken       nur zeigen, was gestartet würde
 *
 * Am Pixel (Weg A, docs/r12/pixel-test-anleitung.md): Telefon per USB, dann in Windows
 *   adb reverse tcp:4173 tcp:4173
 * und am Telefon in Chrome http://localhost:4173/?delegate=beide&quelle=kamera öffnen. `localhost` ist ein
 * sicherer Kontext (Kamera erlaubt). Die App-Vorschau (`npm run preview`) darf dabei nicht auf demselben
 * Port laufen.
 *
 * Die Seite schickt nur Messwerte zurück (POST /__ergebnis) → <KYDON_DATEN>/_ergebnisse/r13-20h/geraet/.
 * Keine Kamerabilder werden übertragen oder gespeichert. Heavy kommt wie im Prüfstand aus
 * <KYDON_DATEN>/_modelle/mediapipe (nie aus public/). Rechenlast nur auf dem Gerät; der Selbsttest hier
 * läuft unter der gemeinsamen Rechensperre.
 */
import path from 'node:path'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { kopiereMediapipe, zusatzModelle } from '../inference/vite.config.mjs'

const hier = path.dirname(fileURLToPath(import.meta.url))
const wurzel = path.resolve(hier, '../../..')
const DATEN = process.env.KYDON_DATEN ?? '/home/user/kydon-daten'
const ZIEL = path.join(DATEN, '_ergebnisse', 'r13-20h', 'geraet')
const MAX_BYTES = 2_000_000

export function argumente(argv) {
  const a = { port: Number(process.env.KYDON_PIXEL_PORT ?? 4173), selbsttest: false, trocken: false, bilder: 60 }
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i]
    if (x === '--port') a.port = Number(argv[++i])
    else if (x === '--selbsttest') a.selbsttest = true
    else if (x === '--trocken') a.trocken = true
    else if (x === '--bilder') a.bilder = Number(argv[++i])
    else throw new Error(`Unbekannte Option ${x}`)
  }
  if (!Number.isInteger(a.port) || a.port < 1024) throw new Error('Port ungültig')
  return a
}

/** Nur Messwerte annehmen: JSON, klein, mit erwartetem Format; Name aus Zeit + Prüfsumme. */
export function pruefeErgebnis(text) {
  if (text.length > MAX_BYTES) throw new Error('zu groß')
  const o = JSON.parse(text)
  if (o?.format !== 'kydon.modelle.geraet.v1' || !Array.isArray(o.eintraege)) throw new Error('falsches Format')
  const stempel = new Date().toISOString().replace(/[:.]/g, '-')
  const kurz = createHash('sha256').update(text).digest('hex').slice(0, 8)
  return { objekt: o, datei: `geraet-${stempel}-${kurz}.json` }
}

function ergebnisAnnahme(ziel) {
  return {
    name: 'kydon-modelle-geraet-ergebnis',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url !== '/__ergebnis' || req.method !== 'POST') return next()
        let text = ''
        req.on('data', (d) => {
          text += d
          if (text.length > MAX_BYTES) req.destroy()
        })
        req.on('end', () => {
          try {
            const { objekt, datei } = pruefeErgebnis(text)
            mkdirSync(ziel, { recursive: true })
            writeFileSync(path.join(ziel, datei), JSON.stringify(objekt, null, 1))
            res.setHeader('content-type', 'application/json')
            res.end(JSON.stringify({ datei }))
            console.log(`gespeichert: ${path.join(ziel, datei)}`)
          } catch (e) {
            res.statusCode = 400
            res.end(String(e?.message ?? e))
          }
        })
      })
    },
  }
}

export function konfig(port, ziel = ZIEL) {
  return {
    configFile: false,
    root: path.join(hier, 'geraet'),
    publicDir: path.join(wurzel, 'public'),
    cacheDir: path.join(wurzel, 'node_modules/.vite-modelle-geraet'),
    logLevel: 'error',
    server: { host: '127.0.0.1', port, strictPort: true, hmr: false, fs: { allow: [wurzel] } },
    optimizeDeps: { include: ['@mediapipe/tasks-vision'] },
    plugins: [zusatzModelle(), ergebnisAnnahme(ziel)],
  }
}

async function main() {
  const a = argumente(process.argv.slice(2))
  if (a.trocken) {
    console.log(`(Trockenlauf) Vite auf http://127.0.0.1:${a.port}/  Wurzel ${path.join(hier, 'geraet')}  Ergebnisse → ${ZIEL}`)
    console.log(`(Trockenlauf) Pixel: adb reverse tcp:${a.port} tcp:${a.port}; Chrome: http://localhost:${a.port}/?delegate=beide&quelle=kamera`)
    return
  }
  kopiereMediapipe()
  const { createServer } = await import('vite')
  const server = await createServer(konfig(a.port))
  await server.listen()
  const url = `http://127.0.0.1:${a.port}/`
  if (!a.selbsttest) {
    console.log(`Modellmessung bereit: ${url}`)
    console.log(`Pixel (Weg A): adb reverse tcp:${a.port} tcp:${a.port}  →  http://localhost:${a.port}/?delegate=beide&quelle=kamera`)
    console.log('Beenden mit Strg+C.')
    return
  }
  const { chromium } = await import('playwright')
  const { existsSync } = await import('node:fs')
  const exe = existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined
  const browser = await chromium.launch({ executablePath: exe, args: ['--enable-precise-memory-info'] })
  try {
    const seite = await browser.newPage()
    await seite.goto(`${url}?modelle=mediapipe-lite,mediapipe-full,mediapipe-heavy&delegate=beide&quelle=figur&bilder=${a.bilder}&auto=1`)
    await seite.waitForFunction(() => window.__kydonGeraet, null, { timeout: 15 * 60_000 })
    const b = await seite.evaluate(() => window.__kydonGeraet)
    for (const e of b.eintraege) console.log(`${e.verfahren.padEnd(22)} ${e.fehler ?? `laden ${e.lade_ms} ms, Median ${e.ms_median} ms, p95 ${e.ms_p95} ms, Person ${e.anteil_person}`}`)
  } finally {
    await browser.close()
    await server.close()
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => {
    console.error(e?.message ?? e)
    process.exit(1)
  })
}
