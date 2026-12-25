// Messungen 1 und 4 (und 2, 5 in Teilen) mit der ECHTEN alten App (origin/main) und der neuen App gegen den Stapel aus
// stapel.sh. Nur 127.0.0.1; alles andere wird abgebrochen.
// LEER ist eine JSON-Datei mit dem Ergebnis von emptyData() der alten App.
//   ALT=<dist der alten App> NEU=<dist der neuen App> LEER=<datei> TLS=<ordner mit k.pem, c.pem> node tests/real/serverschutz/echte-app.mjs
// Beide Bauten mit VITE_SUPABASE_URL=https://127.0.0.1:54843 und dem anon-Schlüssel des Stapels.
// Gegenprobe: dieselben Schritte nach dem Entfernen der Auslöser; dann müssen Punkte fehlschlagen.
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import { extname, join } from 'node:path'

const { TLS, SSZ_AUTH, SSZ_REST } = process.env
https.createServer({ key: readFileSync(join(TLS, 'k.pem')), cert: readFileSync(join(TLS, 'c.pem')) }, (req, res) => {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': req.headers['access-control-request-headers'] ?? '*', 'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS', 'access-control-expose-headers': 'content-range' }
  if (req.method === 'OPTIONS') return res.writeHead(204, cors).end()
  const m = req.url.match(/^\/(auth|rest)\/v1(\/.*)$/)
  if (!m) return res.writeHead(404, cors).end()
  const ziel = new URL(m[1] === 'auth' ? SSZ_AUTH : SSZ_REST)
  const r = http.request({ host: ziel.hostname, port: ziel.port, method: req.method, path: m[2], headers: { ...req.headers, host: ziel.host } }, (a) => { res.writeHead(a.statusCode, { ...a.headers, ...cors }); a.pipe(res) })
  r.on('error', () => res.destroy())
  req.pipe(r)
}).listen(54843, '127.0.0.1')
