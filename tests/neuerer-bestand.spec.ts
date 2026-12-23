import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { openGuest } from './helpers'
import { CURRENT_SCHEMA_VERSION } from '../src/lib/store/schema'

// Rückfall auf eine ältere Auslieferung: ein neuerer Bestand wird weder gelesen
// noch geschrieben noch gelöscht. Fiktive Daten.

const MELDUNG = 'Auf diesem Gerät liegt ein neuerer Datenbestand. Bitte die App aktualisieren. Deine Daten sind unverändert.'

/** Der ganze Speicher als Text: localStorage und jeder Satz jeder IndexedDB. */
const dump = (page: Page) =>
  page.evaluate(async () => {
    const local = Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])
    const stores: unknown[] = []
    for (const { name } of await indexedDB.databases()) {
      const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open(name!); o.onsuccess = () => r(o.result) })
      for (const store of [...db.objectStoreNames]) {
        const rows = await new Promise((r) => { const g = db.transaction(store).objectStore(store).getAll(); g.onsuccess = () => r(g.result) })
        stores.push([name, db.version, store, rows])
      }
      db.close()
    }
    return JSON.stringify({ local, stores })
  })

/** Legt ohne laufende App einen Bestand der Version `version` an. */
async function lege(page: Page, version: number, { nurZweitschrift = false, locale = 'de' } = {}) {
  await openGuest(page)
  await page.goto('/manifest.webmanifest')
  await page.evaluate(async ({ version, nurZweitschrift, locale }) => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    data.version = version
    data.neuesFeld = { bleibt: true }
    data.athletes[0].profile.locale = locale
    const db = await new Promise<IDBDatabase>((r) => {
      const o = indexedDB.open('kydon', 2)
      o.onupgradeneeded = () => { for (const s of ['snapshots', 'healthKeys']) if (!o.result.objectStoreNames.contains(s)) o.result.createObjectStore(s) }
      o.onsuccess = () => r(o.result)
    })
    await new Promise((r) => { const t = db.transaction('snapshots', 'readwrite'); t.objectStore('snapshots').put({ savedAt: '2026-12-01T00:00:00.000Z', data }, 'current'); t.oncomplete = r })
    db.close()
    if (nurZweitschrift) localStorage.removeItem('kydon.data.v1')
    else localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  }, { version, nurZweitschrift, locale })
}

for (const version of [CURRENT_SCHEMA_VERSION + 1, 52, 53, 55, 99].filter((v, i, all) => v > CURRENT_SCHEMA_VERSION && all.indexOf(v) === i)) {
  test(`Version ${version}: Meldung statt App, Bestand bleibt Byte für Byte`, async ({ page, context }) => {
    await lege(page, version)
    const vorher = await dump(page)
    for (const weg of ['/', '/profil', '/tests']) {
      await page.goto(weg)
      await expect(page.getByTestId('newer-data')).toContainText(MELDUNG)
    }
    await page.reload()
    await expect(page.getByTestId('newer-data')).toBeVisible()
    expect(await dump(page)).toBe(vorher)
    // Reiter schliessen und neu öffnen.
    await page.close({ runBeforeUnload: true })
    const neu = await context.newPage()
    await neu.goto('/')
    await expect(neu.getByTestId('newer-data')).toBeVisible()
    expect(await dump(neu)).toBe(vorher)
  })
}

test('nur die Zweitschrift ist neuer: ebenfalls Meldung, nichts wird zurückgespielt oder ersetzt', async ({ page }) => {
  await lege(page, 99, { nurZweitschrift: true })
  const vorher = await dump(page)
  await page.goto('/')
  await expect(page.getByTestId('newer-data')).toContainText(MELDUNG)
  expect(await dump(page)).toBe(vorher)
})

test('Sichern liefert die Rohdaten unverändert, in der Sprache des Bestands', async ({ page }) => {
  await lege(page, 99, { locale: 'sv' })
  const roh = await page.evaluate(() => localStorage.getItem('kydon.data.v1'))
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('nyare data')
  const [datei] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Spara rådata' }).click()])
  expect(readFileSync(await datei.path(), 'utf8')).toBe(roh)
})

test('der eigene Stand startet wie bisher', async ({ page }) => {
  await openGuest(page)
  await page.reload()
  await expect(page.getByRole('navigation').first()).toBeVisible()
  await expect(page.getByTestId('newer-data')).toHaveCount(0)
})

test('schreibt ein anderer Reiter einen neueren Stand, warnt die laufende App und überschreibt ihn nicht', async ({ page, context }) => {
  await openGuest(page)
  await page.goto('/tests/cooper_12min')
  await expect(page.getByLabel(/^Distanz/)).toBeVisible()
  const andere = await context.newPage()
  await andere.goto('/manifest.webmanifest')
  const roh = await andere.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    data.version = 999
    const text = JSON.stringify(data)
    localStorage.setItem('kydon.data.v1', text)
    return text
  })
  await expect(page.getByTestId('newer-version-notice')).toBeVisible()
  await page.getByLabel(/^Distanz/).fill('3000')
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await page.waitForTimeout(1200)
  expect(await andere.evaluate(() => localStorage.getItem('kydon.data.v1'))).toBe(roh)
})
