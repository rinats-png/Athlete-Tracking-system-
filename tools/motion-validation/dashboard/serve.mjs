#!/usr/bin/env node
// Lokaler Auslieferer für das interne R13-Dashboard (R13.16). KYDON-R13-DASHBOARD-INTERN
//
// - bindet nur an 127.0.0.1, liest nur, kennt keine Uploads
// - liefert die Dateien dieses Ordners und JSON-Berichte aus den Berichtsordnern
// - Berichtsordner: KYDON_BERICHTE (durch ':' getrennt), Standard:
//     $KYDON_DATEN/_ergebnisse/berichte          (Standard KYDON_DATEN=/home/user/kydon-daten)
//     $KYDON_DATEN/_ergebnisse/r13-20v/*/bericht.json  (R13.20-V/K/C: Kennzahlen je Variante, nie faelle.json)
//     $KYDON_DATEN/_ergebnisse/r13-20h/geraet    (R13.20-H: Gerätemessungen)
//     $KYDON_DATEN/_ergebnisse/pixel/*/pixel-messung.json und …/r13-20-modelle-pixel.json
//                                                (R13.22-P: Pixel-Messung, scripts/pixel/pixel-messung.sh)
//     <repo>/docs/r13, <repo>/docs/r13/mehrfach  (nur *.json, nur aggregierte Ergebnisse)
//   Ein Eintrag ist ein Ordner (alle *.json darin, nicht rekursiv) oder ein Muster mit genau einem «*»
//   als Ordnername und festem Dateinamen. Nur Dateien mit Feld «art» werden geliefert.
//   Fehlt jeder Bericht, zeigt das Dashboard die mitgelieferten Beispieldaten (synthetisch, gekennzeichnet),
//   dazu die Kennzeichnung aus docs/r13/r13-20d-kennzeichnung.json.
//
// Dieses Dashboard gehört nie in den App-Produktionsbau: es liegt unter tools/, nicht unter src/ oder public/.
// Prüffall: tests/r13Werkzeuge.spec.ts.
//
// Aufruf: node tools/motion-validation/dashboard/serve.mjs [--port 5180]

import { createServer } from 'node:http'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Testsperre } from '../lib/testsperre.mjs'

const HIER = fileURLToPath(new URL('.', import.meta.url))
const REPO = resolve(HIER, '../../..')
const DATEN = process.env.KYDON_DATEN || '/home/user/kydon-daten'
const STANDARD = [
  join(DATEN, '_ergebnisse', 'berichte'),
  join(DATEN, '_ergebnisse', 'r13-20v', '*', 'bericht.json'),
  join(DATEN, '_ergebnisse', 'r13-20h', 'geraet'),
  join(DATEN, '_ergebnisse', 'pixel', '*', 'pixel-messung.json'),
  join(DATEN, '_ergebnisse', 'pixel', '*', 'r13-20-modelle-pixel.json'),
  join(REPO, 'docs', 'r13'),
  join(REPO, 'docs', 'r13', 'mehrfach'),
]
const ORDNER = (process.env.KYDON_BERICHTE ? process.env.KYDON_BERICHTE.split(':') : STANDARD).filter(Boolean)
const port = Number(process.argv[process.argv.indexOf('--port') + 1]) || Number(process.env.PORT) || 5180

const TYPEN = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8' }

// Dateien eines Eintrags: Ordner → *.json; Muster «…/*/name.json» → je Unterordner diese eine Datei
function dateienVon(eintrag) {
  const teile = eintrag.split(sep)
  const stern = teile.indexOf('*')
  if (stern < 0) {
    if (!existsSync(eintrag) || !statSync(eintrag).isDirectory()) return []
    return readdirSync(eintrag).filter((f) => f.endsWith('.json')).map((f) => ({ pfad: join(eintrag, f), datei: f, ordner: eintrag }))
  }
  const basis = teile.slice(0, stern).join(sep) || sep
  const rest = teile.slice(stern + 1).join(sep)
  if (!existsSync(basis)) return []
  return readdirSync(basis, { withFileTypes: true }).filter((e) => e.isDirectory())
    .map((e) => ({ pfad: join(basis, e.name, rest), datei: `${e.name}/${rest}`, ordner: basis }))
    .filter((x) => x.pfad.endsWith('.json') && existsSync(x.pfad))
}

function berichte() {
  const liste = []
  // Testsperre: Ergebnisse der Testgruppe erscheinen nur mit Testfreigabe (lib/testsperre.mjs).
  const sperre = new Testsperre({ werkzeug: 'dashboard' })
  for (const o of ORDNER) {
    for (const { pfad: p, datei, ordner } of dateienVon(o)) {
      try {
        sperre.freigebenErgebnis(datei)
      } catch { continue }
      try {
        const d = JSON.parse(readFileSync(p, 'utf8'))
        if (d && typeof d === 'object' && d.art) liste.push({ datei, ordner, geaendert: statSync(p).mtime.toISOString(), daten: d })
      } catch { /* kein gültiges JSON – übergehen */ }
    }
  }
  if (liste.length === 0) {
    const b = join(HIER, 'beispiel')
    for (const f of readdirSync(b).filter((x) => x.endsWith('.json')))
      liste.push({ datei: f, ordner: 'beispiel', beispiel: true, daten: JSON.parse(readFileSync(join(b, f), 'utf8')) })
    // Kennzeichnung (Paketstand, Modellrechte, Ziele) ist keine Messung: auch im Beispielmodus die echte
    const ken = join(REPO, 'docs', 'r13', 'r13-20d-kennzeichnung.json')
    if (existsSync(ken)) liste.push({ datei: 'r13-20d-kennzeichnung.json', ordner: 'docs/r13', daten: JSON.parse(readFileSync(ken, 'utf8')) })
  }
  return { ordner: ORDNER, berichte: liste }
}

const server = createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end() }
  const url = new URL(req.url, 'http://127.0.0.1')
  if (url.pathname === '/api/berichte') {
    res.writeHead(200, { 'content-type': TYPEN['.json'], 'cache-control': 'no-store' })
    return res.end(JSON.stringify(berichte()))
  }
  const rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname).replace(/^\/+/, '')
  const pfad = resolve(HIER, rel)
  if (!pfad.startsWith(HIER.replace(/[\\/]$/, '') + sep) || !existsSync(pfad) || statSync(pfad).isDirectory() || pfad.endsWith('serve.mjs')) {
    res.writeHead(404); return res.end('nicht gefunden')
  }
  res.writeHead(200, {
    'content-type': TYPEN[extname(pfad)] || 'application/octet-stream',
    'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:",
  })
  res.end(readFileSync(pfad))
})

server.listen(port, '127.0.0.1', () => console.log(`R13-Dashboard (intern, nur lokal): http://127.0.0.1:${port}/\nBerichtsordner: ${ORDNER.join(', ')}`))
