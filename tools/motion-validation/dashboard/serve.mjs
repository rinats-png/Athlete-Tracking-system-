#!/usr/bin/env node
// Lokaler Auslieferer für das interne R13-Dashboard (R13.16). KYDON-R13-DASHBOARD-INTERN
//
// - bindet nur an 127.0.0.1, liest nur, kennt keine Uploads
// - liefert die Dateien dieses Ordners und JSON-Berichte aus den Berichtsordnern
// - Berichtsordner: KYDON_BERICHTE (durch ':' getrennt), Standard:
//     $KYDON_DATEN/_ergebnisse/berichte  (Standard KYDON_DATEN=/home/user/kydon-daten)
//     <repo>/docs/r13                    (nur *.json, nur aggregierte Ergebnisse)
//   Fehlt jeder Bericht, zeigt das Dashboard die mitgelieferten Beispieldaten (synthetisch, gekennzeichnet).
//
// Dieses Dashboard gehört nie in den App-Produktionsbau: es liegt unter tools/, nicht unter src/ oder public/.
// Prüffall: tests/r13Werkzeuge.spec.ts.
//
// Aufruf: node tools/motion-validation/dashboard/serve.mjs [--port 5180]

import { createServer } from 'node:http'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const HIER = fileURLToPath(new URL('.', import.meta.url))
const REPO = resolve(HIER, '../../..')
const DATEN = process.env.KYDON_DATEN || '/home/user/kydon-daten'
const ORDNER = (process.env.KYDON_BERICHTE || `${join(DATEN, '_ergebnisse', 'berichte')}:${join(REPO, 'docs', 'r13')}`)
  .split(':').filter(Boolean)
const port = Number(process.argv[process.argv.indexOf('--port') + 1]) || Number(process.env.PORT) || 5180

const TYPEN = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8' }

function berichte() {
  const liste = []
  for (const o of ORDNER) {
    if (!existsSync(o)) continue
    for (const f of readdirSync(o)) {
      if (!f.endsWith('.json')) continue
      const p = join(o, f)
      try {
        const d = JSON.parse(readFileSync(p, 'utf8'))
        if (d && typeof d === 'object' && d.art) liste.push({ datei: f, ordner: o, geaendert: statSync(p).mtime.toISOString(), daten: d })
      } catch { /* kein gültiges JSON – übergehen */ }
    }
  }
  if (liste.length === 0) {
    const b = join(HIER, 'beispiel')
    for (const f of readdirSync(b).filter((x) => x.endsWith('.json')))
      liste.push({ datei: f, ordner: 'beispiel', beispiel: true, daten: JSON.parse(readFileSync(join(b, f), 'utf8')) })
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
