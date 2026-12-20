import { test } from '@playwright/test'
import { buildPerfData } from '../tests/perfData'

/**
 * R11.7: Kosten der Teile eines Schreibvorgangs bei grossem Bestand, einzeln
 * gemessen (JSON.stringify, localStorage.setItem, IndexedDB-put mit Klon).
 * Keine Prüfung. Minimum aus 5 Läufen je Teil, ohne und mit 4× Drosselung.
 */
const BASE = process.env.BASE ?? 'http://127.0.0.1:4173'
test.use({ serviceWorkers: 'block' })
test('Schreibpfad', async ({ page }) => {
  test.setTimeout(600_000)
  const cdp = await page.context().newCDPSession(page)
  const json = JSON.stringify(buildPerfData({ workouts: Number(process.env.N ?? 2600) }).data)
  await page.goto(BASE + '/favicon.svg')
  for (const rate of [1, 4]) {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate })
    const r = await page.evaluate(async (json) => {
      localStorage.clear()
      const data = JSON.parse(json)
      const db: IDBDatabase = await new Promise((res) => { const q = indexedDB.open('r11bench', 1); q.onupgradeneeded = () => q.result.createObjectStore('s'); q.onsuccess = () => res(q.result) })
      const out: Record<string, number[]> = { stringify: [], setItem: [], idbPutSync: [], idbCommit: [], parse: [] }
      for (let i = 0; i < 5; i++) {
        let t = performance.now(); const s = JSON.stringify(data); out.stringify.push(performance.now() - t)
        t = performance.now(); localStorage.setItem('k', s); out.setItem.push(performance.now() - t)
        t = performance.now(); JSON.parse(s); out.parse.push(performance.now() - t)
        await new Promise<void>((res) => {
          const t0 = performance.now()
          const tx = db.transaction('s', 'readwrite'); tx.objectStore('s').put({ savedAt: '', data }, 'current')
          out.idbPutSync.push(performance.now() - t0)
          tx.oncomplete = () => { out.idbCommit.push(performance.now() - t0); res() }
        })
      }
      localStorage.clear(); db.close()
      return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Math.round(Math.min(...v))]))
    }, json)
    console.log(`Drosselung ${rate}×, ${json.length} Zeichen:`, JSON.stringify(r))
  }
})
