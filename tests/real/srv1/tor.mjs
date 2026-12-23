// Zugänge für die App-Prüffälle (tests/real/abweisung.real.ts u. a.) zum Stapel aus stapel.sh, nur auf 127.0.0.1.
//   54843 https  Anmeldedienst und PostgREST ohne Prüfung vor der Anfrage   54844 https  dasselbe MIT Prüfung
//   54845 http   PostgREST mit Prüfung, ohne Vorspann (REAL_ABWEISUNG)      54846 tcp    Datenbank
// Aufruf: node tor.mjs <schlüssel.pem> <zertifikat.pem> <auth ip:port> <rest ohne> <rest mit> <db ip:port>
import { readFileSync } from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import net from 'node:net'
const [key, cert, auth, ohne, mit, db] = process.argv.slice(2)
const weiter = (req, res, ziel, path) => {
  const [host, port] = ziel.split(':')
  const r = http.request({ host, port, method: req.method, path, headers: { ...req.headers, host: ziel } }, (a) => { res.writeHead(a.statusCode, a.headers); a.pipe(res) })
  r.on('error', () => res.destroy()); req.pipe(r)
}
const tls = { key: readFileSync(key), cert: readFileSync(cert) }
for (const [port, rest] of [[54843, ohne], [54844, mit]])
  https.createServer(tls, (req, res) => {
    if (req.url.startsWith('/auth/v1/')) return weiter(req, res, auth, req.url.slice(8))
    if (req.url.startsWith('/rest/v1/')) return weiter(req, res, rest, req.url.slice(8))
    res.writeHead(404, { 'access-control-allow-origin': '*' }).end()
  }).listen(port, '127.0.0.1')
http.createServer((req, res) => weiter(req, res, mit, req.url)).listen(54845, '127.0.0.1')
net.createServer((s) => { const [h, p] = db.split(':'); const z = net.connect(+p, h); s.pipe(z).pipe(s); s.on('error', () => z.destroy()); z.on('error', () => s.destroy()) }).listen(54846, '127.0.0.1')
