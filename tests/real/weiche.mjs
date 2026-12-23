// Weiche zwischen zwei Bauten unter EINER Adresse, wie vor und nach einer
// Auslieferung: node tests/real/weiche.mjs <port> <alte Adresse> <neue Adresse>
// Anfragen mit dem Kopf `x-fassung: neu` gehen an den neuen Bau, alle anderen an den alten.
// `GET /__fassung/neu` stellt für ALLE um, `/__fassung/alt` zurück: der Service Worker holt sich eine Auslieferung selbst, ohne den Kopf.
import http from 'node:http'
const [port, alt, neu] = process.argv.slice(2)
for (const u of [alt, neu]) if (!['127.0.0.1', 'localhost'].includes(new URL(u).hostname)) throw new Error('nur lokale Adressen')
let alle = 'alt'
http.createServer((req, res) => {
  if (req.url.startsWith('/__fassung/')) {
    alle = req.url.endsWith('/neu') ? 'neu' : 'alt'
    return res.writeHead(204).end()
  }
  const ziel = new URL(req.url, req.headers['x-fassung'] === 'neu' || alle === 'neu' ? neu : alt)
  const weiter = http.request(ziel, { method: req.method, headers: { ...req.headers, host: ziel.host } }, (r) => {
    res.writeHead(r.statusCode, r.headers)
    r.pipe(res)
  })
  weiter.on('error', () => res.writeHead(502).end())
  req.pipe(weiter)
}).listen(Number(port), '127.0.0.1')
