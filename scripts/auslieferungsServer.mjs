#!/usr/bin/env node
/**
 * Auslieferungsnaher Prüfserver (R12.19h).
 *
 *   node scripts/auslieferungsServer.mjs --dir <Bau> [--port 4340] [--host 127.0.0.1]
 *   (statt --dir auch --dist; so ruft ihn scripts/pixel/start-pixel-test.sh auf)
 *
 * Liefert einen fertigen Bau so aus, wie Netlify ihn ausliefert — anders als
 * `vite preview`, das `_headers` und `_redirects` nicht kennt. Genau diese
 * Lücke ließ die Videoanalyse im Betrieb scheitern, ohne dass ein Prüffall es
 * sah (R12.16 T2-3: CSP ohne `media-src`).
 *
 * Nachgebildet wird, was die App im Betrieb sieht:
 *   - `_headers`: Pfadmuster (`*` als Rest, `:name` als Segment), alle
 *     passenden Regeln gelten, gleiche Kopfzeilen mehrerer Regeln werden mit
 *     «, » verbunden (wie bei Netlify).
 *   - `_redirects`: Umschreibungen (200) und Weiterleitungen (301/302/…).
 *     Eine vorhandene Datei geht einer Regel ohne `!` vor («Shadowing»), die
 *     SPA-Rückfallregel liefert also nur für unbekannte Pfade index.html —
 *     auch für fehlende `/assets/…`-Dateien, genau wie im Betrieb.
 *   - Netlifys Vorgabe `Cache-Control: public, max-age=0, must-revalidate`,
 *     solange `_headers` nichts anderes sagt; ETag mit 304; Range-Anfragen.
 *   - Inhaltstypen nach Dateiendung (auch `application/wasm`).
 *
 * Nicht nachgebildet (siehe docs/r12/auslieferungspruefung.md): HTTPS und
 * damit HSTS, Kompression, CDN-Zwischenspeicher, Netlifys eigene Kopfzeilen.
 * 127.0.0.1 gilt im Browser als sicherer Kontext, Service Worker, Kamera und
 * Standort verhalten sich dort wie unter HTTPS.
 *
 * Ohne Abhängigkeiten, nur Node. Keine Änderung am Bau.
 */
import { createServer } from 'node:http'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, statSync, createReadStream } from 'node:fs'
import path from 'node:path'

const TYPEN = {
  '.html': 'text/html; charset=UTF-8',
  '.js': 'text/javascript; charset=UTF-8',
  '.mjs': 'text/javascript; charset=UTF-8',
  '.css': 'text/css; charset=UTF-8',
  '.json': 'application/json; charset=UTF-8',
  '.webmanifest': 'application/manifest+json',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.txt': 'text/plain; charset=UTF-8',
  '.map': 'application/json; charset=UTF-8',
}

/** Netlify-Pfadmuster → regulärer Ausdruck. `*` = beliebiger Rest, `:name` = ein Segment. */
export function musterZuRegex(muster) {
  let re = ''
  for (const teil of muster.split(/(\*|:[A-Za-z_][A-Za-z0-9_]*)/)) {
    if (teil === '*') re += '.*'
    else if (teil.startsWith(':') && teil.length > 1) re += '[^/]+'
    else re += teil.replace(/[.+?^${}()|[\]\\]/g, '\\$&')
  }
  return new RegExp(`^${re}$`)
}

/** `_headers` lesen: nicht eingerückte Zeile = Pfad, eingerückte `Name: Wert` = Kopfzeile, `#` = Kommentar. */
export function leseHeaders(text) {
  const regeln = []
  let aktuell = null
  for (const roh of text.split('\n')) {
    if (!roh.trim() || roh.trim().startsWith('#')) continue
    if (!/^\s/.test(roh)) {
      aktuell = { muster: roh.trim(), regex: musterZuRegex(roh.trim()), kopf: [] }
      regeln.push(aktuell)
      continue
    }
    const m = /^\s+([^:\s]+):\s*(.*)$/.exec(roh)
    if (!m || !aktuell) throw new Error(`_headers: unlesbare Zeile «${roh}»`)
    aktuell.kopf.push([m[1], m[2].trim()])
  }
  return regeln
}

/** Kopfzeilen für einen Pfad: alle passenden Regeln, gleiche Namen mit «, » verbunden. */
export function kopfFuer(regeln, pfad) {
  const kopf = new Map()
  for (const r of regeln) {
    if (!r.regex.test(pfad)) continue
    for (const [name, wert] of r.kopf) {
      const k = name.toLowerCase()
      const alt = kopf.get(k)
      kopf.set(k, alt ? { name: alt.name, wert: `${alt.wert}, ${wert}` } : { name, wert })
    }
  }
  return kopf
}

/** `_redirects` lesen: `von nach [status][!]`. */
export function leseRedirects(text) {
  const regeln = []
  for (const roh of text.split('\n')) {
    const zeile = roh.replace(/#.*$/, '').trim()
    if (!zeile) continue
    const [von, nach, statusRoh = '301'] = zeile.split(/\s+/)
    const erzwungen = statusRoh.endsWith('!')
    regeln.push({ von, regex: musterZuRegex(von), nach, status: Number(statusRoh.replace('!', '')), erzwungen })
  }
  return regeln
}

/** Dateien, ohne die Kamerazähler und Videoanalyse nicht erkennen; mit Mindestgröße (keine leere Datei). */
export const ERKENNUNG = [
  ['mediapipe/vision_wasm_internal.js', 10_000],
  ['mediapipe/vision_wasm_internal.wasm', 1_000_000],
  ['models/pose_landmarker_lite.task', 1_000_000],
  ['models/pose_landmarker_full.task', 1_000_000],
]

/** Fehlende oder zu kleine Erkennungsdateien im Bau (leer = alles da). */
export function pruefeErkennung(wurzel) {
  return ERKENNUNG.filter(([datei, min]) => {
    const p = path.join(wurzel, datei)
    return !existsSync(p) || statSync(p).size < min
  }).map(([datei]) => datei)
}

function argument(name, vorgabe) {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 ? process.argv[i + 1] : vorgabe
}

function dateiImBau(wurzel, pfad) {
  let p
  try {
    p = decodeURIComponent(pfad)
  } catch {
    return null
  }
  const voll = path.join(wurzel, p)
  if (!voll.startsWith(wurzel)) return null
  if (existsSync(voll)) {
    const st = statSync(voll)
    if (st.isFile()) return { voll, st }
    if (st.isDirectory() && existsSync(path.join(voll, 'index.html'))) return { voll: path.join(voll, 'index.html'), st: statSync(path.join(voll, 'index.html')) }
  }
  return null
}

export function starte({ dir, port, host }) {
  const wurzel = path.resolve(dir)
  if (!existsSync(path.join(wurzel, 'index.html'))) throw new Error(`${wurzel}/index.html fehlt — erst bauen`)
  const headersDatei = path.join(wurzel, '_headers')
  const redirectsDatei = path.join(wurzel, '_redirects')
  // Ein Bau ohne _headers würde ohne jede Sicherheitskopfzeile ausgeliefert —
  // genau der Zustand, den diese Prüfung ausschließen soll.
  if (!existsSync(headersDatei)) throw new Error(`${headersDatei} fehlt — der Bau trägt keine Auslieferungsregeln`)
  // Ohne Erkennungslaufzeit und Modelle liefe die Kamera nur mit «Erkennung läuft nicht» —
  // die SPA-Regel verdeckte das sogar (fehlende Datei → index.html, 200). Kein stiller Bau ohne Erkennung.
  const fehlt = pruefeErkennung(wurzel)
  if (fehlt.length) throw new Error(`Bau ohne Erkennung (${wurzel}): ${fehlt.join(', ')} — public/mediapipe wird beim Bau aus node_modules/@mediapipe/tasks-vision kopiert`)
  const kopfRegeln = leseHeaders(readFileSync(headersDatei, 'utf8'))
  const umleitungen = existsSync(redirectsDatei) ? leseRedirects(readFileSync(redirectsDatei, 'utf8')) : []
  const etags = new Map()

  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`)
    const pfad = url.pathname
    // Netlify liefert _headers und _redirects selbst nie aus.
    const intern = pfad === '/_headers' || pfad === '/_redirects'
    let datei = intern ? null : dateiImBau(wurzel, pfad)
    let status = 200
    for (const r of umleitungen) {
      if (datei && !r.erzwungen) continue
      if (!r.regex.test(pfad)) continue
      if (r.status >= 300 && r.status < 400) {
        res.writeHead(r.status, { Location: r.nach })
        res.end()
        return
      }
      datei = dateiImBau(wurzel, r.nach)
      status = r.status
      break
    }
    // Kopfzeilen gelten nach dem angefragten Pfad (wie bei Netlify), nicht nach der Zieldatei.
    const kopf = kopfFuer(kopfRegeln, pfad)
    for (const { name, wert } of kopf.values()) res.setHeader(name, wert)
    if (!kopf.has('cache-control')) res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate')
    if (!datei) {
      res.statusCode = 404
      res.setHeader('Content-Type', 'text/plain; charset=UTF-8')
      res.end('Not Found')
      return
    }
    const { voll, st } = datei
    let etag = etags.get(voll)
    if (!etag || etag.mtime !== st.mtimeMs) {
      etag = { mtime: st.mtimeMs, wert: `"${createHash('sha1').update(readFileSync(voll)).digest('hex').slice(0, 20)}"` }
      etags.set(voll, etag)
    }
    res.setHeader('ETag', etag.wert)
    res.setHeader('Content-Type', TYPEN[path.extname(voll).toLowerCase()] ?? 'application/octet-stream')
    res.setHeader('Accept-Ranges', 'bytes')
    if (req.headers['if-none-match'] === etag.wert && status === 200) {
      res.statusCode = 304
      res.end()
      return
    }
    let start = 0
    let ende = st.size - 1
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '')
    if (range && status === 200 && (range[1] || range[2])) {
      if (range[1]) {
        start = Number(range[1])
        if (range[2]) ende = Math.min(Number(range[2]), st.size - 1)
      } else start = Math.max(0, st.size - Number(range[2]))
      if (start > ende || start >= st.size) {
        res.statusCode = 416
        res.setHeader('Content-Range', `bytes */${st.size}`)
        res.end()
        return
      }
      status = 206
      res.setHeader('Content-Range', `bytes ${start}-${ende}/${st.size}`)
    }
    res.statusCode = status
    res.setHeader('Content-Length', String(ende - start + 1))
    if (req.method === 'HEAD') {
      res.end()
      return
    }
    createReadStream(voll, { start, end: ende }).pipe(res)
  })
  server.listen(port, host, () => {
    console.log(`Auslieferungsnaher Prüfserver: http://${host}:${port} → ${wurzel} (${kopfRegeln.length} Kopfregeln, ${umleitungen.length} Umleitungen)`)
  })
  return server
}

if (import.meta.url === `file://${process.argv[1]}`) {
  // --dist als gleichwertige Schreibweise (scripts/pixel/start-pixel-test.sh, R12.19d).
  const dir = argument('dir', argument('dist', process.env.KYDON_DIST))
  if (!dir) {
    console.error('Aufruf: node scripts/auslieferungsServer.mjs --dir <Bau> [--port 4340] [--host 127.0.0.1]')
    process.exit(2)
  }
  starte({ dir, port: Number(argument('port', process.env.KYDON_PORT ?? 4340)), host: argument('host', '127.0.0.1') })
}
