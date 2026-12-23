#!/usr/bin/env node
/**
 * Erster Start zweier Bauten im Wechsel, mit und ohne Kompression.
 *
 *   LIGHTHOUSE=/tmp/lh SCHEMA_AUS=<Quelltext des älteren Baus> [LAUF=7] \
 *     node scripts/cloud/startmessung.mjs <ausgabe.json> neu=<Bau> alt=<Bau>
 *
 * Zwei Fälle: «leer» (neues Gerät, Anmeldung) und «bestand» (angemeldete Person mit erfundenen
 * Messungen). Vor jedem Lauf sind Service Worker und Zwischenspeicher leer. Brotli wird hier selbst
 * gerechnet (Stufe BR, Vorgabe 5); welche Stufe der Anbieter benutzt, ist nicht nachgesehen.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { packend, sichtbar, speicher } from './messbestand.mjs'

const [ausgabe, ...arg] = process.argv.slice(2)
const baue = arg.map((a) => { const i = a.indexOf('='); return [a.slice(0, i), resolve(a.slice(i + 1))] })
const LAUF = Number(process.env.LAUF ?? 7)
// «simulate» rechnet das langsame Netz hoch, «devtools» drosselt wirklich.
const DROSSEL = process.env.DROSSEL ?? 'simulate'
const NETZE = (process.env.NETZE ?? 'ohne,br').split(',')
const QUELLE = resolve(process.env.SCHEMA_AUS ?? '.')
const { default: lighthouse } = await import(pathToFileURL(resolve(process.env.LIGHTHOUSE, 'node_modules/lighthouse/core/index.js')).href)
const brauche = createRequire(resolve('package.json'))
const { chromium } = brauche('@playwright/test')
const warte = (ms) => new Promise((r) => setTimeout(r, ms))

const inhalt = await speicher(QUELLE)

const staende = []; const aufraeumen = []
const zeilen = []
try {
  let port = 4470
  for (const [name, bau] of baue) {
    if (!existsSync(join(bau, 'index.html'))) throw new Error(`${bau}: kein Bau`)
    const roh = port++; const br = port++
    const server = spawn('node', ['scripts/auslieferungsServer.mjs', '--dir', bau, '--port', String(roh)], { stdio: 'ignore' })
    const vor = packend(roh).listen(br, '127.0.0.1')
    aufraeumen.push(() => server.kill(), () => { vor.closeAllConnections(); vor.close() })
    await warte(1000)
    for (const [netz, p] of [['ohne', roh], ['br', br]].filter(([x]) => NETZE.includes(x))) for (const fall of ['leer', 'bestand']) {
      const profil = mkdtempSync(join(tmpdir(), 'start-')); const cdp = 9470 + staende.length
      const kontext = await chromium.launchPersistentContext(profil, { headless: true, ...(existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {}), args: [`--remote-debugging-port=${cdp}`] })
      aufraeumen.unshift(async () => { await kontext.close(); rmSync(profil, { recursive: true, force: true }) })
      const adresse = `http://127.0.0.1:${p}`
      const page = await kontext.newPage(); await page.goto(`${adresse}/`)
      await page.evaluate((d) => { localStorage.clear(); for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v) }, fall === 'bestand' ? inhalt : { 'kydon.locale': 'de' })
      await page.close(); staende.push({ name, netz, fall, adresse, cdp, kontext })
    }
  }
  for (let n = 0; n < LAUF; n++) for (const s of n % 2 ? [...staende].reverse() : staende) {
    const page = await s.kontext.newPage(); const c = await s.kontext.newCDPSession(page)
    await c.send('Storage.clearDataForOrigin', { origin: s.adresse, storageTypes: 'service_workers,cache_storage,shader_cache' })
    await c.send('Network.clearBrowserCache'); await page.close()
    const { lhr: l } = await lighthouse(`${s.adresse}/`, { port: s.cdp, disableStorageReset: true, output: 'json', logLevel: 'error', onlyCategories: ['performance'], throttlingMethod: DROSSEL })
    if (l.runtimeError) throw new Error(l.runtimeError.message)
    if ((await sichtbar(s.kontext, `${s.adresse}/`)).anmeldung !== (s.fall === 'leer')) throw new Error(`${s.name} ${s.fall}: falscher Bildschirm`)
    const wert = (id) => l.audits[id].numericValue
    const anfragen = l.audits['network-requests'].details.items.filter((r) => r.url.startsWith(s.adresse)).map((r) => ({ datei: r.url.split('/').pop() || 'index.html', kb: r.transferSize / 1024, roh: r.resourceSize / 1024, art: r.resourceType, start: r.networkRequestTime }))
    zeilen.push({ lauf: n, name: s.name, netz: s.netz, fall: s.fall, ende: new URL(l.finalDisplayedUrl).pathname, leistung: l.categories.performance.score * 100, fcp: wert('first-contentful-paint'), lcp: wert('largest-contentful-paint'), tbt: wert('total-blocking-time'), si: wert('speed-index'), kb: anfragen.reduce((a, r) => a + r.kb, 0), anfragen })
  }
} finally { for (const f of aufraeumen) await f() }
writeFileSync(ausgabe, JSON.stringify(zeilen, null, 1))
const q = (xs, p) => { const s = [...xs].sort((a, b) => a - b); const i = (s.length - 1) * p; const u = Math.floor(i); return s[u] + (s[Math.ceil(i)] - s[u]) * (i - u) }
for (const fall of ['leer', 'bestand']) for (const netz of NETZE) for (const [name] of baue) {
  const xs = zeilen.filter((z) => z.name === name && z.netz === netz && z.fall === fall)
  const f = (k) => { const v = xs.map((x) => x[k]); return `${Math.round(q(v, 0.5))} (${Math.round(Math.min(...v))}–${Math.round(Math.max(...v))}; IQR ${Math.round(q(v, 0.75) - q(v, 0.25))})` }
  console.log(`${fall}\t${netz}\t${name}\tn=${xs.length}\t${xs[0].ende}\tLCP ${f('lcp')}\tFCP ${f('fcp')}\tTBT ${f('tbt')}\tLeistung ${f('leistung')}\tKB ${f('kb')}`)
}
