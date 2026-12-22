import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { openGuest } from './helpers'

/** Sinclair abgeschaltet: Was wird aus alten gespeicherten Punkten? Eigene Prüfung über Neuladen, Seiten, Ausgabe und Einlesen. */
const PUNKTE = 111.111

async function altbestand(page: Page) {
  await openGuest(page)
  await page.evaluate((punkte) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const a = store.athletes[0]
    a.profile = { ...a.profile, sportCategoryId: 'strength', sex: 'male' }
    a.biometrics = [{ id: 'b1', measuredOn: '2026-05-01', bodyWeightKg: 80, bodyFatPercent: null, restingHr: null, createdAt: '2026-05-01T08:00:00.000Z' }]
    a.results = [100, 104].map((last, i) => ({
      id: `alt-${i}`, testSlug: 'clean_1rm', performedAt: `2026-0${6 + i}-01T10:00:00.000Z`, values: { loadKg: last, reps: 1 },
      metrics: { one_rm_kg: last, relative_strength_bw: last / 80, sinclair_points: punkte + i }, score: last, bodyWeightKg: 80, ageYears: null, sex: 'male',
      assessmentId: null, attempts: [], attemptSelection: null,
      protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
      context: { equipment: '', surface: '', temperatureC: null, timeOfDay: null, trainingStatus: '' }, photo: null, createdAt: '2026-06-01T10:00:00.000Z',
    }))
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, PUNKTE)
}
const punkte = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes[0].results
    .sort((a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id))
    .map((r: { metrics: Record<string, number> }) => r.metrics.sinclair_points ?? null))

test('alte Punkte: nirgends sichtbar, im Bestand und in der Sicherungsdatei unverändert, wieder einlesbar', async ({ page }) => {
  await altbestand(page)
  const treffer: string[] = []
  for (const pfad of ['/uebersicht', '/ergebnis/alt-1', '/verlauf/werte', '/verlauf/test/clean_1rm', '/analyse', '/sportmodul', '/bericht', '/tests/clean_1rm']) {
    await page.goto(pfad, { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main')).toContainText(/\S.{20,}/)
    await page.waitForTimeout(700)
    const text = await page.locator('body').innerText()
    if (/sinclair|111,1|112,1/i.test(text)) treffer.push(pfad)
  }
  expect(treffer).toEqual([])
  expect(await punkte(page)).toEqual([PUNKTE, PUNKTE + 1])

  await page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const knopf = page.getByRole('button', { name: /exportieren/i }).first()
  const [datei] = await Promise.all([page.waitForEvent('download'), knopf.click()])
  const inhalt = readFileSync((await datei.path())!, 'utf8')
  expect(inhalt).toContain(`"sinclair_points": ${PUNKTE}`)

  // Punkte aus dem Gerät nehmen, dann die eigene Datei einlesen: Sie sind wieder da.
  const { importData } = await import('../src/lib/store/localStore')
  const gelesen = importData(inhalt) as unknown as { data?: { athletes: { results: { metrics: Record<string, number> }[] }[] } }
  expect(JSON.stringify(gelesen)).toContain(`"sinclair_points":${PUNKTE}`)
})

test('Korrektur der Last entfernt den alten Punktwert, eine Korrektur ohne Änderung nicht', async ({ page }) => {
  await altbestand(page)
  const speichern = async (last?: string) => {
    await page.goto('/ergebnis/alt-0', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Wert korrigieren' }).click()
    if (last) await page.getByLabel(/^Gewicht/).first().fill(last)
    await page.getByRole('button', { name: 'Korrektur speichern' }).click()
    await expect(page.getByText('Gespeichert.')).toBeVisible()
  }
  await speichern()
  expect(await punkte(page)).toEqual([PUNKTE, PUNKTE + 1])
  await speichern('110')
  expect((await punkte(page))[0]).toBeNull()
  expect((await punkte(page))[1]).toBe(PUNKTE + 1)
})
