/**
 * Misst, was ein Browser mit einem gescheiterten `import()` macht, wenn das Netz
 * danach wieder da ist und NICHT neu geladen wird. Ohne die App: ein eigener
 * Server kappt die Leitung wirklich, nichts wird abgefangen.
 *
 *   node scripts/cloud/messung-nachladen.mjs chromium firefox webkit
 */
import http from 'node:http'
import * as playwright from 'playwright'

let kaputt = new Set()
const zahl = new Map()
const JS = {
  // Jeder Fall hat eigene Dateien, damit keiner den nächsten beeinflusst.
  allein: (n) => `export const wert='${n}';globalThis.instanzen=(globalThis.instanzen||0)+1`,
  mitTeil: (n) => `import {wert} from './${n}-teil.js';export {wert}`,
}
const server = http.createServer((req, res) => {
  const pfad = req.url.split('?')[0]
  zahl.set(req.url, (zahl.get(req.url) ?? 0) + 1)
  if (kaputt.has(pfad)) return void req.socket.destroy()
  if (pfad === '/') {
    res.setHeader('content-type', 'text/html')
    // Dieselbe Regel wie die App: nur eigene Skripte. page.evaluate läuft daran vorbei, import() nicht.
    res.setHeader('content-security-policy', "script-src 'self'")
    return void res.end('<!doctype html><title>Messung</title>')
  }
  const n = pfad.slice(1).replace('.js', '')
  res.setHeader('content-type', 'text/javascript')
  res.setHeader('cache-control', 'public, max-age=31536000, immutable')
  res.end(n.endsWith('-kopf') ? JS.mitTeil(n) : JS.allein(n))
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const start = `http://127.0.0.1:${server.address().port}/`

const laden = (page, adresse) => page.evaluate((a) => import(a).then((m) => `geladen:${m.wert}`, (e) => `gescheitert: ${e.message}`), adresse)
const alle = {}
for (const name of process.argv.slice(2)) {
  const browser = await playwright[name].launch(name === 'chromium' && process.env.CHROME_PFAD ? { executablePath: process.env.CHROME_PFAD } : {})
  const page = await browser.newPage()
  await page.goto(start)
  const r = { fassung: browser.version() }
  const aus = (...p) => { kaputt = new Set(p) }
  const an = () => { kaputt = new Set() }

  aus('/a.js'); r.erster = await laden(page, '/a.js'); an()
  r['gleiche Adresse danach'] = await laden(page, '/a.js')
  r['geänderte Adresse danach'] = await laden(page, '/a.js?n=1')

  aus('/b-kopf-teil.js'); await laden(page, '/b-kopf.js'); an()
  r['Teil fehlte: gleiche Adresse'] = await laden(page, '/b-kopf.js')
  r['Teil fehlte: geänderte Adresse des Kopfes'] = await laden(page, '/b-kopf.js?n=1')

  aus('/c.js')
  await page.evaluate(() => new Promise((fertig) => {
    const l = document.createElement('link')
    l.rel = 'modulepreload'; l.crossOrigin = ''; l.href = '/c.js'
    l.onload = l.onerror = fertig
    setTimeout(fertig, 1500)
    document.head.append(l)
  })); an()
  r['modulepreload scheiterte: import() danach'] = await laden(page, '/c.js')

  aus('/d.js')
  r['fetch() scheiterte'] = await page.evaluate(() => fetch('/d.js').then(() => 'geladen', (e) => `gescheitert: ${e.message}`)); an()
  r['fetch() scheiterte: import() danach'] = await laden(page, '/d.js')

  await page.evaluate(() => fetch('/e.js').then((a) => a.arrayBuffer()).then(() => null)); aus('/e.js')
  r['fetch() gelang, dann Netz weg: import()'] = await laden(page, '/e.js'); an()
  r['… danach wieder Netz, gleiche Adresse'] = await laden(page, '/e.js')
  r['Anfragen an den Server für Holen und Laden'] = await page.evaluate(() => fetch('/g.js').then((a) => a.arrayBuffer()).then(() => null)).then(() => laden(page, '/g.js')).then(() => zahl.get('/g.js'))
  zahl.clear()

  r['zwei Adressen, Instanzen'] = await page.evaluate(async () => {
    globalThis.instanzen = 0
    await import('/f.js'); await import('/f.js?n=1'); await import('/f.js')
    return globalThis.instanzen
  })
  alle[name] = r
  await browser.close()
}
server.close()
console.log(JSON.stringify(alle, null, 1))
