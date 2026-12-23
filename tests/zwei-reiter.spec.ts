import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { openGuest } from './helpers'

/**
 * Zwei Reiter mit verschiedenen Fassungen der App: Der ältere kennt nicht, was im neueren
 * eingetragen wurde, und schreibt seinen Arbeitsstand darüber. Beide Eingaben müssen bleiben.
 */
const KEY = 'kydon.data.v1'
type Lose = Record<string, any>
const stand = (page: Page): Promise<Lose> => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), KEY)
const strecken = async (page: Page): Promise<number[]> => (await stand(page)).athletes[0].results.map((r: Lose) => r.values.distance ?? Object.values(r.values)[0]).sort()

async function messen(page: Page, meter: number) {
  await page.goto('/tests/cooper_12min')
  await page.getByLabel(/^Distanz/).fill(String(meter))
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await expect.poll(() => strecken(page)).toContain(meter)
}

/** Eine Messung, wie der ältere Reiter sie eingetragen hat. */
const fremde = (vorlage: Lose, meter: number): Lose => ({
  ...vorlage,
  id: '00000000-0000-4000-8000-00000000aaaa',
  createdAt: '2026-01-02T08:00:00.000Z',
  performedAt: '2026-01-02',
  values: Object.fromEntries(Object.keys(vorlage.values).map((k) => [k, meter])),
})

/** Der ältere Reiter speichert `daten`; das Speicherereignis erreicht den neueren. */
async function aelterSchreibt(context: BrowserContext, daten: Lose) {
  const andere = await context.newPage()
  await andere.goto('/manifest.webmanifest')
  await andere.evaluate(([k, d]) => localStorage.setItem(k as string, JSON.stringify({ ...(d as object), version: (d as { version: number }).version - 1 })), [KEY, daten] as const)
  await andere.close()
}

/** Der Inhalt aller Sicherungen auf dem Gerät, ohne die laufende Zweitschrift. */
const sicherungen = (page: Page) => page.evaluate(() => new Promise<string>((ja, nein) => {
  const auf = indexedDB.open('kydon')
  auf.onerror = () => nein(auf.error)
  auf.onsuccess = () => {
    const db = auf.result
    const namen = [...db.objectStoreNames]
    const alles: unknown[] = []
    if (namen.length === 0) return (db.close(), ja(''))
    const tx = db.transaction(namen)
    for (const n of namen) tx.objectStore(n).getAll(IDBKeyRange.bound('unsent:', 'unsent:~')).onsuccess = (e) => alles.push((e.target as IDBRequest).result)
    tx.oncomplete = () => (db.close(), ja(JSON.stringify(alles)))
  }
}))

test('der ältere Reiter schreibt: die Messung des neueren und seine eigene stehen beide da', async ({ page, context }) => {
  await openGuest(page)
  const alt = await stand(page)
  await messen(page, 3000)
  alt.athletes[0].results = [fremde((await stand(page)).athletes[0].results[0], 2500)]
  await aelterSchreibt(context, alt)
  await expect.poll(() => strecken(page)).toEqual([2500, 3000])
  await page.reload()
  await expect(page.locator('#root > *').first()).toBeVisible()
  expect(await strecken(page)).toEqual([2500, 3000])
})

test('was im neueren Reiter gelöscht wurde, bringt der ältere nicht zurück', async ({ page, context }) => {
  await openGuest(page)
  await messen(page, 3000)
  const alt = await stand(page)
  await messen(page, 3100)
  const id = alt.athletes[0].results[0].id
  // Gelöscht wie über die Oberfläche: Eintrag weg, Marke da. Neu geladen, damit der Reiter es so kennt.
  await page.evaluate(([k, weg]) => {
    const d = JSON.parse(localStorage.getItem(k)!)
    d.athletes[0].results = d.athletes[0].results.filter((r: { id: string }) => r.id !== weg)
    d.athletes[0].deletions = [{ area: 'results', id: weg, at: new Date().toISOString(), n: 1, gone: true }]
    localStorage.setItem(k, JSON.stringify(d))
  }, [KEY, id] as const)
  await page.reload()
  await expect(page.locator('#root > *').first()).toBeVisible()
  await aelterSchreibt(context, alt)
  await expect.poll(() => strecken(page)).toEqual([3100])
})

test('was im älteren Reiter gelöscht wurde, bleibt gelöscht', async ({ page, context }) => {
  await openGuest(page)
  await messen(page, 3000)
  await messen(page, 3100)
  const alt = await stand(page)
  const weg = alt.athletes[0].results.find((r: Lose) => Object.values(r.values).includes(3000))
  alt.athletes[0].results = alt.athletes[0].results.filter((r: Lose) => r !== weg)
  alt.athletes[0].deletions = [{ area: 'results', id: weg.id, at: new Date().toISOString(), n: 1, gone: true }]
  await messen(page, 3200)
  await aelterSchreibt(context, alt)
  await expect.poll(() => strecken(page)).toEqual([3100, 3200])
})

test('derselbe Eintrag in zwei Fassungen: keine geht verloren', async ({ page, context }) => {
  await openGuest(page)
  await messen(page, 3000)
  const alt = await stand(page)
  const [k] = Object.keys(alt.athletes[0].results[0].values)
  await page.evaluate(([key, feld]) => {
    const d = JSON.parse(localStorage.getItem(key)!)
    d.athletes[0].results[0].values[feld] = 3010
    localStorage.setItem(key, JSON.stringify(d))
  }, [KEY, k] as const)
  await page.reload()
  await expect(page.locator('#root > *').first()).toBeVisible()
  alt.athletes[0].results[0].values[k] = 2990
  await aelterSchreibt(context, alt)
  await expect.poll(() => strecken(page)).toEqual([3010])
  await expect.poll(async () => (await page.evaluate(() => localStorage.getItem('kydon.unsent.v1') ?? '[]')) !== '[]' && (await sicherungen(page)).includes('2990')).toBe(true)
})

test('der ältere Reiter schreibt, und die nächste Eingabe hier kommt vor dem Speicherereignis', async ({ page }) => {
  await openGuest(page)
  const alt = await stand(page)
  await messen(page, 3000)
  await page.goto('/tests/cooper_12min')
  await page.getByLabel(/^Distanz/).fill('3100')
  // Im eigenen Reiter geschrieben gibt es kein Speicherereignis: So sieht es die App, wenn es sich verspätet.
  await page.evaluate(([k, d]) => localStorage.setItem(k as string, JSON.stringify({ ...(d as object), version: (d as { version: number }).version - 1 })), [KEY, alt] as const)
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await expect.poll(() => strecken(page)).toContain(3100)
  expect(await strecken(page)).toEqual([3000, 3100])
})

test('kein Platz zum Zusammenführen: was nur hier stand, liegt als Sicherung bereit', async ({ page, context }) => {
  await openGuest(page)
  const alt = await stand(page)
  await messen(page, 3000)
  await page.evaluate((k) => {
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key === k) throw new DOMException('voll', 'QuotaExceededError')
      setItem.call(this, key, value)
    }
  }, KEY)
  await aelterSchreibt(context, alt)
  await expect.poll(async () => (await page.evaluate(() => localStorage.getItem('kydon.unsent.v1') ?? '[]')) !== '[]' && (await sicherungen(page)).includes('3000')).toBe(true)
})

test('der neuere Reiter ist zu, wenn der ältere schreibt: die Messung ist beim nächsten Start noch da', async ({ page, context }) => {
  // Offener Rest: Niemand ist da, der zusammenführt, und der Start liest den älteren Stand als den gültigen.
  test.fail()
  await openGuest(page)
  const alt = await stand(page)
  await messen(page, 3000)
  await page.goto('/manifest.webmanifest')
  await aelterSchreibt(context, alt)
  await page.goto('/')
  await expect(page.locator('#root > *').first()).toBeVisible()
  await expect.poll(() => strecken(page), { timeout: 3000 }).toEqual([3000])
})
