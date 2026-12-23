/**
 * Netzschalter für Prüffälle «ohne Netz» in Firefox und WebKit.
 *
 * Dort greift `context.setOffline` vor dem Service Worker: Schon der Seitenaufruf bricht
 * ab, und der Fall sagt nichts über die App. Hier ist stattdessen der Server wirklich weg:
 * Der Schalter reicht Verbindungen an den Prüfserver weiter, nach `/aus` trennt er alle
 * und nimmt keine neue mehr an.
 *
 * node scripts/cloud/netzschalter.mjs <port> <port des Prüfservers> <port der Steuerung>
 */
import { createServer as http } from 'node:http'
import { connect, createServer } from 'node:net'

const [port, ziel, steuerung] = process.argv.slice(2).map(Number)
const offen = new Set()
const netz = createServer((a) => {
  const b = connect(ziel, '127.0.0.1')
  for (const [von, nach] of [[a, b], [b, a]]) {
    offen.add(von)
    von.on('error', () => nach.destroy())
    von.on('close', () => { offen.delete(von); nach.destroy() })
    von.pipe(nach)
  }
})
const an = () => new Promise((ok) => (netz.listening ? ok() : netz.listen(port, '127.0.0.1', ok)))
const aus = () => new Promise((ok) => {
  if (!netz.listening) return ok()
  netz.close(() => ok())
  for (const s of offen) s.destroy()
})
await an()
http(async (req, res) => {
  await (req.url === '/aus' ? aus() : an())
  res.end(netz.listening ? 'an' : 'aus')
}).listen(steuerung, '127.0.0.1')
