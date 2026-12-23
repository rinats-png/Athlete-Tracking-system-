import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, test, type Page } from '@playwright/test'

/**
 * Trägt der Browser den Entwurf «Bestand beim Abmelden verschlüsseln» (docs/sprint/ENTWURF-ABMELDEN-VERSCHLUESSELT.md)?
 * Geprüft wird nur der Kern: AES-GCM mit 5 Mio. Zeichen, Ablage in IndexedDB, ein nicht auslesbarer Schlüssel, der
 * das Neuladen übersteht, und dass Fremdes und Verändertes sich nicht öffnen lässt. Die App kommt nicht vor.
 */
let server: Server
let adresse: string
test.beforeAll(async () => {
  server = createServer((_, res) => res.setHeader('content-type', 'text/html').end('<p>Kern</p>'))
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
  adresse = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
})
test.afterAll(() => void server.close())

const ablage = `
  const offen = () => new Promise((ok, nein) => { const q = indexedDB.open('kern', 1); q.onupgradeneeded = () => q.result.createObjectStore('s'); q.onsuccess = () => ok(q.result); q.onerror = () => nein(q.error) })
  const legen = async (k, v) => { const d = await offen(); await new Promise((ok, nein) => { const t = d.transaction('s', 'readwrite'); t.objectStore('s').put(v, k); t.oncomplete = ok; t.onerror = t.onabort = () => nein(t.error) }); d.close() }
  const holen = async (k) => { const d = await offen(); const v = await new Promise((ok, nein) => { const q = d.transaction('s').objectStore('s').get(k); q.onsuccess = () => ok(q.result); q.onerror = () => nein(q.error) }); d.close(); return v }
  const zusatz = (s) => new TextEncoder().encode('kydon-siegel/1|' + s)`

async function pruefe(page: Page) {
  await page.goto(adresse)
  const hin = (await page.evaluate(`(async () => { ${ablage}
    const roh = crypto.getRandomValues(new Uint8Array(32))
    const key = await crypto.subtle.importKey('raw', roh, 'AES-GCM', false, ['encrypt', 'decrypt'])
    const text = 'ä' + 'wert-0123456789-kydon'.repeat(250000).slice(0, 5e6)
    let t = performance.now()
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: zusatz('A') }, key, new TextEncoder().encode(text))
    const verschluesseln = Math.round(performance.now() - t); t = performance.now()
    await legen('siegel', { iv, ct }); await legen('key', key)
    const ablegen = Math.round(performance.now() - t); t = performance.now()
    const s = await holen('siegel')
    const gleich = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: s.iv, additionalData: zusatz('A') }, key, s.ct)) === text
    return { roh: Array.from(roh), gleich, verschluesseln, ablegen, oeffnen: Math.round(performance.now() - t) }
  })()`)) as { roh: number[]; gleich: boolean; verschluesseln: number; ablegen: number; oeffnen: number }
  await page.reload()
  const nach = await page.evaluate(`(async () => { ${ablage}
    const s = await holen('siegel'), key = await holen('key')
    const auf = (k, wer, ct) => crypto.subtle.decrypt({ name: 'AES-GCM', iv: s.iv, additionalData: zusatz(wer) }, k, ct).then(() => 'offen', () => 'zu')
    const anderer = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
    const wiederGeholt = await crypto.subtle.importKey('raw', new Uint8Array(${JSON.stringify(hin.roh)}), 'AES-GCM', false, ['decrypt'])
    const kaputt = new Uint8Array(s.ct.slice(0)); kaputt[99] ^= 1
    return {
      abgelegterSchluessel: await auf(key, 'A', s.ct), wiederGeholt: await auf(wiederGeholt, 'A', s.ct), anderesKonto: await auf(key, 'B', s.ct),
      andererSchluessel: await auf(anderer, 'A', s.ct), veraendert: await auf(key, 'A', kaputt),
      ausfuehren: await crypto.subtle.exportKey('raw', key).then(() => 'geht', () => 'verweigert'),
    }
  })()`)
  console.log(JSON.stringify({ verschluesseln: hin.verschluesseln, ablegen: hin.ablegen, oeffnen: hin.oeffnen }))
  expect(hin.gleich).toBe(true)
  expect(nach).toEqual({ abgelegterSchluessel: 'offen', wiederGeholt: 'offen', anderesKonto: 'zu', andererSchluessel: 'zu', veraendert: 'zu', ausfuehren: 'verweigert' })
}

test('Siegel im flüchtigen Profil (wie ein privates Fenster)', async ({ page }) => pruefe(page))

test('Siegel im dauerhaften Profil', async ({ playwright, browserName, launchOptions }, info) => {
  const context = await playwright[browserName].launchPersistentContext(info.outputPath('profil'), launchOptions)
  await pruefe(context.pages()[0] ?? (await context.newPage()))
  await context.close()
})
