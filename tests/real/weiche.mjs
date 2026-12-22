// Weiche zwischen zwei Bauten unter EINER Adresse, wie vor und nach einer
// Auslieferung: node tests/real/weiche.mjs <port> <alte Adresse> <neue Adresse>
// Anfragen mit dem Kopf `x-fassung: neu` gehen an den neuen Bau, alle anderen an den alten.
import http from 'node:http'
const [port, alt, neu] = process.argv.slice(2)
for (const u of [alt, neu]) if (!['127.0.0.1', 'localhost'].includes(new URL(u).hostname)) throw new Error('nur lokale Adressen')
http.createServer((req, res) => {
  const ziel = new URL(req.url, req.headers['x-fassung'] === 'neu' ? neu : alt)
  const weiter = http.request(ziel, { method: req.method, headers: { ...req.headers, host: ziel.host } }, (r) => {
    res.writeHead(r.statusCode, r.headers)
    r.pipe(res)
  })
  weiter.on('error', () => res.writeHead(502).end())
  req.pipe(weiter)
}).listen(Number(port), '127.0.0.1')
