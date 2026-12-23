import { expect, test } from '@playwright/test'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import { openDemo } from './helpers'

/**
 * Offline-Einrichtung (Betreiberentscheid 08, Ziffer 9): In WebKit blieb der Service Worker in 3 von 15
 * Läufen auf «installing» stehen, ohne eine Ablage anzulegen. Vier Paarungen trennen App und Browser:
 * echte App oder leere Seite, echter oder winziger Service Worker. `openDemo` lädt die Seite gleich nach dem
 * ersten Öffnen neu, mitten in die Einrichtung; zwei weitere Paarungen trennen das ab: die App ohne
 * Neuladen (so öffnet sie ein Mensch zum ersten Mal) und die leere Seite mit Neuladen. Bleibt er stehen, wird gemessen, ob
 * das nächste Öffnen genügt oder ob erst Abmelden und Neuanmelden des Service Workers hilft.
 */
const DIST = process.env.KYDON_DIST ?? 'dist'
const ART: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp' }
const KLEIN = `self.addEventListener('install', (e) => e.waitUntil(caches.open('klein').then((c) => c.add('/favicon.svg'))))`
const LEER = `<!doctype html><title>leer</title><p>leer</p><script>navigator.serviceWorker.register('/sw.js')</script>`

for (const [name, seite, worker] of [['App, echter Worker', 'app', 'echt'], ['leere Seite, echter Worker', 'leer', 'echt'], ['App, winziger Worker', 'app', 'klein'], ['leere Seite, winziger Worker', 'leer', 'klein'], ['App ohne Neuladen', 'app-einmal', 'echt'], ['leere Seite, sofort neu geladen', 'leer-neu', 'echt']] as const)
  test(`Offline-Einrichtung: ${name}`, async ({ browser }) => {
    test.setTimeout(240_000)
    const wege: string[] = []
    const dienst = createServer((req, res) => {
      const pfad = decodeURIComponent(new URL(req.url!, 'http://x').pathname)
      wege.push(pfad)
      const kopf = (art: string) => res.writeHead(200, { 'content-type': art, 'cache-control': 'no-cache' })
      if (worker === 'klein' && pfad === '/sw.js') return void kopf('text/javascript').end(KLEIN)
      if (seite.startsWith('leer') && pfad === '/') return void kopf('text/html').end(LEER)
      const datei = path.join(DIST, pfad)
      const da = existsSync(datei) && statSync(datei).isFile()
      if (!da && path.extname(pfad)) return void res.writeHead(404).end()
      const ziel = da ? datei : path.join(DIST, 'index.html')
      kopf(ART[path.extname(ziel)] ?? 'application/octet-stream')
      createReadStream(ziel).pipe(res)
    })
    await new Promise<void>((ok) => dienst.listen(0, '127.0.0.1', ok))
    const ctx = await browser.newContext({ serviceWorkers: 'allow', baseURL: `http://127.0.0.1:${(dienst.address() as AddressInfo).port}`, viewport: { width: 390, height: 844 } })
    const sage = (was: string) => console.log(`[${test.info().project.name}] ${name} #${test.info().repeatEachIndex}: ${was}`)
    const frist = <T,>(was: Promise<T>, ms: number) => Promise.race([was.catch((e: Error) => `Fehler ${e.message.split('\n')[0]}`), new Promise<string>((r) => setTimeout(() => r('steht'), ms))])
    try {
      let page = await ctx.newPage()
      const bereit = (ms: number) => frist(page.evaluate(() => navigator.serviceWorker.ready.then(() => 'bereit')), ms)
      const beginn = Date.now()
      if (seite === 'app') await openDemo(page)
      else await page.goto('/', { waitUntil: 'domcontentloaded' })
      if (seite === 'leer-neu') await page.reload({ waitUntil: 'domcontentloaded' })
      const erst = await bereit(20_000)
      sage(`${erst} nach ${((Date.now() - beginn) / 1000).toFixed(1)} s`)
      if (erst !== 'bereit') {
        const ab = wege.indexOf('/sw.js')
        sage(`Anfragen ab sw.js (${wege.length - ab}): ${wege.slice(ab, ab + 40).join(' ')}`)
        sage(`Ablagen lesbar: ${await frist(page.evaluate(() => caches.keys().then((k) => `ja, ${k.length}`)), 5_000)}; anlegen: ${await frist(page.evaluate(() => caches.open('probe').then(() => 'ja')), 5_000)}`)
        await page.reload({ waitUntil: 'domcontentloaded' })
        sage(`nach Neuladen: ${await bereit(15_000)}`)
        await page.close()
        await new Promise((r) => setTimeout(r, 3_000))
        page = await ctx.newPage()
        await page.goto('/', { waitUntil: 'domcontentloaded' })
        sage(`nach Schliessen und Öffnen: ${await bereit(15_000)}`)
        const weg = await frist(page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r?.unregister())), 10_000)
        await page.reload({ waitUntil: 'domcontentloaded' })
        sage(`nach Abmelden des Workers (${weg}) und Neuladen: ${await bereit(15_000)}`)
      }
      expect(erst).toBe('bereit')
    } finally {
      await frist(ctx.close(), 15_000)
      dienst.closeAllConnections()
      dienst.close()
    }
  })
